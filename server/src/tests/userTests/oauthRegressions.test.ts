import { AuthorizationCode } from "gammait";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
import { createAuthController } from "../../controllers/authController.js";
import jwt from "jsonwebtoken";

const authService = {
    loginUser: vi.fn(),
    loginWithGamma: vi.fn(),
    linkGammaAccount: vi.fn(),
};

beforeEach(() => {
    authService.loginWithGamma.mockResolvedValue({ token: "application-token" });
    authService.linkGammaAccount.mockReset();
    vi.stubEnv("JWT_SECRET", "test-secret");
    vi.stubEnv("GAMMA_CLIENT_ID", "test-client");
    vi.stubEnv("GAMMA_CLIENT_SECRET", "test-secret");
    vi.stubEnv("GAMMA_REDIRECT_URI", "http://localhost:3001/api/auth/gamma/callback");
    vi.stubEnv("frontend_url", "http://localhost:3000");
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
});

describe("Gamma OAuth", () => {
    it("includes a state value in the authorization request", async () => {
        const res = { redirect: vi.fn(), cookie: vi.fn(), clearCookie: vi.fn() } as unknown as Response;
        const controller = createAuthController(authService);
        await controller.startGammaLogin({ hostname: "localhost" } as Request, res);
        const redirect = vi.mocked(res.redirect).mock.calls[0][0];
        expect(new URL(String(redirect)).searchParams.get("state")).toBeTruthy();
    });

    it("rejects a callback without state before contacting Gamma", async () => {
        const provider = vi.spyOn(AuthorizationCode.prototype, "generateToken")
            .mockImplementation(async () => { throw new Error("provider contacted"); });
        const controller = createAuthController(authService);
        const res = { redirect: vi.fn(), clearCookie: vi.fn() } as unknown as Response;
        await controller.handleGammaCallback(
            { query: { code: "authorization-code" } } as unknown as Request,
            res,
        );
        expect(res.redirect).toHaveBeenCalledWith("http://localhost:3000/oauth/callback?error=state");
        expect(provider).not.toHaveBeenCalled();
    });

    it("rejects mismatched state before contacting Gamma", async () => {
        const provider = vi.spyOn(AuthorizationCode.prototype, "generateToken");
        const controller = createAuthController(authService);
        const res = { redirect: vi.fn(), clearCookie: vi.fn() } as unknown as Response;
        await controller.handleGammaCallback(
            { query: { code: "code", state: "a".repeat(64) }, headers: { cookie: `vevit_oauth_state=${"b".repeat(64)}` } } as unknown as Request,
            res,
        );
        expect(res.redirect).toHaveBeenCalledWith("http://localhost:3000/oauth/callback?error=state");
        expect(provider).not.toHaveBeenCalled();
    });

    it("starts on the configured hostname before setting the state cookie", async () => {
        vi.stubEnv("frontend_url", "http://192.168.50.200:3000");
        vi.stubEnv("GAMMA_REDIRECT_URI", "http://192.168.50.200:3000/api/auth/gamma/callback");
        const res = { redirect: vi.fn(), cookie: vi.fn(), clearCookie: vi.fn() } as unknown as Response;
        const controller = createAuthController(authService);
        await controller.startGammaLogin({ hostname: "localhost" } as Request, res);
        expect(res.redirect).toHaveBeenCalledWith("http://192.168.50.200:3000/api/auth/gamma");
        expect(res.cookie).not.toHaveBeenCalled();
        await controller.startGammaLogin({ hostname: "192.168.50.200" } as Request, res);
        expect(res.cookie).toHaveBeenCalledWith("vevit_oauth_state", expect.any(String), expect.objectContaining({ httpOnly: true, sameSite: "lax" }));
    });

    it("redirects without a token in the URL and transfers it in an HttpOnly cookie", async () => {
        const state = "a".repeat(64);
        vi.spyOn(AuthorizationCode.prototype, "generateToken").mockResolvedValue(
            {} as Awaited<ReturnType<AuthorizationCode["generateToken"]>>,
        );
        vi.spyOn(AuthorizationCode.prototype, "userInfo").mockResolvedValue(
            { sub: "gamma-user", nickname: "user" } as unknown as Awaited<ReturnType<AuthorizationCode["userInfo"]>>,
        );
        const res = { clearCookie: vi.fn(), cookie: vi.fn(), setHeader: vi.fn(), redirect: vi.fn() } as unknown as Response;
        const controller = createAuthController(authService);
        await controller.handleGammaCallback(
            { query: { code: "code", state }, headers: { cookie: `vevit_oauth_state=${state}` } } as unknown as Request,
            res,
        );
        expect(res.redirect).toHaveBeenCalledWith("http://localhost:3000/oauth/callback");
        expect(res.cookie).toHaveBeenCalledWith("vevit_oauth_token", "application-token", expect.objectContaining({ httpOnly: true, sameSite: "strict" }));
    });

    it("keeps a collision in a signed, non-authentication cookie until password verification", async () => {
        const state = "a".repeat(64);
        vi.spyOn(AuthorizationCode.prototype, "generateToken").mockResolvedValue(
            {} as Awaited<ReturnType<AuthorizationCode["generateToken"]>>,
        );
        vi.spyOn(AuthorizationCode.prototype, "userInfo").mockResolvedValue(
            { sub: "gamma-user", nickname: "user" } as unknown as Awaited<ReturnType<AuthorizationCode["userInfo"]>>,
        );
        authService.loginWithGamma.mockResolvedValue({ linkRequired: true, userId: "user-1", username: "user", gammaId: "gamma-user" });
        const res = { clearCookie: vi.fn(), cookie: vi.fn(), setHeader: vi.fn(), redirect: vi.fn(), json: vi.fn() } as unknown as Response;
        const controller = createAuthController(authService);
        await controller.handleGammaCallback(
            { query: { code: "code", state }, headers: { cookie: `vevit_oauth_state=${state}` } } as unknown as Request,
            res,
        );
        const cookieCall = vi.mocked(res.cookie).mock.calls.find(call => call[0] === "vevit_oauth_link");
        expect(cookieCall).toBeDefined();
        const pending = String(cookieCall![1]);
        expect(jwt.verify(pending, "test-secret")).toMatchObject({ purpose: "gamma-link", targetId: "user-1" });
        expect(jwt.verify(pending, "test-secret")).not.toHaveProperty("userId");
        expect(res.cookie).toHaveBeenCalledWith("vevit_oauth_link", pending, expect.objectContaining({ httpOnly: true, sameSite: "strict" }));
        const req = { headers: { cookie: `vevit_oauth_link=${pending}` }, body: { password: "password" } } as unknown as Request;
        controller.exchangeGammaToken(req, res);
        expect(res.json).toHaveBeenCalledWith({ linkRequired: true, username: "user" });
        authService.linkGammaAccount.mockResolvedValue("linked-token");
        await controller.linkGammaAccount(req, res);
        expect(authService.linkGammaAccount).toHaveBeenCalledWith("user-1", "gamma-user", "password");
        expect(res.json).toHaveBeenCalledWith({ token: "linked-token" });
        expect(res.clearCookie).toHaveBeenCalledWith("vevit_oauth_link", expect.objectContaining({ path: "/api/auth" }));
    });

    it("rejects forged or expired linking sessions", async () => {
        const controller = createAuthController(authService);
        for (const token of [
            jwt.sign({ purpose: "gamma-link", targetId: "user-1", gammaId: "gamma", username: "user" }, "wrong-secret"),
            jwt.sign({ purpose: "gamma-link", targetId: "user-1", gammaId: "gamma", username: "user" }, "test-secret", { expiresIn: -1 }),
            jwt.sign({ userId: "user-1" }, "test-secret"),
        ]) {
            await expect(controller.linkGammaAccount(
                { headers: { cookie: `vevit_oauth_link=${token}` }, body: { password: "password" } } as unknown as Request,
                {} as Response,
            )).rejects.toThrow(/linking session/i);
        }
        expect(authService.linkGammaAccount).not.toHaveBeenCalled();
    });
});

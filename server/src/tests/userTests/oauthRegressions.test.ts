import { AuthorizationCode } from "gammait";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
import { createAuthController } from "../../controllers/authController.js";

const authService = {
    loginUser: vi.fn(),
    loginWithGamma: vi.fn().mockResolvedValue("application-token"),
};

beforeEach(() => {
    authService.loginWithGamma.mockResolvedValue("application-token");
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
        const res = { redirect: vi.fn(), cookie: vi.fn() } as unknown as Response;
        const controller = createAuthController(authService);
        await controller.startGammaLogin({} as Request, res);
        const redirect = vi.mocked(res.redirect).mock.calls[0][0];
        expect(new URL(String(redirect)).searchParams.get("state")).toBeTruthy();
    });

    it("rejects a callback without state before contacting Gamma", async () => {
        const provider = vi.spyOn(AuthorizationCode.prototype, "generateToken")
            .mockImplementation(async () => { throw new Error("provider contacted"); });
        const controller = createAuthController(authService);
        await expect(Promise.resolve(controller.handleGammaCallback(
            { query: { code: "authorization-code" } } as unknown as Request,
            { redirect: vi.fn(), clearCookie: vi.fn() } as unknown as Response,
        ))).rejects.toThrow(/state/i);
        expect(provider).not.toHaveBeenCalled();
    });

    it("rejects mismatched state before contacting Gamma", async () => {
        const provider = vi.spyOn(AuthorizationCode.prototype, "generateToken");
        const controller = createAuthController(authService);
        await expect(controller.handleGammaCallback(
            { query: { code: "code", state: "a".repeat(64) }, headers: { cookie: `vevit_oauth_state=${"b".repeat(64)}` } } as unknown as Request,
            { clearCookie: vi.fn() } as unknown as Response,
        )).rejects.toThrow(/state/i);
        expect(provider).not.toHaveBeenCalled();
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
});

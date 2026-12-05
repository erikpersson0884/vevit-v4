import { AuthorizationCode } from "gammait";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
import { createAuthController } from "../../controllers/authController.js";

const authService = {
    loginUser: vi.fn(),
    loginWithGamma: vi.fn().mockResolvedValue("application-token"),
};

beforeEach(() => {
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
        const res = { redirect: vi.fn() } as unknown as Response;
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
            { redirect: vi.fn() } as unknown as Response,
        ))).rejects.toThrow(/state/i);
        expect(provider).not.toHaveBeenCalled();
    });
});

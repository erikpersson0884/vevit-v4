import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { beforeEach, describe, expect, it, vi } from "vitest";

const users = vi.hoisted(() => ({
    getUserByExternalAccount: vi.fn(),
    getUserByUsername: vi.fn(),
    getUserById: vi.fn(),
    createUserWithExternalAccount: vi.fn(),
    linkExternalAccount: vi.fn(),
}));
vi.mock("../../services/userService.js", () => ({ createUserService: () => users }));

import { createAuthService } from "../../services/authService.js";

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("JWT_SECRET", "test-secret");
});

describe("Gamma account linking", () => {
    it("requests verification instead of linking a matching username", async () => {
        users.getUserByUsername.mockResolvedValue({ id: "existing", username: "name" });
        const result = await createAuthService().loginWithGamma("gamma-id", { nickname: "name" });
        expect(result).toEqual({ linkRequired: true, userId: "existing", username: "name", gammaId: "gamma-id" });
        expect(users.linkExternalAccount).not.toHaveBeenCalled();
        expect(users.createUserWithExternalAccount).not.toHaveBeenCalled();
    });

    it("links only after checking the matching account's password", async () => {
        users.getUserById.mockResolvedValue({ id: "existing", password: await bcrypt.hash("correct", 10) });
        const service = createAuthService();
        await expect(service.linkGammaAccount("existing", "gamma-id", "wrong")).rejects.toThrow("Invalid credentials");
        expect(users.linkExternalAccount).not.toHaveBeenCalled();
        const token = await service.linkGammaAccount("existing", "gamma-id", "correct");
        expect(users.linkExternalAccount).toHaveBeenCalledWith("existing", "gamma", "gamma-id");
        expect(jwt.verify(token, "test-secret")).toMatchObject({ userId: "existing" });
    });

    it("rejects accounts without a password", async () => {
        users.getUserById.mockResolvedValue({ id: "existing", password: null });
        await expect(createAuthService().linkGammaAccount("existing", "gamma-id", "password")).rejects.toThrow("Invalid credentials");
        expect(users.linkExternalAccount).not.toHaveBeenCalled();
    });

    it("allows a verified retry without relinking, but never changes another account's link", async () => {
        users.getUserById.mockResolvedValue({ id: "existing", password: await bcrypt.hash("correct", 10) });
        const service = createAuthService();
        users.getUserByExternalAccount.mockResolvedValue({ id: "existing" });
        await expect(service.linkGammaAccount("existing", "gamma-id", "correct")).resolves.toEqual(expect.any(String));
        users.getUserByExternalAccount.mockResolvedValue({ id: "other" });
        await expect(service.linkGammaAccount("existing", "gamma-id", "correct")).rejects.toThrow("already linked");
        expect(users.linkExternalAccount).not.toHaveBeenCalled();
    });

    it("connects an authenticated user and rejects a Gamma account belonging to someone else", async () => {
        const service = createAuthService();
        await service.connectGammaAccount("existing", "gamma-id");
        expect(users.linkExternalAccount).toHaveBeenCalledWith("existing", "gamma", "gamma-id");
        users.linkExternalAccount.mockClear();
        users.getUserByExternalAccount.mockResolvedValue({ id: "other" });
        await expect(service.connectGammaAccount("existing", "gamma-id")).rejects.toThrow("already linked");
        expect(users.linkExternalAccount).not.toHaveBeenCalled();
    });

    it("logs into an already linked Gamma account without looking up its nickname", async () => {
        users.getUserByExternalAccount.mockResolvedValue({ id: "linked" });
        const result = await createAuthService().loginWithGamma("gamma-id", { nickname: "name" });
        expect(result).toHaveProperty("token");
        expect(users.getUserByUsername).not.toHaveBeenCalled();
    });

    it("creates an account when the nickname is available", async () => {
        users.createUserWithExternalAccount.mockResolvedValue({ id: "new" });
        const result = await createAuthService().loginWithGamma("gamma-id", { nickname: "name" });
        expect(result).toHaveProperty("token");
        expect(users.createUserWithExternalAccount).toHaveBeenCalledWith("gamma", "gamma-id", "name");
    });
});

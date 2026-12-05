import bcrypt from "bcrypt";
import { describe, expect, it, vi } from "vitest";

const lookup = vi.hoisted(() => vi.fn());
vi.mock("../../services/userService.js", () => ({
    createUserService: () => ({ getUserByUsername: lookup }),
}));

import { createAuthService } from "../../services/authService.js";

describe("password authentication", () => {
    it("accepts a correct password against a stored bcrypt hash", async () => {
        vi.stubEnv("JWT_SECRET", "test-secret");
        lookup.mockResolvedValue({
            id: "user-1",
            password: await bcrypt.hash("correct-password", 10),
        });
        await expect(createAuthService().loginUser("user", "correct-password")).resolves.toEqual(expect.any(String));
    });

    it("rejects an incorrect password", async () => {
        lookup.mockResolvedValue({ id: "user-1", password: await bcrypt.hash("correct-password", 10) });
        await expect(createAuthService().loginUser("user", "wrong-password")).rejects.toThrow("Invalid credentials");
    });
});

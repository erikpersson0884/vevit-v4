import bcrypt from "bcrypt";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "../../../prisma/generated/prisma/client.js";
import { UserService } from "../../services/userService.js";

const prisma = {
    user: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
    },
};
const service = new UserService(prisma as unknown as PrismaClient);

beforeEach(() => {
    vi.resetAllMocks();
    prisma.user.findFirst.mockResolvedValue(null);
    prisma.user.findUnique.mockResolvedValue({
        id: "user-1",
        username: "test-user",
        password: "old-password",
        role: "user",
        createdAt: new Date(),
        updatedAt: new Date(),
    });
    prisma.user.create.mockImplementation(({ data }) => Promise.resolve(data));
    prisma.user.update.mockImplementation(({ data }) => Promise.resolve(data));
});

describe("password storage", () => {
    it("hashes a password when creating a user", async () => {
        await service.createUser("test-user", "new-password");
        const stored = prisma.user.create.mock.calls[0][0].data.password;
        expect(stored).not.toBe("new-password");
        expect(await bcrypt.compare("new-password", stored)).toBe(true);
    });

    it("hashes a replacement password", async () => {
        await service.updateUser("user-1", undefined, "new-password");
        const stored = prisma.user.update.mock.calls[0][0].data.password;
        expect(stored).not.toBe("new-password");
        expect(await bcrypt.compare("new-password", stored)).toBe(true);
    });
});

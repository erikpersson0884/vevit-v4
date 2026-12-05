import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    transaction: vi.fn(),
    usersFind: vi.fn(),
    usersCreate: vi.fn(),
    vevsFind: vi.fn(),
    vevsCreate: vi.fn(),
    usersDelete: vi.fn(),
    vevsDelete: vi.fn(),
    accountsDelete: vi.fn(),
    userAchievementsDelete: vi.fn(),
    hash: vi.fn(),
}));

vi.mock("../lib/prisma.js", () => ({ default: { $transaction: mocks.transaction } }));
vi.mock("bcrypt", () => ({ default: { hash: mocks.hash } }));

import { seedDevelopment } from "../scripts/developmentSeed.js";

beforeEach(() => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DATABASE_URL", "postgresql://test:test@localhost:5432/test");
    mocks.transaction.mockImplementation(async (callback) => callback({
        user: { findMany: mocks.usersFind, createMany: mocks.usersCreate, deleteMany: mocks.usersDelete },
        vev: { findMany: mocks.vevsFind, createMany: mocks.vevsCreate, deleteMany: mocks.vevsDelete },
        externalAccount: { deleteMany: mocks.accountsDelete },
        userAchievement: { deleteMany: mocks.userAchievementsDelete },
    }));
    mocks.usersFind.mockResolvedValue([]);
    mocks.vevsFind.mockResolvedValue([]);
    mocks.hash.mockResolvedValue("hashed-demo-password");
});

afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
});

describe("development seed", () => {
    it("creates ten users and twenty valid past and upcoming vevs, then skips existing records", async () => {
        expect(await seedDevelopment()).toEqual({ users: 10, vevs: 20 });
        const users = mocks.usersCreate.mock.calls[0][0].data;
        const vevs = mocks.vevsCreate.mock.calls[0][0].data;
        expect(users).toHaveLength(10);
        expect(users.every((user: { passwordIsHashed: boolean }) => user.passwordIsHashed)).toBe(true);
        expect(vevs).toHaveLength(20);
        const now = new Date();
        expect(vevs.filter((vev: { date: Date }) => vev.date < now)).toHaveLength(10);
        expect(vevs.filter((vev: { date: Date }) => vev.date > now)).toHaveLength(10);
        expect(vevs.every((vev: { challengerId: string; challengedId: string; winnerId: string | null }) =>
            vev.challengerId !== vev.challengedId &&
            (vev.winnerId === null || [vev.challengerId, vev.challengedId].includes(vev.winnerId)))).toBe(true);

        mocks.usersFind.mockResolvedValue(users);
        mocks.vevsFind.mockResolvedValue(vevs);
        expect(await seedDevelopment()).toEqual({ users: 0, vevs: 0 });
        expect(mocks.usersCreate).toHaveBeenCalledTimes(1);
        expect(mocks.vevsCreate).toHaveBeenCalledTimes(1);
    });

    it("rejects production, remote databases, and conflicting user names before writing", async () => {
        vi.stubEnv("NODE_ENV", "production");
        await expect(seedDevelopment()).rejects.toThrow("NODE_ENV=development");
        vi.stubEnv("NODE_ENV", "development");
        vi.stubEnv("DATABASE_URL", "postgresql://test:test@remote.example:5432/test");
        await expect(seedDevelopment()).rejects.toThrow("local database");
        expect(mocks.transaction).not.toHaveBeenCalled();

        vi.stubEnv("DATABASE_URL", "postgresql://test:test@localhost:5432/test");
        mocks.usersFind.mockResolvedValue([{ id: "existing-user", username: "Alva" }]);
        await expect(seedDevelopment()).rejects.toThrow("Seed user conflict");
        expect(mocks.usersCreate).not.toHaveBeenCalled();
        expect(mocks.vevsCreate).not.toHaveBeenCalled();
    });

    it("keeps previously seeded users without renaming them or creating duplicates", async () => {
        const oldUsers = Array.from({ length: 10 }, (_, index) => ({
            id: `d0000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
            username: `demo_${String(index + 1).padStart(2, "0")}`,
        }));
        mocks.usersFind.mockResolvedValue(oldUsers);
        expect(await seedDevelopment()).toEqual({ users: 0, vevs: 20 });
        expect(mocks.usersCreate).not.toHaveBeenCalled();
    });

    it("deletes all existing records inside the seed transaction when resetting", async () => {
        expect(await seedDevelopment({ reset: true })).toEqual({ users: 10, vevs: 20 });
        expect(mocks.accountsDelete).toHaveBeenCalledOnce();
        expect(mocks.userAchievementsDelete).toHaveBeenCalledOnce();
        expect(mocks.vevsDelete).toHaveBeenCalledOnce();
        expect(mocks.usersDelete).toHaveBeenCalledOnce();
        expect(mocks.usersDelete.mock.invocationCallOrder[0]).toBeLessThan(mocks.usersCreate.mock.invocationCallOrder[0]);
    });
});

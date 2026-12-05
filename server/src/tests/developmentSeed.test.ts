import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    transaction: vi.fn(),
    usersFind: vi.fn(),
    usersCreate: vi.fn(),
    vevsFind: vi.fn(),
    vevsCreate: vi.fn(),
    vevsCount: vi.fn(),
    achievementsFind: vi.fn(),
    userAchievementsCreate: vi.fn(),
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
        vev: { findMany: mocks.vevsFind, createMany: mocks.vevsCreate, count: mocks.vevsCount, deleteMany: mocks.vevsDelete },
        achievement: { findMany: mocks.achievementsFind },
        externalAccount: { deleteMany: mocks.accountsDelete },
        userAchievement: { createMany: mocks.userAchievementsCreate, deleteMany: mocks.userAchievementsDelete },
    }));
    mocks.usersFind.mockResolvedValue([]);
    mocks.vevsFind.mockResolvedValue([]);
    mocks.achievementsFind.mockResolvedValue([]);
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

    it("awards only qualifying achievements to demo users and safely retries existing awards", async () => {
        mocks.achievementsFind.mockResolvedValue([
            { id: "first-booking", category: "book_vev", threshold: 1 },
            { id: "first-win", category: "wins", threshold: 1 },
            { id: "many-wins", category: "wins", threshold: 2 },
            { id: "first-challenge", category: "challenged", threshold: 1 },
        ]);
        mocks.vevsCount.mockImplementation(({ where }) => {
            const vevs: Array<{ challengerId: string; challengedId: string; winnerId: string | null; date: Date }> =
                mocks.vevsCreate.mock.calls[0][0].data;
            return vevs.filter(vev =>
                vev.date < where.date.lt &&
                (!where.challengerId || vev.challengerId === where.challengerId) &&
                (!where.challengedId || vev.challengedId === where.challengedId) &&
                (!where.winnerId || vev.winnerId === where.winnerId)).length;
        });

        await seedDevelopment();

        expect(mocks.userAchievementsCreate).toHaveBeenCalledTimes(30);
        expect(mocks.userAchievementsCreate.mock.calls.every(([args]) =>
            args.skipDuplicates && args.data.length === 1 &&
            ["first-booking", "first-win", "first-challenge"].includes(args.data[0].achievementId) &&
            args.data[0].userId.startsWith("d0000000-0000-4000-8000-"))).toBe(true);
        expect(mocks.vevsCreate.mock.invocationCallOrder[0]).toBeLessThan(mocks.userAchievementsCreate.mock.invocationCallOrder[0]);

        mocks.usersFind.mockResolvedValue(mocks.usersCreate.mock.calls[0][0].data);
        mocks.vevsFind.mockResolvedValue(mocks.vevsCreate.mock.calls[0][0].data);
        await seedDevelopment();
        expect(mocks.userAchievementsCreate).toHaveBeenCalledTimes(60);
        expect(mocks.userAchievementsCreate.mock.calls.slice(30).every(([args]) => args.skipDuplicates)).toBe(true);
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

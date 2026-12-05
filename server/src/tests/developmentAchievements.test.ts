import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    transaction: vi.fn(),
    findUser: vi.fn(),
    findAchievement: vi.fn(),
    findAchievements: vi.fn(),
    createAwards: vi.fn(),
}));

vi.mock("../lib/prisma.js", () => ({ default: { $transaction: mocks.transaction } }));

import { awardDevelopmentAchievements } from "../scripts/developmentAchievements.js";

beforeEach(() => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DATABASE_URL", "postgresql://test:test@localhost:5432/test");
    mocks.transaction.mockImplementation(async callback => callback({
        user: { findUnique: mocks.findUser },
        achievement: { findUnique: mocks.findAchievement, findMany: mocks.findAchievements },
        userAchievement: { createMany: mocks.createAwards },
    }));
    mocks.findUser.mockResolvedValue({ id: "user-1" });
    mocks.findAchievement.mockResolvedValue({ id: "achievement-1" });
    mocks.findAchievements.mockResolvedValue([{ id: "achievement-1" }, { id: "achievement-2" }]);
    mocks.createAwards.mockResolvedValue({ count: 1 });
});

afterEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
});

describe("development achievement awards", () => {
    it("awards one achievement by username and key", async () => {
        expect(await awardDevelopmentAchievements({ username: "Alva", key: "WIN_1_VEV" }))
            .toEqual({ awarded: 1, total: 1 });
        expect(mocks.findUser).toHaveBeenCalledWith({ where: { username: "Alva" }, select: { id: true } });
        expect(mocks.findAchievement).toHaveBeenCalledWith({ where: { key: "WIN_1_VEV" }, select: { id: true } });
        expect(mocks.createAwards).toHaveBeenCalledWith({
            data: [{ userId: "user-1", achievementId: "achievement-1" }],
            skipDuplicates: true,
        });
    });

    it("awards the catalog and reports existing awards on repeated runs", async () => {
        expect(await awardDevelopmentAchievements({ username: "Alva", all: true }))
            .toEqual({ awarded: 1, total: 2 });
        expect(mocks.createAwards).toHaveBeenCalledWith({
            data: [
                { userId: "user-1", achievementId: "achievement-1" },
                { userId: "user-1", achievementId: "achievement-2" },
            ],
            skipDuplicates: true,
        });
        mocks.createAwards.mockResolvedValue({ count: 0 });
        expect(await awardDevelopmentAchievements({ username: "Alva", all: true }))
            .toEqual({ awarded: 0, total: 2 });
    });

    it("rejects non-development and remote or overridden hosts before touching the database", async () => {
        vi.stubEnv("NODE_ENV", "production");
        await expect(awardDevelopmentAchievements({ username: "Alva", all: true })).rejects.toThrow("NODE_ENV=development");
        vi.stubEnv("NODE_ENV", "development");
        vi.stubEnv("DATABASE_URL", "postgresql://test:test@remote.example:5432/test");
        await expect(awardDevelopmentAchievements({ username: "Alva", all: true })).rejects.toThrow("local database");
        vi.stubEnv("DATABASE_URL", "postgresql://test:test@localhost:5432/test?host=remote.example");
        await expect(awardDevelopmentAchievements({ username: "Alva", all: true })).rejects.toThrow("local database");
        expect(mocks.transaction).not.toHaveBeenCalled();
    });

    it("rejects missing inputs, unknown users or keys, and an empty catalog", async () => {
        await expect(awardDevelopmentAchievements({ username: " ", all: true })).rejects.toThrow("username");
        await expect(awardDevelopmentAchievements({ username: "Alva", key: " " })).rejects.toThrow("key");
        expect(mocks.transaction).not.toHaveBeenCalled();

        mocks.findUser.mockResolvedValueOnce(null);
        await expect(awardDevelopmentAchievements({ username: "missing", all: true })).rejects.toThrow("User not found");
        mocks.findAchievement.mockResolvedValueOnce(null);
        await expect(awardDevelopmentAchievements({ username: "Alva", key: "missing" })).rejects.toThrow("Achievement not found");
        mocks.findAchievements.mockResolvedValueOnce([]);
        await expect(awardDevelopmentAchievements({ username: "Alva", all: true })).rejects.toThrow("No achievements found");
        expect(mocks.createAwards).not.toHaveBeenCalled();
    });
});

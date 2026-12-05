import { beforeEach, describe, expect, it, vi } from "vitest";
import AchievementService from "../../services/achievementService.js";
import type { Achievement } from "../../../prisma/generated/prisma/client.js";

const repository = {
    getAllAchievements: vi.fn(),
    getUserAchievements: vi.fn(),
    awardAchievementToUser: vi.fn(),
};
const meetsCondition = vi.fn();
const achievement: Achievement = {
    id: "first", key: "first", name: "First", description: "First vev",
    category: "book_vev", threshold: 1, createdAt: new Date(), updatedAt: new Date(),
};
const service = new AchievementService(repository, meetsCondition);

beforeEach(() => {
    vi.resetAllMocks();
    repository.getAllAchievements.mockResolvedValue([achievement]);
});

describe("achievement service", () => {
    it("returns achievements and a user's awards from the repository", async () => {
        repository.getUserAchievements.mockResolvedValue([{ userId: "user", achievementId: "first" }]);
        expect(await service.getAllAchievements()).toEqual([achievement]);
        expect(await service.getAchievementsForUser("user")).toEqual([{ userId: "user", achievementId: "first" }]);
    });

    it("checks eligibility when a user's achievements are viewed", async () => {
        meetsCondition.mockResolvedValue(true);
        repository.getUserAchievements.mockResolvedValue([]);
        await service.getAchievementsForUser("user");
        expect(meetsCondition).toHaveBeenCalledWith(achievement, "user");
        expect(repository.awardAchievementToUser).toHaveBeenCalledOnce();
        expect(repository.awardAchievementToUser).toHaveBeenCalledWith("user", "first");
    });

    it("does not award an ineligible achievement", async () => {
        meetsCondition.mockResolvedValue(false);
        await service.checkAndAwardAchievements("user");
        expect(repository.awardAchievementToUser).not.toHaveBeenCalled();
    });
});

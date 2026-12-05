import { beforeEach, describe, expect, it, vi } from "vitest";
import AchievementService from "../../services/achievementService.js";
import type { Achievement } from "../../../prisma/generated/prisma/client.js";

const repository = {
    getAllAchievements: vi.fn(),
    getUserAchievements: vi.fn(),
    hasUserAchievement: vi.fn(),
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

    it("awards an eligible achievement only if it is not already awarded", async () => {
        meetsCondition.mockResolvedValue(true);
        repository.hasUserAchievement.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
        await service.checkAndAwardAchievements("user");
        await service.checkAndAwardAchievements("user");
        expect(meetsCondition).toHaveBeenCalledWith(achievement, "user");
        expect(repository.awardAchievementToUser).toHaveBeenCalledOnce();
        expect(repository.awardAchievementToUser).toHaveBeenCalledWith("user", "first");
    });

    it("does not award an ineligible achievement", async () => {
        meetsCondition.mockResolvedValue(false);
        await service.checkAndAwardAchievements("user");
        expect(repository.hasUserAchievement).not.toHaveBeenCalled();
        expect(repository.awardAchievementToUser).not.toHaveBeenCalled();
    });
});

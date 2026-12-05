import { describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
import { AchievementsController } from "../../controllers/achievementController.js";

describe("achievement endpoints", () => {
    it("returns achievement definitions and the requested user's awards", async () => {
        const definition = {
            id: "achievement", key: "first", name: "First", description: "First vev",
            category: "book_vev", threshold: 1, createdAt: new Date(), updatedAt: new Date(),
        };
        const award = { id: "award", userId: "user", achievementId: "achievement", achievedAt: new Date() };
        const service = {
            getAllAchievements: vi.fn().mockResolvedValue([definition]),
            getAchievementsForUser: vi.fn().mockResolvedValue([award]),
            checkAndAwardAchievements: vi.fn(),
        };
        const controller = new AchievementsController(service);
        const response = { json: vi.fn() } as unknown as Response;
        await controller.getAllAchievements({} as Request, response);
        expect(response.json).toHaveBeenLastCalledWith([definition]);
        await controller.getAchievementsForUser({ params: { id: "user" } } as unknown as Request, response);
        expect(service.getAchievementsForUser).toHaveBeenCalledWith("user");
        expect(response.json).toHaveBeenLastCalledWith([award]);
    });
});

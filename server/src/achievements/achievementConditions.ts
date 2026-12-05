import { Achievement } from "../../prisma/generated/prisma/client.js";
import IVevRepository from "../models/repositories/IVevRepository.js";
import VevRepository from "../repositories/vevRepository.js";

export async function meetsAchievementCondition(
    achievement: Achievement,
    userId: string,
    vevRepo: IVevRepository = new VevRepository()
): Promise<boolean> {
    if (achievement.category === "book_vev") {
        const completedVevs = await vevRepo.countPastVevsCreatedByUserId(userId);
        return achievement.threshold !== null && completedVevs >= achievement.threshold;
    }

    if (achievement.category === "challenged") {
        const challengedCount = await vevRepo.countPastVevsChallengedToUserId(userId);
        return achievement.threshold !== null && challengedCount >= achievement.threshold;
    }

    if (achievement.category === "wins") {
        const wins = await vevRepo.countPastVevsWonByUserId(userId);
        return achievement.threshold !== null && wins >= achievement.threshold;
    }

    return false;
}

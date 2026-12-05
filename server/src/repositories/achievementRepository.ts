import IAchievementsRepository from "../models/repositories/IAchievementsRepository.js";

import { PrismaClient, UserAchievement, Achievement } from "../../prisma/generated/prisma/client.js";
import prisma from "../lib/prisma.js";

export class AchievementRepository implements IAchievementsRepository {
    private prisma: Pick<PrismaClient, "achievement" | "userAchievement">;

    constructor(prismaClient: Pick<PrismaClient, "achievement" | "userAchievement"> = prisma) {
        this.prisma = prismaClient;
    }

    async awardAchievementToUser(userId: string, achievementId: string): Promise<void> {
        await this.prisma.userAchievement.createMany({
            data: [{
                userId,
                achievementId,
            }],
            skipDuplicates: true,
        });
    }

    async getAllAchievements(): Promise<Achievement[]> {
        const records = await this.prisma.achievement.findMany();
        return records;
    }

    async getUserAchievements(userId: string): Promise<UserAchievement[]> {
        const records = await this.prisma.userAchievement.findMany({
            where: { userId },
        });
        return records;
    }
}

export default AchievementRepository;
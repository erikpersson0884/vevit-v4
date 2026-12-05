import AchievementRepository from "../repositories/achievementRepository.js";
import IAchievementService from "../models/services/IAchievementService.js";
import { Achievement, UserAchievement } from "../../prisma/generated/prisma/client.js";
import { meetsAchievementCondition } from "../achievements/achievementConditions.js";
import IAchievementsRepository from "../models/repositories/IAchievementsRepository.js";


export class AchievementService implements IAchievementService {
    private achievementRepository: IAchievementsRepository;

    constructor(
        achievementRepository: IAchievementsRepository = new AchievementRepository(),
        private readonly meetsCondition: typeof meetsAchievementCondition = meetsAchievementCondition,
    ) {
        this.achievementRepository = achievementRepository;
    }

    async getAllAchievements(): Promise<Achievement[]> {
        return this.achievementRepository.getAllAchievements();
    }

    async getAchievementsForUser(userId: string): Promise<UserAchievement[]> {
        return this.achievementRepository.getUserAchievements(userId);
    }

    private async awardAchievement(userId: string, achievementId: string): Promise<void> {
        const hasAchievement = await this.achievementRepository.hasUserAchievement(userId, achievementId);
        if (!hasAchievement) {
            await this.achievementRepository.awardAchievementToUser(userId, achievementId);
        }
    }

    async checkAndAwardAchievements(userId: string): Promise<void> {
        const achievements: Achievement[] = await this.achievementRepository.getAllAchievements();

        for (const achievement of achievements) {
            if (await this.meetsCondition(achievement, userId)) {
                await this.awardAchievement(userId, achievement.id);
            }

        }
    }
}

export default AchievementService;

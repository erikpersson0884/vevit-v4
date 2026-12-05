import { UserAchievement, Achievement } from "../../../prisma/generated/prisma/client.js";

export default interface IAchievementService {
    checkAndAwardAchievements(userId: string): Promise<void>;
    getAchievementsForUser(userId: string): Promise<UserAchievement[]>;
    getAllAchievements(): Promise<Achievement[]>;
}

import { Request, Response } from "express";
import IAchievementsController from "../models/controllers/IAchievementsController.js";
import IAchievementService from "../models/services/IAchievementService.js";
import { AchievementDefinitionSchema, AchievementSchema } from "../models/dtos/AchievementDTO.js";
import AchievementService from "../services/achievementService.js";
import { sendValidatedResponse } from "../middleware/validateResponseMiddleware.js";
import { UserAchievement } from "../../prisma/generated/prisma/client.js";


export class AchievementsController implements IAchievementsController{
    private achievementService: IAchievementService;

    constructor(achievementService: IAchievementService = new AchievementService()) {
        this.achievementService = achievementService;
    }

    public async getAchievementsForUser(req: Request, res: Response): Promise<void> {
        const userId = req.params.id;
        
        const achievements: UserAchievement[] = await this.achievementService.getAchievementsForUser(userId);
        sendValidatedResponse(res, AchievementSchema.array(), achievements);
    }

    public async getAllAchievements(req: Request, res: Response) {
        const achievements = await this.achievementService.getAllAchievements();
        sendValidatedResponse(res, AchievementDefinitionSchema.array(), achievements);
    }
}

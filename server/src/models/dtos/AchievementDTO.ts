import { z } from "zod";


export const AchievementSchema = z.object({
    id: z.string(),
    userId: z.string(),
    achievementId: z.string(),
    achievedAt: z.date()
});

export type AchievementDTO = z.infer<typeof AchievementSchema>;

export const AchievementDefinitionSchema = z.object({
    id: z.string(),
    key: z.string(),
    name: z.string(),
    description: z.string(),
    category: z.string(),
    threshold: z.number().nullable(),
    createdAt: z.date(),
    updatedAt: z.date(),
});

import prisma from "../lib/prisma.js";
import { assertDevelopmentDatabase } from "./developmentDatabase.js";

type AwardRequest =
    | { username: string; key: string }
    | { username: string; all: true };

export async function awardDevelopmentAchievements(request: AwardRequest): Promise<{ awarded: number; total: number }> {
    assertDevelopmentDatabase();
    if (!request.username.trim()) throw new Error("A username is required.");
    if ("key" in request && !request.key.trim()) throw new Error("An achievement key is required.");

    return prisma.$transaction(async tx => {
        const user = await tx.user.findUnique({ where: { username: request.username }, select: { id: true } });
        if (!user) throw new Error(`User not found: ${request.username}`);

        const achievements = "key" in request
            ? [await tx.achievement.findUnique({ where: { key: request.key }, select: { id: true } })]
            : await tx.achievement.findMany({ select: { id: true } });

        if ("key" in request && achievements[0] === null) {
            throw new Error(`Achievement not found: ${request.key}`);
        }
        const ids = achievements.flatMap(achievement => achievement ? [achievement.id] : []);
        if (ids.length === 0) throw new Error("No achievements found. Apply the database migrations first.");

        const result = await tx.userAchievement.createMany({
            data: ids.map(achievementId => ({ userId: user.id, achievementId })),
            skipDuplicates: true,
        });
        return { awarded: result.count, total: ids.length };
    });
}

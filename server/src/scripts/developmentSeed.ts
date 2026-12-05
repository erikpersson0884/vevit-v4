import bcrypt from "bcrypt";
import { meetsAchievementCondition } from "../achievements/achievementConditions.js";
import prisma from "../lib/prisma.js";
import AchievementRepository from "../repositories/achievementRepository.js";
import VevRepository from "../repositories/vevRepository.js";
import AchievementService from "../services/achievementService.js";
import { assertDevelopmentDatabase } from "./developmentDatabase.js";

const userIds = Array.from({ length: 10 }, (_, index) =>
    `d0000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`);
const usernames = ["Alva", "Oskar", "Maja", "Elias", "Sofia", "Viktor", "Nora", "Hugo", "Linn", "Arvid"];
const previousUsernames = userIds.map((_, index) => `demo_${String(index + 1).padStart(2, "0")}`);
const vevIds = Array.from({ length: 20 }, (_, index) =>
    `d1000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`);
const reasons = ["Vänskaplig utmaning", "En klassisk duell", "Dags för revansch", "För äran"];
const demoPassword = "vevit-demo";

export async function seedDevelopment(options: { reset?: boolean } = {}): Promise<{ users: number; vevs: number }> {
    assertDevelopmentDatabase();

    return prisma.$transaction(async tx => {
        if (options.reset) {
            await tx.userAchievement.deleteMany();
            await tx.externalAccount.deleteMany();
            await tx.vev.deleteMany();
            await tx.user.deleteMany();
        }
        const existingUsers = await tx.user.findMany({
            where: { OR: [{ id: { in: userIds } }, { username: { in: usernames } }] },
            select: { id: true, username: true },
        });
        const existingUserIds = new Set(existingUsers.map(user => user.id));
        for (const user of existingUsers) {
            const index = userIds.indexOf(user.id);
            const nameIndex = usernames.indexOf(user.username);
            if ((index === -1 && nameIndex !== -1 && !existingUserIds.has(userIds[nameIndex])) ||
                (index !== -1 && user.username !== usernames[index] && user.username !== previousUsernames[index])) {
                throw new Error(`Seed user conflict for ${user.username}; no data was changed.`);
            }
        }

        const existingVevs = await tx.vev.findMany({
            where: { id: { in: vevIds } },
            select: { id: true, challengerId: true, challengedId: true },
        });
        for (const vev of existingVevs) {
            const index = vevIds.indexOf(vev.id);
            if (vev.challengerId !== userIds[index % 10] || vev.challengedId !== userIds[(index + 1) % 10]) {
                throw new Error(`Seed vev conflict for ${vev.id}; no data was changed.`);
            }
        }

        const missingUserIds = userIds.filter(id => !existingUserIds.has(id));
        if (missingUserIds.length > 0) {
            const users = await Promise.all(missingUserIds.map(async id => ({
                id,
                username: usernames[userIds.indexOf(id)],
                password: await bcrypt.hash(demoPassword, 12),
                passwordIsHashed: true,
            })));
            await tx.user.createMany({ data: users });
        }

        const existingVevIds = new Set(existingVevs.map(vev => vev.id));
        const now = new Date();
        const vevs = vevIds.flatMap((id, index) => {
            if (existingVevIds.has(id)) return [];
            const date = new Date(now);
            date.setDate(date.getDate() + (index < 10 ? index - 10 : index - 9));
            const bookedDate = new Date(date);
            bookedDate.setDate(bookedDate.getDate() - 2);
            return [{
                id,
                challengerId: userIds[index % 10],
                challengedId: userIds[(index + 1) % 10],
                date,
                bookedDate,
                reason: reasons[index % reasons.length],
                winnerId: index < 10 ? userIds[index % 10] : null,
            }];
        });
        if (vevs.length > 0) await tx.vev.createMany({ data: vevs });

        const vevRepository = new VevRepository(tx);
        const achievementService = new AchievementService(
            new AchievementRepository(tx),
            (achievement, userId) => meetsAchievementCondition(achievement, userId, vevRepository),
        );
        for (const userId of userIds) {
            await achievementService.checkAndAwardAchievements(userId);
        }

        return { users: missingUserIds.length, vevs: vevs.length };
    }, { timeout: 60000 });
}

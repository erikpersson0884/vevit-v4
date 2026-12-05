import prisma from "../lib/prisma.js";
import { awardDevelopmentAchievements } from "./developmentAchievements.js";

async function main(): Promise<void> {
    const [mode, username, key, ...extra] = process.argv.slice(2);
    if (!username || extra.length > 0 ||
        (mode === "one" ? !key : mode !== "all" || key !== undefined)) {
        throw new Error("Usage: award one <username> <achievement-key> | award all <username>");
    }

    const request = mode === "one" && key !== undefined
        ? { username, key }
        : { username, all: true as const };
    const result = await awardDevelopmentAchievements(request);
    console.log(`Awarded ${result.awarded} of ${result.total} achievement(s) to ${username}; ${result.total - result.awarded} already earned.`);
}

main()
    .catch(error => {
        console.error("Development achievement award failed:", error);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());

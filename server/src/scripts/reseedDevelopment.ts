import prisma from "../lib/prisma.js";
import { seedDevelopment } from "./developmentSeed.js";

async function main(): Promise<void> {
    if (process.argv.length !== 3 || process.argv[2] !== "--confirm") {
        throw new Error("This deletes all users, external accounts and vevs. Pass --confirm to proceed.");
    }
    const { users, vevs } = await seedDevelopment({ reset: true });
    console.log(`Reset development data and created ${users} user(s) and ${vevs} vev(s).`);
}

main()
    .catch(error => {
        console.error("Development reset failed:", error);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());

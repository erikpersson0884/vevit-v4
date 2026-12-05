import prisma from "../lib/prisma.js";
import { seedDevelopment } from "./developmentSeed.js";

seedDevelopment()
    .then(({ users, vevs }) => console.log(`Created ${users} development user(s) and ${vevs} vev(s).`))
    .catch(error => {
        console.error("Development seed failed:", error);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());

import bcrypt from "bcrypt";
import prisma from "../lib/prisma.js";

async function main(): Promise<void> {
    const count = await prisma.$transaction(async tx => {
        const users = await tx.user.findMany({
            where: { passwordIsHashed: false, password: { not: null } },
            select: { id: true, password: true },
        });
        for (const user of users) {
            if (user.password === null) continue;
            if (Buffer.byteLength(user.password, "utf8") > 72) {
                throw new Error(`Password for user ${user.id} exceeds 72 UTF-8 bytes; reset it before migrating.`);
            }
            const password = await bcrypt.hash(user.password, 12);
            const result = await tx.user.updateMany({
                where: { id: user.id, password: user.password, passwordIsHashed: false },
                data: { password, passwordIsHashed: true },
            });
            if (result.count !== 1) throw new Error(`User ${user.id} changed during migration; retry.`);
        }
        return users.length;
    }, { timeout: 600000 });
    console.log(`Migrated ${count} password(s).`);
}

main()
    .catch(error => {
        console.error("Password migration failed:", error);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());

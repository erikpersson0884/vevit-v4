import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("database migrations", () => {
    it("does not ignore new Prisma migrations", () => {
        let ignored = false;
        try {
            execFileSync("git", ["check-ignore", "--no-index", "-q", "server/prisma/migrations/example/migration.sql"], {
                cwd: "..",
                stdio: "ignore",
            });
            ignored = true;
        } catch (error) {
            if (!(error instanceof Error) || !("status" in error) || error.status !== 1) throw error;
        }
        expect(ignored).toBe(false);
    });

    it("includes a translated description for every current achievement key", () => {
        const initial = readFileSync(new URL("../../prisma/migrations/20261205122540_achievements/migration.sql", import.meta.url), "utf8");
        const translated = readFileSync(new URL("../../prisma/migrations/20261205122543_swedish_achievement_descriptions/migration.sql", import.meta.url), "utf8");
        const keys = [...initial.matchAll(/gen_random_uuid\(\)::text, '([^']+)'/g)]
            .map(match => match[1] === "CHALLANGE_50_OPPONENTS" ? "CHALLANGE_100_OPPONENTS" : match[1]);
        const translatedKeys = [...translated.matchAll(/\('([^']+)', '[^']+'\)/g)].map(match => match[1]);
        expect(keys).toHaveLength(9);
        expect(translatedKeys.sort()).toEqual(keys.sort());
    });
});

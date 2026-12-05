import { execFileSync } from "node:child_process";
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
});

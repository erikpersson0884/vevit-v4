import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import type { Achievement, PrismaClient } from "../../../prisma/generated/prisma/client.js";
import { meetsAchievementCondition } from "../../achievements/achievementConditions.js";
import VevRepository from "../../repositories/vevRepository.js";

const now = new Date("2026-01-01T12:00:00Z");
const achievement: Achievement = {
    id: "hundred", key: "CHALLANGE_100_OPPONENTS", name: "Hundred", description: "",
    category: "book_vev", threshold: 100, createdAt: now, updatedAt: now,
};

afterEach(() => vi.useRealTimers());

describe("achievement completion", () => {
    it("requires 100 past matches and excludes upcoming matches", async () => {
        vi.useFakeTimers();
        vi.setSystemTime(now);
        const dates = [
            ...Array.from({ length: 99 }, () => new Date("2025-12-01T12:00:00Z")),
            new Date("2026-01-02T12:00:00Z"),
        ];
        const count = vi.fn(({ where }: { where: { challengerId: string; date: { lt: Date } } }) =>
            Promise.resolve(dates.filter(date => where.challengerId === "user" && date < where.date.lt).length));
        const repo = new VevRepository({ vev: { count } } as unknown as PrismaClient);
        await expect(meetsAchievementCondition(achievement, "user", repo)).resolves.toBe(false);
        dates.push(new Date("2025-12-02T12:00:00Z"));
        await expect(meetsAchievementCondition(achievement, "user", repo)).resolves.toBe(true);
    });

    it("migrates the existing challenger milestone to the 100-vev key and threshold", () => {
        const migration = readFileSync(
            new URL("../../../prisma/migrations/20261205122542_hundred_vev_achievement/migration.sql", import.meta.url),
            "utf8",
        );
        expect(migration).toMatch(/"key"\s*=\s*'CHALLANGE_100_OPPONENTS'/);
        expect(migration).toMatch(/"threshold"\s*=\s*100\b/);
        expect(migration).toMatch(/WHERE\s+"key"\s*=\s*'CHALLANGE_50_OPPONENTS'/);
    });

    it.each([
        ["challenged", "challengedId"],
        ["wins", "winnerId"],
    ])("counts only past matches for %s milestones", async (category, field) => {
        vi.useFakeTimers();
        vi.setSystemTime(now);
        const count = vi.fn().mockResolvedValue(1);
        const repo = new VevRepository({ vev: { count } } as unknown as PrismaClient);
        await expect(meetsAchievementCondition({ ...achievement, category, threshold: 1 }, "user", repo)).resolves.toBe(true);
        expect(count).toHaveBeenCalledWith({ where: { [field]: "user", date: { lt: now } } });
    });
});

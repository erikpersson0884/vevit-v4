import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "../../../prisma/generated/prisma/client.js";

const userExists = vi.hoisted(() => vi.fn());
vi.mock("../../services/userService.js", () => ({
    createUserService: () => ({ checkIfUserIdExists: userExists }),
}));

import { VevService } from "../../services/vevService.js";

const participant = "11111111-1111-4111-8111-111111111111";
const otherParticipant = "22222222-2222-4222-8222-222222222222";
const outsider = "33333333-3333-4333-8333-333333333333";
const vev = {
    id: "44444444-4444-4444-8444-444444444444",
    challengerId: participant,
    challengedId: otherParticipant,
    date: new Date("2025-01-01T10:00:00Z"),
    bookedDate: new Date("2024-12-01T10:00:00Z"),
    reason: "",
    winnerId: null,
};
const prisma = {
    vev: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        count: vi.fn(),
    },
    achievement: { findMany: vi.fn() },
    userAchievement: { createMany: vi.fn() },
    $transaction: vi.fn(),
};
const service = new VevService(prisma as unknown as PrismaClient);

beforeEach(() => {
    vi.resetAllMocks();
    userExists.mockResolvedValue(true);
    prisma.vev.findUnique.mockResolvedValue(vev);
    prisma.vev.create.mockResolvedValue(vev);
    prisma.vev.update.mockImplementation(({ data }) => Promise.resolve({ ...vev, ...data }));
    prisma.$transaction.mockImplementation(callback => callback(prisma));
    prisma.achievement.findMany.mockResolvedValue([]);
});

describe("booking integrity", () => {
    it("rejects a winner who is not in the booking", async () => {
        await expect(service.setVevWinner(vev.id, outsider)).rejects.toThrow();
        expect(prisma.vev.update).not.toHaveBeenCalled();
    });

    it("rejects creation when the challenged user does not exist", async () => {
        userExists.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
        await expect(service.createVev(participant, outsider, vev.date, "")).rejects.toThrow();
        expect(prisma.vev.create).not.toHaveBeenCalled();
    });

    it("creates a booking and awards eligible achievements in the same transaction", async () => {
        prisma.achievement.findMany.mockResolvedValue([{ id: "first", category: "book_vev", threshold: 1 }]);
        prisma.vev.count.mockResolvedValue(1);
        await expect(service.createVev(participant, otherParticipant, vev.date, "")).resolves.toEqual(vev);
        expect(prisma.$transaction).toHaveBeenCalledOnce();
        expect(prisma.userAchievement.createMany).toHaveBeenCalledWith({
            data: [{ userId: participant, achievementId: "first" }],
            skipDuplicates: true,
        });
    });

    it("allows a participant to win a past booking", async () => {
        await expect(service.setVevWinner(vev.id, participant)).resolves.toMatchObject({ winnerId: participant });
    });

    it.each(["winner endpoint", "general update"])("checks win achievements after %s", async (method) => {
        prisma.achievement.findMany.mockResolvedValue([{ id: "win", category: "wins", threshold: 1 }]);
        prisma.vev.count.mockImplementation(({ where }) => Promise.resolve(where.winnerId === participant ? 1 : 0));
        if (method === "winner endpoint") {
            await service.setVevWinner(vev.id, participant);
        } else {
            await service.updateVev(vev.id, undefined, participant);
        }
        expect(prisma.userAchievement.createMany).toHaveBeenCalledWith({
            data: [{ userId: participant, achievementId: "win" }],
            skipDuplicates: true,
        });
    });

    it("does not allow moving a completed booking into the future while retaining its winner", async () => {
        prisma.vev.findUnique.mockResolvedValue({ ...vev, winnerId: participant });
        await expect(service.updateVev(vev.id, new Date("2100-01-01T10:00:00Z"))).rejects.toThrow();
        expect(prisma.vev.update).not.toHaveBeenCalled();
    });
});

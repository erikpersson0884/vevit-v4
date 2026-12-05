import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
import type { AuthenticatedRequest } from "../../types/AuthenticatedRequest.js";
import type { IVevService } from "../../models/services/IVevService.js";
import { createVevController } from "../../controllers/vevController.js";
import { UpdateVevSchema } from "../../models/dtos/VevDTO.js";

const userId = "22222222-2222-4222-8222-222222222222";
const vevId = "11111111-1111-4111-8111-111111111111";
const outsiderId = "33333333-3333-4333-8333-333333333333";
const challengedId = "44444444-4444-4444-8444-444444444444";
const vev = {
    id: vevId,
    challengerId: userId,
    challengedId,
    date: new Date("2025-01-01T10:00:00Z"),
    bookedDate: new Date("2024-12-01T10:00:00Z"),
    reason: "test",
    winnerId: null,
};

const service: IVevService = {
    checkIfUserInVev: vi.fn(),
    getVevsPaginated: vi.fn(),
    getVevById: vi.fn(),
    createVev: vi.fn(),
    updateVev: vi.fn(),
    setVevWinner: vi.fn(),
    deleteVev: vi.fn(),
    getTotalNumberOfVevs: vi.fn(),
};

const controller = createVevController(service);
const response = () => ({ json: vi.fn(), status: vi.fn() } as unknown as Response);
const request = (body: object = {}, actorId = outsiderId) => ({
    params: { id: vevId },
    user: {
        id: actorId,
        username: "test-user",
        password: null,
        role: "user",
        createdAt: new Date(),
        updatedAt: new Date(),
    },
    body,
} as unknown as AuthenticatedRequest);

beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(service.checkIfUserInVev).mockResolvedValue(false);
    vi.mocked(service.getVevById).mockResolvedValue(vev);
    vi.mocked(service.deleteVev).mockResolvedValue(vev);
    vi.mocked(service.setVevWinner).mockResolvedValue(vev);
    vi.mocked(service.updateVev).mockResolvedValue(vev);
});

describe("booking authorization", () => {
    it("rejects deletion by a user who is not a participant", async () => {
        await expect(Promise.resolve(controller.deleteVev(request(), response()))).rejects.toThrow();
        expect(service.deleteVev).not.toHaveBeenCalled();
    });

    it("rejects changing the winner by a user who is not a participant", async () => {
        await expect(Promise.resolve(controller.setVevWinner(request({ winnerId: outsiderId }), response()))).rejects.toThrow();
        expect(service.setVevWinner).not.toHaveBeenCalled();
    });

    it("does not allow a non-participant to be set as winner through general updates", async () => {
        vi.mocked(service.checkIfUserInVev).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
        await expect(Promise.resolve(controller.updateVev(request({ winnerId: outsiderId }, userId), response()))).rejects.toThrow();
        expect(service.updateVev).not.toHaveBeenCalled();
    });
});

describe("booking requests", () => {
    it("accepts an ISO date in a JSON update", () => {
        const result = UpdateVevSchema.safeParse({ date: "2026-01-01T10:00:00.000Z" });
        expect(result.success).toBe(true);
    });

    it("returns the filtered total, not the number of all bookings", async () => {
        vi.mocked(service.getVevsPaginated).mockResolvedValue([vev]);
        vi.mocked(service.getTotalNumberOfVevs).mockImplementation(async (...args: unknown[]) => args.length ? 1 : 10);
        const res = response();
        const req = {
            query: { filterTime: "future", filterUser: "all" },
        } as unknown as Request;

        await controller.getVevsPaginated(req, res);
        expect(vi.mocked(res.json).mock.calls[0][0]).toMatchObject({ total: 1 });
    });
});

import { IVev } from '../models/IVev.js';
import { v4 as uuidv4 } from 'uuid';
import prismaClient from "../lib/prisma.js";
import { createUserService } from './userService.js';
import { IUserService } from '../models/services/IUserService.js';
import { PrismaClient, Prisma } from "../../prisma/generated/prisma/client.js";
import { UserNotFoundError } from '../errors/UserNotFoundError.js';
import { NotAllowedToUpdateError } from '../errors/NotAllowedToUpdateError.js';
import { IVevService, VevFilter } from '../models/services/IVevService.js';
import { VevNotFoundError } from '../errors/VevNotFoundError.js';
import { UpdateFailedError } from '../errors/UpdateFailedError.js';
import AchievementService from './achievementService.js';
import AchievementRepository from '../repositories/achievementRepository.js';
import VevRepository from '../repositories/vevRepository.js';
import { meetsAchievementCondition } from '../achievements/achievementConditions.js';


export class VevService implements IVevService {
    private prisma: PrismaClient;
    private userService: IUserService = createUserService();

    constructor(prismaClient: PrismaClient) {
        this.prisma = prismaClient;
    }

    private async awardAchievements(tx: Prisma.TransactionClient, vev: IVev): Promise<void> {
        const vevRepository = new VevRepository(tx);
        const achievementService = new AchievementService(
            new AchievementRepository(tx),
            (achievement, userId) => meetsAchievementCondition(achievement, userId, vevRepository),
        );
        await achievementService.checkAndAwardAchievements(vev.challengerId);
        if (vev.challengedId !== vev.challengerId) {
            await achievementService.checkAndAwardAchievements(vev.challengedId);
        }
    }

    public async checkIfUserInVev(userId: string, vevId: string): Promise<boolean> {
        const vev = await this.prisma.vev.findUnique({
            where: { id: vevId },
            include: { challenger: true, challenged: true }
        });
        if (!vev) {
            throw new VevNotFoundError(`Vev with id ${vevId} not found`);
        }
        return vev.challengerId === userId || vev.challengedId === userId;
    }


    private buildWhere(filterBy: VevFilter): Prisma.VevWhereInput {
        if (filterBy.userFilter === "mine" && !filterBy.userId) throw new Error("userId must be provided when filterUser is 'mine'");
        return {
            AND: [
                filterBy.timeFilter === "future" ? { date: { gte: new Date() } } : {},
                filterBy.timeFilter === "past" ? { date: { lt: new Date() } } : {},
                filterBy.userFilter === "mine" && filterBy.userId ? {
                    OR: [{ challengerId: filterBy.userId }, { challengedId: filterBy.userId }]
                } : {},
            ],
        };
    }

    public async getVevsPaginated(
        skip: number = 0, 
        take: number = 20, // default page size
        orderBy?: { field: "date" | "challengerId" | "challengedId", direction: "asc" | "desc" },
        filterBy: VevFilter = { timeFilter: "all", userFilter: "all", userId: undefined }
    ): Promise<IVev[]> {
        return await this.prisma.vev.findMany({
            skip,
            take,
            ...(orderBy ? {
                orderBy: orderBy.field === "date"
                    ? { date: orderBy.direction }
                    : { [orderBy.field === "challengerId" ? "challenger" : "challenged"]: { username: orderBy.direction } },
            } : {}),
            where: this.buildWhere(filterBy),
        });
    }

    public async getTotalNumberOfVevs(filterBy: VevFilter = { timeFilter: "all", userFilter: "all", userId: undefined }): Promise<number> {
        return await this.prisma.vev.count({ where: this.buildWhere(filterBy) });
    }

    public async createVev(
        challengerId: string, 
        challengedId: string, 
        date: Date, 
        reason: string
    ): Promise<IVev> {

        if (
            !(await this.userService.checkIfUserIdExists(challengerId)) ||
            !(await this.userService.checkIfUserIdExists(challengedId))
        ) {
            throw new UserNotFoundError("Tried to create vev with non-existing user id, " + challengerId + " or " + challengedId);
        }

        const bookedDate = new Date();

        return this.prisma.$transaction(async tx => {
            const newVev = await tx.vev.create({
                data: {
                    id: uuidv4(),
                    challengerId,
                    challengedId,
                    date,
                    bookedDate,
                    reason
                }
            });
            await this.awardAchievements(tx, newVev);
            return newVev;
        });
    }

    public async getVevById(id: string): Promise<IVev | null> {
        return await this.prisma.vev.findUnique({
            where: { id }
        });
    }

    public async updateVev(
        id: string, 
        date?: Date,
        winnerId?: string | null,
        reason?: string
    ): Promise<IVev | null> 
    {
        if (winnerId !== undefined || date !== undefined) {
            const vev = await this.getVevById(id);
            if (!vev) throw new VevNotFoundError(`Vev with id ${id} not found`);
            if (winnerId !== undefined || (date !== undefined && vev.winnerId !== null)) {
                this.validateWinner(vev, winnerId === undefined ? vev.winnerId : winnerId, date);
            }
        }
        return this.prisma.$transaction(async tx => {
            const updatedVev = await tx.vev.update({
                where: { id },
                data: { date, winnerId, reason },
            });
            await this.awardAchievements(tx, updatedVev);
            return updatedVev;
        });
    }

    private validateWinner(vev: IVev, winnerId: string | null, date?: Date): void {
        if ((date ?? vev.date) > new Date()) {
            throw new NotAllowedToUpdateError(`Vev with id ${vev.id} is in the future and cannot have a winner yet`);
        }
        if (winnerId !== null && winnerId !== vev.challengerId && winnerId !== vev.challengedId) {
            throw new NotAllowedToUpdateError(`User with id ${winnerId} is not part of the Vev with id ${vev.id}`);
        }
    }

    public async setVevWinner(id: string, winnerId: string | null): Promise<IVev | null> {
        const vev = await this.getVevById(id);
        if (!vev) {
            throw new VevNotFoundError(`Vev with id ${id} not found`);
        }
        this.validateWinner(vev, winnerId);

        return this.prisma.$transaction(async tx => {
            const updatedVev = await tx.vev.update({
                where: { id },
                data: { winnerId },
            });
            if (updatedVev.winnerId !== winnerId) {
                throw new UpdateFailedError(`Failed to update Vev with id ${id} to set winnerId to ${winnerId}`);
            }
            await this.awardAchievements(tx, updatedVev);
            return updatedVev;
        });
    }


    public async deleteVev(id: string): Promise<IVev | null> {
        const deletedVev = await this.prisma.vev.delete({
            where: { id }
        });
        return deletedVev;
    }
}

export const createVevService = (prisma: PrismaClient = prismaClient): IVevService => {
    return new VevService(prisma);
}


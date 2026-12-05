import { NextFunction, Request, Response } from "express";
import { createUserService } from "../services/userService.js";
import { IUserController } from "../models/controllers/IUserController.js";
import { AuthenticatedRequest } from "../types/AuthenticatedRequest.js";
import { IUser } from "../models/IUser.js";
import { UserResponseSchema, UserResponseArraySchema, CurrentUserResponseSchema } from '../models/dtos/UserDTOs.js';
import { sendValidatedResponse } from "../middleware/validateResponseMiddleware.js";
import { MissingUserIDError } from "../errors/MissingUserIDError.js";
import { UnauthorizedActionError } from "../errors/UnauthorizedActionError.js";

const userService = createUserService();

export const createUserController = (service = userService): IUserController => ({
    getAllUsers: async (req: Request, res: Response) => {
        const users: IUser[] = await service.getAllUsers();
        sendValidatedResponse(res, UserResponseArraySchema, users);
    },

    getUserById: async (req: Request, res: Response) => {
        const userId: string = req.params.id;
        const user: IUser | null = await service.getUserById(userId);
        if (user) {
            sendValidatedResponse(res, UserResponseSchema, user);
        }
        else res.status(404).json({ error: `User with id ${userId} not found` });
    },

    getCurrentUser: async (req: AuthenticatedRequest, res: Response) => {
        const user: IUser = req.user;
        const gammaConnected = await service.hasExternalAccount(user.id, "gamma");
        sendValidatedResponse(res, CurrentUserResponseSchema, { ...user, gammaConnected });
    },

    createUser: async (req: Request, res: Response) => {
        const { username, password } = req.body;
        const user = await service.createUser(username, password);
        sendValidatedResponse(res, UserResponseSchema, user);
    },

    updateUser: async (req: AuthenticatedRequest, res: Response) => {
        const authUser: IUser = req.user;
        let { username, password }: { username?: string, password?: string} = req.body;
        let userId: string = req.params.id;

        if (!userId) throw new MissingUserIDError();
        
        if (authUser.id !== userId && authUser.role !== 'admin') {
            throw new UnauthorizedActionError('Forbidden: Only admins can update other users');
        }

        const updatedUser: IUser | null = await service.updateUser(userId, username, password);

        if (updatedUser) sendValidatedResponse(res, UserResponseSchema, updatedUser);
        else res.status(404).json({ error: `User with id ${userId} not found` });
    },

    deleteUser: async (req: AuthenticatedRequest, res: Response) => {
        const authUser: IUser = req.user;
        let userId: string = req.params.id;
        if (!userId) throw new MissingUserIDError();
        
        if (authUser.id !== userId && authUser.role !== 'admin') {
            throw new UnauthorizedActionError('Forbidden: Only admins can delete other users');
        }

        await service.deleteUser(userId);
        res.json({ message: `User with id ${userId} deleted` });
    }
});

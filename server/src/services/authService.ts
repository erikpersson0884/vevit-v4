import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { GammaLoginResult, IAuthService } from "../models/services/IAuthService.js";
import { createUserService } from "./userService.js";
import { CustomError } from "../errors/CustomError.js";

class authService implements IAuthService {
    private readonly JWT_EXPIRATION_TIME = "1h";

    userService = createUserService();

    private signToken(userId: string): string {
        const secret = process.env.JWT_SECRET;
        if (!secret) throw new Error("JWT_SECRET is not configured");
        return jwt.sign({ userId }, secret, { expiresIn: this.JWT_EXPIRATION_TIME });
    }

    async loginUser(username: string, password: string): Promise<string> {
        const user = await this.userService.getUserByUsername(username);
        if (!user) throw new CustomError(401, "Invalid credentials");

        const match = user.password !== null && await bcrypt.compare(password, user.password);
        if (!match) throw new CustomError(401, "Invalid credentials");
        const userId = user.id;
        
        return this.signToken(userId);
    }

    async loginWithGamma(gammaId: string, profile: { nickname?: string }): Promise<GammaLoginResult> {
        let user = await this.userService.getUserByExternalAccount("gamma", gammaId);
        if (!user) {
            const existing = profile.nickname && await this.userService.getUserByUsername(profile.nickname);
            if (existing) {
                return { linkRequired: true, userId: existing.id, username: existing.username, gammaId };
            }
            user = await this.userService.createUserWithExternalAccount("gamma", gammaId, profile.nickname);
        }
        return { token: this.signToken(user.id) };
    }

    async linkGammaAccount(userId: string, gammaId: string, password: string): Promise<string> {
        const user = await this.userService.getUserById(userId);
        if (!user || !user.password || !await bcrypt.compare(password, user.password)) {
            throw new CustomError(401, "Invalid credentials");
        }
        await this.connectGammaAccount(user.id, gammaId);
        return this.signToken(user.id);
    }

    async connectGammaAccount(userId: string, gammaId: string): Promise<void> {
        const linkedUser = await this.userService.getUserByExternalAccount("gamma", gammaId);
        if (linkedUser) {
            if (linkedUser.id !== userId) throw new CustomError(409, "Gamma account is already linked");
            return;
        }
        await this.userService.linkExternalAccount(userId, "gamma", gammaId);
    }
}

export function createAuthService(): IAuthService {
    return new authService();
}
export default createAuthService;

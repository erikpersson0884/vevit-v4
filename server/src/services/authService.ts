import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { IAuthService } from "../models/services/IAuthService.js";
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

    async loginWithGamma(gammaId: string, profile: any): Promise<string> {
        // Check if user with this gammaId exists in your database
        let user = await this.userService.getUserByExternalAccount("gamma", gammaId);
        if (!user) {
            // If not, create a new user with the gammaId and profile information
            user = await this.userService.createUserWithExternalAccount("gamma", gammaId, profile.nickname);
        }
        // Generate and return a JWT for the user
        const userId = user.id;
        return this.signToken(userId);
    }
}

export function createAuthService(): IAuthService {
    return new authService();
}
export default createAuthService;

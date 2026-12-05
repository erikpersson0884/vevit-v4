import { randomBytes, timingSafeEqual } from "node:crypto";
import { Request, Response } from "express";
import { createAuthService } from "../services/authService.js";
import IAuthController from "../models/controllers/IAuthController.js";
import { IAuthService } from "../models/services/IAuthService.js";
import { AuthorizationCode } from "gammait";
import { CustomError } from "../errors/CustomError.js";

const defaultAuthService: IAuthService = createAuthService();
const stateCookie = "vevit_oauth_state";
const exchangeCookie = "vevit_oauth_token";
const callbackPath = "/api/auth/gamma/callback";
const exchangePath = "/api/auth/exchange";

const cookieValue = (req: Request, name: string): string | undefined =>
    req.headers?.cookie?.split(";").map(part => part.trim()).find(part => part.startsWith(`${name}=`))?.slice(name.length + 1);

const cookieOptions = (path: string) => ({
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path,
});

export const createAuthController = (authService: IAuthService = defaultAuthService): IAuthController => {
    const gammaClient = () => {
        const { GAMMA_CLIENT_ID, GAMMA_CLIENT_SECRET, GAMMA_REDIRECT_URI } = process.env;
        if (!GAMMA_CLIENT_ID || !GAMMA_CLIENT_SECRET || !GAMMA_REDIRECT_URI) {
            throw new Error("Gamma OAuth configuration is missing");
        }
        return new AuthorizationCode({
            clientId: GAMMA_CLIENT_ID,
            clientSecret: GAMMA_CLIENT_SECRET,
            redirectUri: GAMMA_REDIRECT_URI,
            scope: ["openid", "profile"],
        });
    };

    const login = async (req: Request, res: Response) => {
        const { username, password } = req.body;
        const token = await authService.loginUser(username, password);
        res.json({ token });
    };

    const startGammaLogin = async (req: Request, res: Response) => {
        const url = new URL(gammaClient().authorizeUrl());
        const state = randomBytes(32).toString("hex");
        url.searchParams.set("state", state);
        res.cookie(stateCookie, state, { ...cookieOptions(callbackPath), maxAge: 10 * 60 * 1000 });
        res.redirect(url.toString());
    };

    const handleGammaCallback = async (req: Request, res: Response) => {
        const state = req.query.state;
        const expected = cookieValue(req, stateCookie);
        res.clearCookie(stateCookie, cookieOptions(callbackPath));
        if (typeof state !== "string" || !expected || !/^[a-f0-9]{64}$/.test(state) ||
            !/^[a-f0-9]{64}$/.test(expected) || !timingSafeEqual(Buffer.from(state), Buffer.from(expected))) {
            throw new CustomError(400, "Invalid OAuth state");
        }
        const code = req.query.code;
        if (typeof code !== "string" || !code) throw new CustomError(400, "Authorization code is missing");
        const frontendUrl = process.env.frontend_url;
        if (!frontendUrl) throw new Error("frontend_url is not configured");
        const destination = new URL("/oauth/callback", frontendUrl);
        const callback = new URL(process.env.GAMMA_REDIRECT_URI!);
        if (destination.hostname !== callback.hostname) {
            throw new Error("frontend_url and GAMMA_REDIRECT_URI must use the same hostname");
        }
        const client = gammaClient();
        await client.generateToken(code);
        const profile = await client.userInfo();
        const token = await authService.loginWithGamma(profile.sub, profile);
        res.cookie(exchangeCookie, token, { ...cookieOptions(exchangePath), sameSite: "strict", maxAge: 60000 });
        res.setHeader("Cache-Control", "no-store");
        res.redirect(destination.toString());
    };

    const exchangeGammaToken = (req: Request, res: Response) => {
        const token = cookieValue(req, exchangeCookie);
        res.clearCookie(exchangeCookie, { ...cookieOptions(exchangePath), sameSite: "strict" });
        res.setHeader("Cache-Control", "no-store");
        if (!token) {
            res.status(401).json({ error: "OAuth session is missing or expired" });
            return;
        }
        res.json({ token });
    };

    return { login, startGammaLogin, handleGammaCallback, exchangeGammaToken };
};

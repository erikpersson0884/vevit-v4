import { randomBytes, timingSafeEqual } from "node:crypto";
import { Request, Response } from "express";
import { createAuthService } from "../services/authService.js";
import IAuthController from "../models/controllers/IAuthController.js";
import { IAuthService } from "../models/services/IAuthService.js";
import { AuthorizationCode } from "gammait";
import { CustomError } from "../errors/CustomError.js";
import jwt from "jsonwebtoken";

const { JsonWebTokenError } = jwt;

const defaultAuthService: IAuthService = createAuthService();
const stateCookie = "vevit_oauth_state";
const exchangeCookie = "vevit_oauth_token";
const linkCookie = "vevit_oauth_link";
const callbackPath = "/api/auth/gamma/callback";
const exchangePath = "/api/auth/exchange";
const authPath = "/api/auth";

const jwtSecret = (): string => {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error("JWT_SECRET is not configured");
    return secret;
};

const readLinkRequest = (req: Request): { targetId: string; gammaId: string; username: string } => {
    const token = cookieValue(req, linkCookie);
    if (!token) throw new CustomError(401, "Account linking session is missing or expired");
    let payload: string | jwt.JwtPayload;
    try {
        payload = jwt.verify(token, jwtSecret(), { algorithms: ["HS256"] });
    } catch (error) {
        if (error instanceof JsonWebTokenError) throw new CustomError(401, "Account linking session is invalid or expired");
        throw error;
    }
    if (typeof payload !== "object" || payload.purpose !== "gamma-link" ||
        typeof payload.targetId !== "string" || typeof payload.gammaId !== "string" ||
        typeof payload.username !== "string") {
        throw new CustomError(401, "Invalid account linking session");
    }
    return { targetId: payload.targetId, gammaId: payload.gammaId, username: payload.username };
};

const cookieValue = (req: Request, name: string): string | undefined =>
    req.headers?.cookie?.split(";").map(part => part.trim()).find(part => part.startsWith(`${name}=`))?.slice(name.length + 1);

const cookieOptions = (path: string) => ({
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path,
});

export const createAuthController = (authService: IAuthService = defaultAuthService): IAuthController => {
    const frontendDestination = () => {
        const frontendUrl = process.env.frontend_url;
        if (!frontendUrl || !process.env.GAMMA_REDIRECT_URI) throw new Error("OAuth URLs are not configured");
        const destination = new URL("/oauth/callback", frontendUrl);
        const callback = new URL(process.env.GAMMA_REDIRECT_URI);
        if (destination.hostname !== callback.hostname) {
            throw new Error("frontend_url and GAMMA_REDIRECT_URI must use the same hostname");
        }
        return destination;
    };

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
        const destination = frontendDestination();
        if (req.hostname !== destination.hostname) {
            res.redirect(new URL("/api/auth/gamma", destination).toString());
            return;
        }
        const url = new URL(gammaClient().authorizeUrl());
        const state = randomBytes(32).toString("hex");
        url.searchParams.set("state", state);
        res.clearCookie(linkCookie, { ...cookieOptions(authPath), sameSite: "strict" });
        res.clearCookie(exchangeCookie, { ...cookieOptions(exchangePath), sameSite: "strict" });
        res.cookie(stateCookie, state, { ...cookieOptions(callbackPath), maxAge: 10 * 60 * 1000 });
        res.redirect(url.toString());
    };

    const handleGammaCallback = async (req: Request, res: Response) => {
        const state = req.query.state;
        const expected = cookieValue(req, stateCookie);
        res.clearCookie(stateCookie, cookieOptions(callbackPath));
        if (typeof state !== "string" || !expected || !/^[a-f0-9]{64}$/.test(state) ||
            !/^[a-f0-9]{64}$/.test(expected) || !timingSafeEqual(Buffer.from(state), Buffer.from(expected))) {
            const destination = frontendDestination();
            destination.searchParams.set("error", "state");
            res.redirect(destination.toString());
            return;
        }
        const code = req.query.code;
        if (typeof code !== "string" || !code) throw new CustomError(400, "Authorization code is missing");
        const destination = frontendDestination();
        const client = gammaClient();
        await client.generateToken(code);
        const profile = await client.userInfo();
        const result = await authService.loginWithGamma(profile.sub, profile);
        if ("token" in result) {
            res.cookie(exchangeCookie, result.token, { ...cookieOptions(exchangePath), sameSite: "strict", maxAge: 60000 });
        } else {
            const pending = jwt.sign({
                purpose: "gamma-link",
                targetId: result.userId,
                gammaId: result.gammaId,
                username: result.username,
            }, jwtSecret(), { expiresIn: "10m" });
            res.cookie(linkCookie, pending, { ...cookieOptions(authPath), sameSite: "strict", maxAge: 10 * 60 * 1000 });
        }
        res.setHeader("Cache-Control", "no-store");
        res.redirect(destination.toString());
    };

    const exchangeGammaToken = (req: Request, res: Response) => {
        const token = cookieValue(req, exchangeCookie);
        res.clearCookie(exchangeCookie, { ...cookieOptions(exchangePath), sameSite: "strict" });
        res.setHeader("Cache-Control", "no-store");
        if (token) {
            res.json({ token });
        } else {
            const pending = readLinkRequest(req);
            res.json({ linkRequired: true, username: pending.username });
        }
    };

    const linkGammaAccount = async (req: Request, res: Response) => {
        const pending = readLinkRequest(req);
        const token = await authService.linkGammaAccount(pending.targetId, pending.gammaId, req.body.password);
        res.clearCookie(linkCookie, { ...cookieOptions(authPath), sameSite: "strict" });
        res.setHeader("Cache-Control", "no-store");
        res.json({ token });
    };

    return { login, startGammaLogin, handleGammaCallback, exchangeGammaToken, linkGammaAccount };
};

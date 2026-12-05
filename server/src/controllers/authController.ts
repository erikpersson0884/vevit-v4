import { randomBytes, timingSafeEqual } from "node:crypto";
import { Request, Response } from "express";
import { createAuthService } from "../services/authService.js";
import IAuthController from "../models/controllers/IAuthController.js";
import { IAuthService } from "../models/services/IAuthService.js";
import { AuthorizationCode } from "gammait";
import { CustomError } from "../errors/CustomError.js";
import jwt from "jsonwebtoken";
import { AuthenticatedRequest } from "../types/AuthenticatedRequest.js";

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

const readPendingLink = (req: Request, purpose: string): jwt.JwtPayload => {
    const token = cookieValue(req, linkCookie);
    if (!token) throw new CustomError(401, "Account linking session is missing or expired");
    let payload: string | jwt.JwtPayload;
    try {
        payload = jwt.verify(token, jwtSecret(), { algorithms: ["HS256"] });
    } catch (error) {
        if (error instanceof JsonWebTokenError) throw new CustomError(401, "Account linking session is invalid or expired");
        throw error;
    }
    if (typeof payload !== "object" || payload.purpose !== purpose ||
        typeof payload.targetId !== "string" || typeof payload.gammaId !== "string") {
        throw new CustomError(401, "Invalid account linking session");
    }
    return payload;
};

const readLinkRequest = (req: Request): { targetId: string; gammaId: string; username: string } => {
    const payload = readPendingLink(req, "gamma-link");
    if (typeof payload.username !== "string") throw new CustomError(401, "Invalid account linking session");
    return { targetId: payload.targetId, gammaId: payload.gammaId, username: payload.username };
};

const readConnectionRequest = (req: Request): { targetId: string; gammaId: string } => {
    const payload = readPendingLink(req, "gamma-connect");
    return { targetId: payload.targetId, gammaId: payload.gammaId };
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

    const startGammaConnection = async (req: Request, res: Response) => {
        const destination = frontendDestination();
        if (req.hostname !== destination.hostname || (req.headers?.origin && req.headers.origin !== destination.origin)) {
            res.status(409).json({ message: "Use the configured frontend address", frontendUrl: destination.origin });
            return;
        }
        const url = new URL(gammaClient().authorizeUrl());
        const state = randomBytes(32).toString("hex");
        url.searchParams.set("state", state);
        const pending = jwt.sign({
            purpose: "gamma-connect-state",
            targetId: (req as AuthenticatedRequest).user.id,
            state,
        }, jwtSecret(), { expiresIn: "10m" });
        res.clearCookie(linkCookie, { ...cookieOptions(authPath), sameSite: "strict" });
        res.clearCookie(exchangeCookie, { ...cookieOptions(exchangePath), sameSite: "strict" });
        res.cookie(stateCookie, `connect.${pending}`, { ...cookieOptions(callbackPath), maxAge: 10 * 60 * 1000 });
        res.setHeader("Cache-Control", "no-store");
        res.json({ url: url.toString() });
    };

    const handleGammaCallback = async (req: Request, res: Response) => {
        const state = req.query.state;
        const stored = cookieValue(req, stateCookie);
        res.clearCookie(stateCookie, cookieOptions(callbackPath));
        let expected = stored;
        let targetId: string | undefined;
        if (stored?.startsWith("connect.")) {
            expected = undefined;
            try {
                const payload = jwt.verify(stored.slice("connect.".length), jwtSecret(), { algorithms: ["HS256"] });
                if (typeof payload === "object" && payload.purpose === "gamma-connect-state" &&
                    typeof payload.targetId === "string" && typeof payload.state === "string") {
                    expected = payload.state;
                    targetId = payload.targetId;
                }
            } catch (error) {
                if (!(error instanceof JsonWebTokenError)) throw error;
            }
        }
        if (typeof state !== "string" || !expected || !/^[a-f0-9]{64}$/.test(state) ||
            !/^[a-f0-9]{64}$/.test(expected) || !timingSafeEqual(Buffer.from(state), Buffer.from(expected))) {
            const destination = frontendDestination();
            destination.searchParams.set("error", "state");
            res.redirect(destination.toString());
            return;
        }
        if (req.query.error) {
            const destination = frontendDestination();
            destination.searchParams.set("error", "cancelled");
            res.redirect(destination.toString());
            return;
        }
        const code = req.query.code;
        if (typeof code !== "string" || !code) throw new CustomError(400, "Authorization code is missing");
        const destination = frontendDestination();
        const client = gammaClient();
        await client.generateToken(code);
        const profile = await client.userInfo();
        if (targetId) {
            const pending = jwt.sign({ purpose: "gamma-connect", targetId, gammaId: profile.sub }, jwtSecret(), { expiresIn: "10m" });
            res.cookie(linkCookie, pending, { ...cookieOptions(authPath), sameSite: "strict", maxAge: 10 * 60 * 1000 });
            res.setHeader("Cache-Control", "no-store");
            destination.searchParams.set("link", "confirm");
            res.redirect(destination.toString());
            return;
        }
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

    const confirmGammaConnection = async (req: Request, res: Response) => {
        const pending = readConnectionRequest(req);
        if (pending.targetId !== (req as AuthenticatedRequest).user.id) {
            throw new CustomError(403, "Sign in to the account that started linking");
        }
        await authService.connectGammaAccount(pending.targetId, pending.gammaId);
        res.clearCookie(linkCookie, { ...cookieOptions(authPath), sameSite: "strict" });
        res.setHeader("Cache-Control", "no-store");
        res.json({ linked: true });
    };

    return { login, startGammaLogin, startGammaConnection, handleGammaCallback, exchangeGammaToken, linkGammaAccount, confirmGammaConnection };
};


export type GammaLoginResult =
    | { token: string }
    | { linkRequired: true; userId: string; username: string; gammaId: string };

export interface IAuthService {
    loginUser(username: string, password: string): Promise<string>;
    loginWithGamma(gammaId: string, profile: { nickname?: string }): Promise<GammaLoginResult>;
    linkGammaAccount(userId: string, gammaId: string, password: string): Promise<string>;
    connectGammaAccount(userId: string, gammaId: string): Promise<void>;
}

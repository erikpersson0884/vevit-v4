import { AxiosResponse } from 'axios';
import api from './axiosInstance';

type GammaExchange = { token: string } | { linkRequired: true; username: string };
let exchangePromise: Promise<GammaExchange> | null = null;
let connectionPromise: Promise<void> | null = null;

const authApi = {
    login: async (username: string, password: string): Promise<string> => {
        const response = await api.post('/auth/login', { username, password });
        return response.data.token;
    },
    register: async (username: string, password: string): Promise<string> => {
        const response: AxiosResponse = await api.post('/auth/register', { username, password });
        return response.data;
    },
    loginWithGamma: (): void => {
        window.location.replace("/api/auth/gamma");
    },
    startGammaConnection: async (): Promise<void> => {
        const response = await api.post<{ url: string }>("/auth/gamma/connect");
        window.location.replace(response.data.url);
    },
    confirmGammaConnection: (): Promise<void> => {
        if (!connectionPromise) {
            connectionPromise = api.post("/auth/gamma/connect/confirm")
                .then(() => undefined)
                .finally(() => { connectionPromise = null; });
        }
        return connectionPromise;
    },
    exchangeGammaToken: (): Promise<GammaExchange> => {
        if (!exchangePromise) {
            exchangePromise = api.post<GammaExchange>("/auth/exchange")
                .then(response => response.data)
                .finally(() => { exchangePromise = null; });
        }
        return exchangePromise;
    },
    linkGammaAccount: async (password: string): Promise<string> => {
        const response = await api.post<{ token: string }>("/auth/gamma/link", { password });
        return response.data.token;
    },
};

export default authApi;

import api from "./axiosInstance";

export interface Achievement {
    id: string;
    key: string;
    name: string;
    description: string;
}

export interface UserAchievement {
    achievementId: string;
    achievedAt: string;
}

export const achievementApi = {
    async getAll(): Promise<Achievement[]> {
        const response = await api.get<Achievement[]>("/achievements");
        return response.data;
    },
    async getForUser(userId: string): Promise<UserAchievement[]> {
        const response = await api.get<UserAchievement[]>(`/achievements/${encodeURIComponent(userId)}`);
        return response.data;
    },
};

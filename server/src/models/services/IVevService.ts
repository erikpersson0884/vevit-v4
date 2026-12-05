import { IVev } from '../IVev.js';

export interface VevFilter {
    timeFilter: "all" | "future" | "past";
    userFilter: "all" | "mine";
    userId: string | undefined;
}

export interface IVevService {
    checkIfUserInVev(userId: string, vevId: string): Promise<boolean>;
    getVevsPaginated(
        skip: number, 
        take: number, 
        orderBy?: { field: "date" | "challengerId" | "challengedId", direction: "asc" | "desc" },  
        filterBy?: VevFilter
    ): Promise<IVev[]>;
    getVevById(id: string): Promise<IVev | null>;
    createVev(challengerId: string, challengedId: string, date: Date, reason: string): Promise<IVev>;
    updateVev(id: string, date?: Date, winnerId?: string | null, reason?: string): Promise<IVev | null>;
    setVevWinner(vevId: string, winnerId: string | null): Promise<IVev | null>;
    deleteVev(id: string): Promise<IVev | null>;
    getTotalNumberOfVevs(filterBy?: VevFilter): Promise<number>;
}

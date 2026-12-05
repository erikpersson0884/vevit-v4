import React, { createContext, useContext, useState, ReactNode, useEffect, useRef, useCallback } from 'react';
import vevApi from '../api/vevApi';

import { useAuthContext } from './authContext';


interface VevContextProps {
    vevs: IVev[];
    filteredVevs: IVev[];
    fetchVevs: () => void;
    createVev: (challangedId: string, date: string, reason: string) => Promise<boolean>;
    updateVev: (vevId: string, options: UpdateVevOptions) => Promise<boolean>;
    updateVevWinner: (vevId: string, winnerId: string | null) => Promise<boolean>;
    deleteVev: (vevId: string) => Promise<boolean>;

    selectedVev: IVev | null;
    setSelectedVev: React.Dispatch<React.SetStateAction<IVev | null>>;

    setFilters: React.Dispatch<React.SetStateAction<{
        timeFilter: "all" | "future" | "past";
        userFilter: "all" | "mine";
    }>>;
    setSortConfig: React.Dispatch<React.SetStateAction<sortOptions>>;
    toggleSort: (key: sortingKeys) => void;

    filters: IFilterOptions;
    sortOptions: sortOptions;
}

const VevContext = createContext<VevContextProps | undefined>(undefined);

export const VevProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const { currentUser } = useAuthContext();
    const userId = currentUser?.id;
    const [ vevs, setVevs ] = useState<IVev[]>([]);
    const [ selectedVev, setSelectedVev ] = useState<IVev | null>(null);

    const [filters, setFilters] = useState<IFilterOptions>({
        timeFilter: 'all',
        userFilter: 'all',
    });
    const [sortConfig, setSortConfig] = useState<sortOptions>({key: "time", order: "asc"});

    const data = useRef<IVev[]>([]);
    const nextPage = useRef(0);
    const total = useRef<number | null>(null);
    const loading = useRef(false);
    const generation = useRef(0);

    const toggleSort = (key: sortingKeys) => {
        setSortConfig(prev => {
            if (prev.key === key) {
                // Same key → flip order
                return { key, order: prev.order === "asc" ? "desc" : "asc" };
            }
            // New key → start ascending
            return { key, order: "asc" };
        });
    };

    const loadPage = useCallback(async (reset: boolean) => {
        if (reset) {
            generation.current++;
            data.current = [];
            nextPage.current = 0;
            total.current = null;
            loading.current = false;
            setVevs([]);
        }
        if (loading.current || (total.current !== null && data.current.length >= total.current)) return;
        const requestGeneration = generation.current;
        const page = nextPage.current;
        loading.current = true;
        try {
            const { vevs: newVevs, total: newTotal}: FetchVevsResponse = await vevApi.fetchVevs(
                page, 
                undefined,
                sortConfig.key, 
                sortConfig.order, 
                filters.timeFilter, 
                userId ? filters.userFilter : "all"
            );
            if (requestGeneration !== generation.current) return;
            const existing = new Set(data.current.map(vev => vev.id));
            data.current = [...data.current, ...newVevs.filter(vev => !existing.has(vev.id))
                .map(vev => ({ ...vev, date: new Date(vev.date) }))];
            setVevs(data.current);
            setSelectedVev(selected => selected ? data.current.find(vev => vev.id === selected.id) ?? null : null);
            nextPage.current = page + 1;
            total.current = newVevs.length === 0 ? data.current.length : newTotal;
        } catch (error) {
            console.error('Error fetching vevs:', error);
        } finally {
            if (requestGeneration === generation.current) loading.current = false;
        }
    }, [filters, sortConfig, userId]);

    useEffect(() => {
        void loadPage(true);
        return () => { generation.current++; };
    }, [loadPage]);

    const fetchVevs = () => { void loadPage(false); };

    const createVev = async (challangedId: string, date: string, reason: string): Promise<boolean> => {
        try {
            await vevApi.createVev(challangedId, date, reason)
            await loadPage(true);
            return true;
        } catch (error) {
            console.error('Error creating VEV:', error);
            return false;
        }
    };

    const updateVev = async (vevId: string, options: UpdateVevOptions): Promise<boolean> => {
        try {
            const vevToUpdate = data.current.find(vev => vev.id === vevId);
            if (!vevToUpdate) throw new Error("Tried to update a vev that did not exist");

            const success = await vevApi.updateVev(vevId, options);
            await loadPage(true);
            return success;
        } catch (error) {
            console.error("Error updating VEV:", error);
            return false;
        }
    };

    const updateVevWinner = async (
        vevId: string,
        winnerId: string | null
    ): Promise<boolean> => {
        try {
            await vevApi.updateWinner(vevId, winnerId)
            await loadPage(true);
            return true;
        }
        catch (error) {
            console.error('Error updating vev winner', error)
            return false;
        }
    }

    const deleteVev = async (vevId: string) => {
        try {
            const success = await vevApi.deleteVev(vevId);
            await loadPage(true);
            return success;
        } catch (error) {
            console.error('Error deleting VEV:', error);
            return false;
        }
    };

    return (
        <VevContext.Provider value={{ 
            vevs, 
            filteredVevs: vevs,
            fetchVevs,
            createVev,
            updateVev,
            updateVevWinner,
            deleteVev,
            selectedVev,
            setSelectedVev,
            setFilters,
            setSortConfig,
            toggleSort,
            filters,
            sortOptions: sortConfig,
        }}>
            {children}
        </VevContext.Provider>
    );
};

export const useVevContext = (): VevContextProps => {
    const context = useContext(VevContext);
    if (!context) {
        throw new Error('useVevContext must be used within a VevProvider');
    }
    return context;
};

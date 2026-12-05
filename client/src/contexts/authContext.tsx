import React, { createContext, useEffect, useContext, useState, ReactNode } from 'react';
import authApi from '../api/authApi';
import userApi from '../api/userApi';
import { clearAuthToken, setAuthToken } from '../api/axiosInstance';

interface AuthContextType {
    currentUser: IUser | null;
    isLoggedIn: boolean;
    login: (username: string, password: string) => Promise<boolean>;
    logout: () => void;
    loginWithGamma: () => Promise<boolean>;

    showAuthPopup: boolean;
    setShowAuthPopup: React.Dispatch<React.SetStateAction<boolean>>;
    setAuthToken: (token: string) => void;
    completeGammaLogin: () => Promise<{ linkRequired: true; username: string } | null>;
    linkGammaAccount: (password: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [ currentUser, setCurrentUser ] = useState<IUser | null>(null);
    const [ isLoggedIn, setIsLoggedIn ] = useState<boolean>(!!currentUser);
    const [ showAuthPopup, setShowAuthPopup ] = React.useState(false);

    const getCurrentUser = async (): Promise<void> => {
        const user = await userApi.getCurrentUser();
        if (!user) throw new Error("Unable to load current user");
        user.isAdmin = user.role === 'admin';
        setCurrentUser(user);
    }

    
    useEffect(() => {
        setIsLoggedIn(!!currentUser);
    }, [currentUser]);

    useEffect(() => {
        const fetchUser = async () => {
            try {
                await getCurrentUser();
            } catch (error) {
                console.error('Failed to fetch current user', error);
            }
        };
        if (localStorage.getItem('authToken')) {
            fetchUser();
        }
    }, []);

    const login = async (username: string, password: string): Promise<boolean> => {
        try {
            const token: string = await authApi.login(username, password);
            if (token) {
                setAuthToken(token);
                await getCurrentUser();
                return true;
            }
        } catch (error: unknown) {
            console.error('Login failed', error);
        }
        return false;
    };

    const loginWithGamma = async (): Promise<boolean> => {
        try {
            authApi.loginWithGamma();
        } catch (error: unknown) {
            console.error('Gamma login failed', error);
        }
        return false;
    };

    const logout = () => {
        setCurrentUser(null);
        clearAuthToken();
    };

    const completeGammaLogin = async () => {
        const result = await authApi.exchangeGammaToken();
        if ("linkRequired" in result) return result;
        setAuthToken(result.token);
        await getCurrentUser();
        return null;
    };

    const linkGammaAccount = async (password: string) => {
        const token = await authApi.linkGammaAccount(password);
        setAuthToken(token);
        await getCurrentUser();
    };

    return (
        <AuthContext.Provider value={{ currentUser, isLoggedIn, login, logout, showAuthPopup, setShowAuthPopup, loginWithGamma, setAuthToken, completeGammaLogin, linkGammaAccount }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuthContext = (): AuthContextType => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
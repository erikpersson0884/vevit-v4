import { useAuthContext } from "../../contexts/authContext";
import { useState, useEffect } from "react";
import ActionPopupWindow from "../actionPopupWindow/ActionPopupWindow";
import PopupWindow from "../popupWindow/PopupWindow";
import UpdateUserPopup from "../updateUserPopup/UpdateUserPopup";
import AchievementPopup from "../achievementPopup/AchievementPopup";
import { useUsersContext } from "../../contexts/usersContext";
import './AuthPopup.css';
import userAttributesIcon from '../../assets/user-attributes.svg';
import usersIcon from '../../assets/users.svg';
import vevitLogo from '../../assets/vevit-white.png';
import itLogo from '../../itlogo.svg';

import { Link } from "react-router-dom";
import axios from "axios";

const errortextDisplayTime = 5000; // milliseconds

enum PopupType {
    CHOOSE_LOGIN = 'choose-login',
    LOGIN = 'login',
    REGISTER = 'register',
    PROFILE = 'profile',
    UPDATE = 'update',
    ACHIEVEMENTS = 'achievements',
}

const AuthPopup: React.FC = () => {
    const { login, logout, currentUser, showAuthPopup, setShowAuthPopup, loginWithGamma, startGammaConnection } = useAuthContext();
    const { createUser } = useUsersContext();

    const [ username, setUsername ] = useState(currentUser ? currentUser.username : '');
    const [ password, setPassword ] = useState('');
    const [ errorText, setErrorText ] = useState<string | null>(null);
    const [ connectionError, setConnectionError ] = useState<string | null>(null);
    const [ connecting, setConnecting ] = useState(false);

    const [popupType, setPopupType] = useState<PopupType>(PopupType.CHOOSE_LOGIN);

    useEffect(() => {
        if (currentUser) setPopupType(PopupType.PROFILE);
        else setPopupType(PopupType.CHOOSE_LOGIN);
    }, [currentUser]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (popupType === PopupType.LOGIN) handleLogin();
        else if (popupType === PopupType.REGISTER) handleCreation();
    }

    const inputs = () => (
        <form onSubmit={handleSubmit}>
            <div>
                <label htmlFor="username">Användarnamn</label>
                <input
                    type="text"
                    id="username"
                    name="username"
                    placeholder="Användarnamn"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                />
            </div>
            <div>
                <label htmlFor="password">Lösenord</label>
                <input
                    type="password"
                    id="password"
                    name="password"
                    placeholder="Lösenord"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                />
            </div>
            {errorText && <p className="error-message">{errorText}</p>}
        </form>
    );

    const handleClose = () => {
        setUsername(currentUser ? currentUser.username : '');
        setPassword('');
        setErrorText(null);
        setConnectionError(null);
        setShowAuthPopup(false);
        if (currentUser) setPopupType(PopupType.PROFILE);
        else setPopupType(PopupType.CHOOSE_LOGIN);
    };

    useEffect(() => {
        if (errorText) {
            const timer = setTimeout(() => {
                setErrorText(null);
            }, errortextDisplayTime);

            return () => clearTimeout(timer);
        }
    }, [errorText]);


    const handleLogin = async () => {
        const successfullLogin: boolean = await login(username, password);
        if (!successfullLogin) setErrorText("Felaktigt användarnamn eller lösenord");
        else handleClose();
    }

    if (!currentUser && popupType === PopupType.CHOOSE_LOGIN) {
        return (
            <PopupWindow isOpen={showAuthPopup} onClose={handleClose} title="Logga in">
                <div className="auth-popup auth-methods">
                    <p className="auth-methods-intro">Välj hur du vill logga in.</p>
                    <button type="button" className="auth-method" onClick={loginWithGamma}>
                        <span className="auth-method-icon"><img src={itLogo} alt="" /></span>
                        <span><strong>Logga in med Gamma</strong><small>Använd ditt Gamma-konto</small></span>
                    </button>
                    <button type="button" className="auth-method" onClick={() => setPopupType(PopupType.LOGIN)}>
                        <span className="auth-method-icon"><img src={vevitLogo} alt="" /></span>
                        <span><strong>Logga in med vevIT</strong><small>Använd ditt vevIT-konto</small></span>
                    </button>
                </div>
            </PopupWindow>
        );
    }

    if (!currentUser && popupType === PopupType.LOGIN) {
        return (
            <ActionPopupWindow
                isOpen={showAuthPopup}
                onClose={handleClose}
                onAccept={handleLogin}
                title="Logga in"
                acceptButtonText="Logga in"
                className="auth-popup"
            >
                {inputs()}
                <p>Har du inget konto? <button type="button" className="auth-link" onClick={() => setPopupType(PopupType.REGISTER)}>Registrera</button></p>
                <button type="button" className="auth-link" onClick={() => { setErrorText(null); setPassword(''); setPopupType(PopupType.CHOOSE_LOGIN); }}>Tillbaka</button>
            </ActionPopupWindow>
        );
    }

    const handleLogout = () => {
        logout();
        handleClose();
    }

    const handleConnectGamma = async () => {
        setConnecting(true);
        setConnectionError(null);
        try {
            await startGammaConnection();
        } catch (error) {
            console.error("Could not start Gamma account connection");
            const frontendUrl = axios.isAxiosError(error) && error.response?.status === 409
                ? error.response.data?.frontendUrl : undefined;
            setConnectionError(typeof frontendUrl === "string"
                ? `Öppna ${frontendUrl} och logga in där innan du kopplar Gamma.`
                : "Det gick inte att starta kopplingen till Gamma. Försök igen.");
        } finally {
            setConnecting(false);
        }
    };
    
    
    if ( currentUser && popupType === PopupType.PROFILE) {
        return (
            <ActionPopupWindow 
                isOpen={showAuthPopup}
                onClose={handleClose}
                onAccept={handleLogout}
                title={currentUser.username}
                acceptButtonText="Logga ut"
                className="auth-popup"
            >
                <button onClick={() => setPopupType(PopupType.UPDATE)}>
                    Uppdatera uppgifter
                    <img src={userAttributesIcon} alt="User Attributes" />
                </button>
                <button onClick={() => setPopupType(PopupType.ACHIEVEMENTS)}>
                    Mina prestationer
                    <span aria-hidden="true">★</span>
                </button>
                {!currentUser.gammaConnected && <button type="button" onClick={handleConnectGamma} disabled={connecting}>
                    Koppla Gamma-konto
                    <img src={itLogo} alt="" />
                </button>}
                {connectionError && <p className="error-message" role="alert">{connectionError}</p>}
                
                { currentUser.isAdmin &&
                    <Link to="/user-management">
                        <button onClick={handleClose}>
                            Hantera Användare
                            <img src={usersIcon} alt="Users" />

                        </button>
                    </Link>
                }
            </ActionPopupWindow>
        );
    }

    const handleCreation = async () => {
        if (username.length <1 ) setErrorText("Användarnamn måste vara minst 1 tecken långt");
        else if (password.length < 4) setErrorText("Lösenord måste vara minst 4 tecken långt");
        else {
            const successfullCreation: boolean = await createUser(username, password);
            if (!successfullCreation) setErrorText("Det gick inte att skapa användaren, försök igen senare");
            else handleClose();
        }
    }

    if (popupType === PopupType.REGISTER) return (
        <ActionPopupWindow
            isOpen={showAuthPopup}
            onClose={handleClose}
            onAccept={handleCreation}
            title="Registrera"
            acceptButtonText="Registrera"
            className="auth-popup"
            acceptButtonDisabled={username === '' || password === ''}
        >
            {inputs()}
            <p>Har du redan ett konto? <button type="button" className="auth-link" onClick={() => setPopupType(PopupType.LOGIN)}>Logga in</button></p>
            <button type="button" className="auth-link" onClick={() => { setErrorText(null); setPassword(''); setPopupType(PopupType.CHOOSE_LOGIN); }}>Tillbaka</button>
        </ActionPopupWindow>
    );

    if (popupType === PopupType.UPDATE) {
        return (
            <UpdateUserPopup 
                onClose={handleClose}
                user={currentUser}
            />
        );
    }

    if (currentUser && popupType === PopupType.ACHIEVEMENTS && showAuthPopup) {
        return <AchievementPopup userId={currentUser.id} onClose={handleClose} onBack={() => setPopupType(PopupType.PROFILE)} />;
    }


}

export default AuthPopup;

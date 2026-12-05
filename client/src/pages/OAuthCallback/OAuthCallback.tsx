import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuthContext } from "../../contexts/authContext";
import PopupWindow from "../../components/popupWindow/PopupWindow";
import "../../components/actionPopupWindow/ActionPopupWindow.css";
import axios from "axios";

const OAuthCallback: React.FC = () => {
    const navigate = useNavigate();
    const { search } = useLocation();
    const params = new URLSearchParams(search);
    const callbackError = params.get("error");
    const connecting = params.get("link") === "confirm";
    const { completeGammaLogin, linkGammaAccount, confirmGammaConnection } = useAuthContext();
    const login = useRef(completeGammaLogin);
    const confirmConnection = useRef(confirmGammaConnection);
    const [error, setError] = useState(false);
    const [username, setUsername] = useState<string | null>(null);
    const [password, setPassword] = useState("");
    const [linkError, setLinkError] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [connectionResult, setConnectionResult] = useState<string | null>(null);

    useEffect(() => {
        if (callbackError) return;
        let active = true;
        if (connecting) {
            confirmConnection.current().then(result => {
                if (active) setConnectionResult(result.profileRefreshed
                    ? "Gamma-kontot är nu kopplat till ditt vevIT-konto."
                    : "Gamma-kontot är kopplat, men profilen kunde inte uppdateras. Ladda om sidan.");
            }).catch(error => {
                console.error("Gamma account connection failed");
                if (!active) return;
                if (axios.isAxiosError(error) && error.response?.status === 409) {
                    setConnectionResult("Gamma-kontot är redan kopplat till ett annat vevIT-konto.");
                } else if (axios.isAxiosError(error) && (error.response?.status === 401 || error.response?.status === 403)) {
                    setConnectionResult("Kopplingen har gått ut eller så är du inte längre inloggad på rätt konto. Logga in och försök igen.");
                } else {
                    setConnectionResult("Det gick inte att koppla Gamma-kontot. Försök igen.");
                }
            });
            return () => { active = false; };
        }
        login.current().then(result => {
            if (!active) return;
            if (result) setUsername(result.username);
            else navigate("/", { replace: true });
        }).catch(error => {
            console.error("Gamma login failed:", error);
            if (active) setError(true);
        });
        return () => { active = false; };
    }, [navigate, callbackError, connecting]);

    const handleLink = async (event: React.FormEvent) => {
        event.preventDefault();
        if (submitting) return;
        setSubmitting(true);
        setLinkError(false);
        try {
            await linkGammaAccount(password);
            navigate("/", { replace: true });
        } catch {
            console.error("Gamma account linking failed");
            setLinkError(true);
        } finally {
            setSubmitting(false);
        }
    };

    if (callbackError === "state") {
        return <p>Inloggningen har gått ut eller kunde inte verifieras. <a href="/">Gå tillbaka och försök igen.</a></p>;
    }
    if (callbackError) {
        return <p>Gamma-inloggningen avbröts. <a href="/">Gå tillbaka och försök igen.</a></p>;
    }

    if (connecting) {
        if (!connectionResult) return <p>Kopplar Gamma-konto...</p>;
        return (
            <PopupWindow isOpen title="Koppla Gamma-konto" onClose={() => navigate("/", { replace: true })}>
                <p role="status">{connectionResult}</p>
                <div className="popup-footer">
                    <button className="popup-button popup-button-primary" onClick={() => navigate("/", { replace: true })}>Klart</button>
                </div>
            </PopupWindow>
        );
    }

    if (username !== null) {
        return (
            <PopupWindow isOpen onClose={() => { if (!submitting) navigate("/", { replace: true }); }} title="Koppla Gamma-konto">
                <form className="popup-body" onSubmit={handleLink}>
                    <p>Kontot {username} finns redan. Ange ditt vevIT-lösenord för att koppla Gamma-kontot.</p>
                    <div>
                        <label htmlFor="link-password">vevIT-lösenord</label>
                        <input id="link-password" type="password" autoComplete="current-password" value={password}
                            onChange={event => setPassword(event.target.value)} required />
                    </div>
                    {linkError && <p className="error-message" role="alert">Kopplingen misslyckades. Kontrollera lösenordet och försök igen. Om kontot saknar lösenord kan det inte kopplas på detta sätt. Starta om Gamma-inloggningen om sessionen har gått ut.</p>}
                    <footer className="popup-footer">
                        <button className="popup-button popup-button-secondary" type="button" disabled={submitting}
                            onClick={() => navigate("/", { replace: true })}>Avbryt</button>
                        <button className="popup-button popup-button-primary" type="submit" disabled={submitting || !password}>Koppla konto</button>
                    </footer>
                </form>
            </PopupWindow>
        );
    }

    return <p>{error ? "Inloggningen misslyckades. Försök igen." : "Logging in..."}</p>;
};

export default OAuthCallback;

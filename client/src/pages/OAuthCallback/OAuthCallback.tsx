import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuthContext } from "../../contexts/authContext";
import PopupWindow from "../../components/popupWindow/PopupWindow";
import "../../components/actionPopupWindow/ActionPopupWindow.css";

const OAuthCallback: React.FC = () => {
    const navigate = useNavigate();
    const { search } = useLocation();
    const stateError = new URLSearchParams(search).get("error") === "state";
    const { completeGammaLogin, linkGammaAccount } = useAuthContext();
    const login = useRef(completeGammaLogin);
    const [error, setError] = useState(false);
    const [username, setUsername] = useState<string | null>(null);
    const [password, setPassword] = useState("");
    const [linkError, setLinkError] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (stateError) return;
        let active = true;
        login.current().then(result => {
            if (!active) return;
            if (result) setUsername(result.username);
            else navigate("/", { replace: true });
        }).catch(error => {
            console.error("Gamma login failed:", error);
            if (active) setError(true);
        });
        return () => { active = false; };
    }, [navigate, stateError]);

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

    if (stateError) {
        return <p>Inloggningen har gått ut eller kunde inte verifieras. <a href="/">Gå tillbaka och försök igen.</a></p>;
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

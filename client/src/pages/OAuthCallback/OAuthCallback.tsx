import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthContext } from "../../contexts/authContext";

const OAuthCallback: React.FC = () => {
    const navigate = useNavigate();
    const { completeGammaLogin } = useAuthContext();
    const login = useRef(completeGammaLogin);
    const [error, setError] = useState(false);

    useEffect(() => {
        let active = true;
        login.current().then(() => {
            if (active) navigate("/", { replace: true });
        }).catch(error => {
            console.error("Gamma login failed:", error);
            if (active) setError(true);
        });
        return () => { active = false; };
    }, [navigate]);

    return <p>{error ? "Inloggningen misslyckades. Försök igen." : "Logging in..."}</p>;
};

export default OAuthCallback;

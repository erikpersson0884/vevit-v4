import { useEffect, useState } from "react";
import { achievementApi, type Achievement, type UserAchievement } from "../../api/achievementApi";
import PopupWindow from "../popupWindow/PopupWindow";
import fallbackIcon from "../../assets/achievement-icons/fallback.svg";
import "./AchievementPopup.css";

const icons = import.meta.glob<string>("../../assets/achievement-icons/*.{svg,png,webp,jpg,jpeg}", {
    eager: true,
    query: "?url",
    import: "default",
});
const iconExtensions = ["svg", "png", "webp", "jpg", "jpeg"];

const iconFor = (key: string) =>
    iconExtensions.map(extension => icons[`../../assets/achievement-icons/${key}.${extension}`]).find(Boolean) ?? fallbackIcon;

interface AchievementPopupProps {
    userId: string;
    onClose: () => void;
    onBack: () => void;
}

const AchievementPopup: React.FC<AchievementPopupProps> = ({ userId, onClose, onBack }) => {
    const [achievements, setAchievements] = useState<Achievement[]>([]);
    const [awards, setAwards] = useState<UserAchievement[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError(false);
        Promise.all([achievementApi.getAll(), achievementApi.getForUser(userId)])
            .then(([definitions, earned]) => {
                if (!active) return;
                setAchievements(definitions);
                setAwards(earned);
            })
            .catch(error => {
                if (!active) return;
                console.error("Failed to load achievements:", error);
                setError(true);
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => { active = false; };
    }, [userId, attempt]);

    const earnedIds = new Set(awards.map(award => award.achievementId));
    const earnedAchievements = achievements.filter(achievement => earnedIds.has(achievement.id));

    return (
        <PopupWindow title="Mina prestationer" isOpen onClose={onClose} className="achievement-popup">
            {loading ? <p role="status">Laddar prestationer...</p> : error ? (
                <div role="alert">
                    <p>Kunde inte ladda prestationer.</p>
                    <button className="achievement-back" onClick={() => setAttempt(value => value + 1)}>Försök igen</button>
                </div>
            ) : (
                <>
                    <p className="achievement-summary">{earnedAchievements.length} av {achievements.length} upplåsta</p>
                    {earnedAchievements.length === 0 ? <p>Inga upplåsta prestationer att visa</p> : (
                        <ul className="achievement-list no-ul-formatting">
                            {earnedAchievements.map(achievement => (
                                <li key={achievement.id} className="achievement-card achievement-earned">
                                    <img className="achievement-icon" src={iconFor(achievement.key)} alt="" onError={event => {
                                        if (event.currentTarget.getAttribute("src") !== fallbackIcon) {
                                            event.currentTarget.src = fallbackIcon;
                                        }
                                    }} />
                                    <div>
                                        <strong>{achievement.name}</strong>
                                        <p>{achievement.description}</p>
                                    </div>
                                    <span className="achievement-status">Upplåst</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </>
            )}
            <button type="button" className="achievement-back" onClick={onBack}>Tillbaka</button>
        </PopupWindow>
    );
};

export default AchievementPopup;

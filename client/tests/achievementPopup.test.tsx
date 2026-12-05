import { fireEvent, render, screen, within } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import AuthPopup from "../src/components/authPopup/AuthPopup";
import { achievementApi } from "../src/api/achievementApi";
import fallbackIcon from "../src/assets/achievement-icons/fallback.svg";

const icons = import.meta.glob<string>("../src/assets/achievement-icons/*.{svg,png,webp,jpg,jpeg}", {
    eager: true,
    query: "?url",
    import: "default",
});
const firstAchievementIcons = Object.entries(icons)
    .filter(([path]) => /\/CHALLANGE_1_OPPONENT\.(svg|png|webp|jpg|jpeg)$/.test(path))
    .map(([, url]) => url);

vi.mock("../src/contexts/authContext", () => {
    const currentUser = { id: "user-1", username: "Alex", isAdmin: false };
    return {
        useAuthContext: () => ({ currentUser, showAuthPopup: true, setShowAuthPopup: vi.fn() }),
    };
});
vi.mock("../src/contexts/usersContext", () => ({
    useUsersContext: () => ({ createUser: vi.fn() }),
}));
vi.mock("../src/api/achievementApi", () => ({
    achievementApi: { getAll: vi.fn(), getForUser: vi.fn() },
}));

afterEach(() => vi.resetAllMocks());

describe("personal achievements", () => {
    it("shows earned achievements with their icon without revealing locked ones", async () => {
        vi.mocked(achievementApi.getAll).mockResolvedValue([
            { id: "one", key: "CHALLANGE_1_OPPONENT", name: "First Vev", description: "Completed a vev" },
            { id: "two", key: "CHALLANGE_10_OPPONENTS", name: "Ten Vevs", description: "Completed ten vevs" },
        ]);
        vi.mocked(achievementApi.getForUser).mockResolvedValue([{ achievementId: "one", achievedAt: "2026-01-01" }]);
        render(<BrowserRouter><AuthPopup /></BrowserRouter>);
        fireEvent.click(await screen.findByRole("button", { name: "Mina prestationer" }));
        const dialog = screen.getByRole("dialog", { name: "Mina prestationer" });
        expect(await within(dialog).findByText("1 av 2 upplåsta")).toBeInTheDocument();
        expect(within(dialog).getByText("Upplåst")).toBeInTheDocument();
        expect(within(dialog).queryByText("Ten Vevs")).not.toBeInTheDocument();
        const icon = dialog.querySelector(".achievement-icon");
        if (!icon) throw new Error("Achievement icon was not rendered");
        expect(firstAchievementIcons.length ? firstAchievementIcons : [fallbackIcon]).toContain(icon.getAttribute("src"));
        icon.src = "/unreadable-icon";
        fireEvent.error(icon);
        expect(icon).toHaveAttribute("src", fallbackIcon);
        expect(achievementApi.getForUser).toHaveBeenCalledWith("user-1");
        fireEvent.click(within(dialog).getByRole("button", { name: "Tillbaka" }));
        expect(screen.getByRole("button", { name: /Uppdatera uppgifter/ })).toBeInTheDocument();
    });

    it("reports loading failures and allows retry", async () => {
        vi.mocked(achievementApi.getAll).mockRejectedValueOnce(new Error("network")).mockResolvedValue([]);
        vi.mocked(achievementApi.getForUser).mockResolvedValue([]);
        const log = vi.spyOn(console, "error").mockImplementation(() => {});
        render(<BrowserRouter><AuthPopup /></BrowserRouter>);
        fireEvent.click(await screen.findByRole("button", { name: "Mina prestationer" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("Kunde inte ladda prestationer");
        fireEvent.click(screen.getByRole("button", { name: "Försök igen" }));
        expect(await screen.findByText("Inga upplåsta prestationer att visa")).toBeInTheDocument();
        log.mockRestore();
    });

    it("uses the fallback when an earned achievement has no matching icon", async () => {
        vi.mocked(achievementApi.getAll).mockResolvedValue([
            { id: "one", key: "MISSING_TEST_ICON", name: "Winner", description: "Won a vev" },
        ]);
        vi.mocked(achievementApi.getForUser).mockResolvedValue([{ achievementId: "one", achievedAt: "2026-01-01" }]);
        render(<BrowserRouter><AuthPopup /></BrowserRouter>);
        fireEvent.click(await screen.findByRole("button", { name: "Mina prestationer" }));
        const dialog = screen.getByRole("dialog", { name: "Mina prestationer" });
        expect(await within(dialog).findByText("1 av 1 upplåsta")).toBeInTheDocument();
        expect(dialog.querySelector(".achievement-icon")).toHaveAttribute("src", fallbackIcon);
    });

    it("shows the count and empty state without revealing locked achievements", async () => {
        vi.mocked(achievementApi.getAll).mockResolvedValue([
            { id: "one", key: "WIN_1_VEV", name: "Winner", description: "Won a vev" },
        ]);
        vi.mocked(achievementApi.getForUser).mockResolvedValue([]);
        render(<BrowserRouter><AuthPopup /></BrowserRouter>);
        fireEvent.click(await screen.findByRole("button", { name: "Mina prestationer" }));
        const dialog = screen.getByRole("dialog", { name: "Mina prestationer" });
        expect(await within(dialog).findByText("0 av 1 upplåsta")).toBeInTheDocument();
        expect(within(dialog).getByText("Inga upplåsta prestationer att visa")).toBeInTheDocument();
        expect(within(dialog).queryByText("Winner")).not.toBeInTheDocument();
    });
});

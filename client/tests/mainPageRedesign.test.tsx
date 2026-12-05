import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import MainPage from "../src/pages/mainPage/MainPage";

const mocks = vi.hoisted(() => ({
    setFilters: vi.fn(),
    toggleSort: vi.fn(),
    setSelectedVev: vi.fn(),
}));

vi.mock("../src/contexts/authContext", () => ({
    useAuthContext: () => ({ currentUser: { id: "one", username: "Alex" } }),
}));
vi.mock("../src/contexts/usersContext", () => ({
    useUsersContext: () => ({
        loadingUsers: false,
        users: [{ id: "one", username: "Alex" }, { id: "two", username: "Kim 🐦" }],
        getUserById: (id: string) => ({ username: id === "one" ? "Alex" : "Kim 🐦" }),
    }),
}));
vi.mock("../src/contexts/vevContext", () => ({
    useVevContext: () => ({
        filters: { timeFilter: "all", userFilter: "all" },
        sortOptions: { key: "time", order: "asc" },
        setFilters: mocks.setFilters,
        toggleSort: mocks.toggleSort,
        setSelectedVev: mocks.setSelectedVev,
        fetchVevs: vi.fn(),
        createVev: vi.fn(),
        filteredVevs: [{
            id: "match", challengerId: "one", challengedId: "two",
            date: new Date("2027-01-15T12:30:00Z"), reason: "", winnerId: null,
        }],
    }),
}));

describe("match list controls", () => {
    it("keeps both filters visible and changes their existing filter state", () => {
        render(<MainPage />);
        expect(screen.queryByText("Visa filter")).not.toBeInTheDocument();
        expect(screen.getAllByRole("button", { name: "Alla vev", pressed: true })).toHaveLength(2);
        fireEvent.click(screen.getByRole("button", { name: "Kommande" }));
        const timeUpdate = mocks.setFilters.mock.calls.at(-1)?.[0];
        expect(timeUpdate({ timeFilter: "all", userFilter: "all" })).toEqual({ timeFilter: "future", userFilter: "all" });
        fireEvent.click(screen.getByRole("button", { name: "Mina vev" }));
        const userUpdate = mocks.setFilters.mock.calls.at(-1)?.[0];
        expect(userUpdate({ timeFilter: "future", userFilter: "all" })).toEqual({ timeFilter: "future", userFilter: "mine" });
    });

    it("offers keyboard-accessible sorting and highlights the user's match", () => {
        render(<MainPage />);
        fireEvent.click(screen.getByRole("button", { name: "Datum, stigande" }));
        expect(mocks.toggleSort).toHaveBeenCalledWith("time");
        const match = screen.getByRole("button", { name: /Alex.*Ditt vev.*Kim/ });
        expect(within(match).getByText("Ditt vev")).toBeInTheDocument();
        fireEvent.click(match);
        expect(mocks.setSelectedVev).toHaveBeenCalledWith(expect.objectContaining({ id: "match" }));
        fireEvent.click(screen.getByRole("button", { name: /Boka vev/ }));
        expect(screen.getByRole("dialog", { name: "Skapa vev" })).toBeInTheDocument();
    });
});

import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import AuthPopup from "../src/components/authPopup/AuthPopup";

const mocks = vi.hoisted(() => ({
    login: vi.fn(),
    loginWithGamma: vi.fn(),
    createUser: vi.fn(),
    setShowAuthPopup: vi.fn(),
    startGammaConnection: vi.fn(),
    currentUser: null as { id: string; username: string; isAdmin: boolean; gammaConnected: boolean } | null,
}));

vi.mock("../src/contexts/authContext", () => ({
    useAuthContext: () => ({
        currentUser: mocks.currentUser, showAuthPopup: true,
        login: mocks.login, loginWithGamma: mocks.loginWithGamma,
        startGammaConnection: mocks.startGammaConnection,
        setShowAuthPopup: mocks.setShowAuthPopup, logout: vi.fn(),
    }),
}));
vi.mock("../src/contexts/usersContext", () => ({
    useUsersContext: () => ({ createUser: mocks.createUser }),
}));

afterEach(() => { vi.resetAllMocks(); mocks.currentUser = null; });

describe("login method selection", () => {
    it("offers Gamma connection from the signed-in profile", async () => {
        mocks.currentUser = { id: "user-1", username: "Alva", isAdmin: false, gammaConnected: false };
        mocks.startGammaConnection.mockResolvedValue(undefined);
        render(<MemoryRouter><AuthPopup /></MemoryRouter>);
        fireEvent.click(await screen.findByRole("button", { name: /Koppla Gamma-konto/ }));
        await waitFor(() => expect(mocks.startGammaConnection).toHaveBeenCalledOnce());
    });

    it("hides Gamma connection for an already linked account", async () => {
        mocks.currentUser = { id: "user-1", username: "Alva", isAdmin: false, gammaConnected: true };
        render(<MemoryRouter><AuthPopup /></MemoryRouter>);
        expect(await screen.findByRole("dialog", { name: "Alva" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: /Koppla Gamma-konto/ })).not.toBeInTheDocument();
    });

    it("offers Gamma before showing any credentials and starts Gamma login", () => {
        render(<MemoryRouter><AuthPopup /></MemoryRouter>);
        expect(screen.queryByLabelText("Lösenord")).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: /Logga in med Gamma/ }));
        expect(mocks.loginWithGamma).toHaveBeenCalledOnce();
        expect(mocks.login).not.toHaveBeenCalled();
    });

    it("allows vevIT login and returning to the method selection", async () => {
        mocks.login.mockResolvedValue(false);
        render(<MemoryRouter><AuthPopup /></MemoryRouter>);
        fireEvent.click(screen.getByRole("button", { name: /Logga in med vevIT/ }));
        fireEvent.change(screen.getByLabelText("Användarnamn"), { target: { value: "Alva" } });
        fireEvent.change(screen.getByLabelText("Lösenord"), { target: { value: "password" } });
        fireEvent.click(screen.getByRole("button", { name: "Logga in" }));
        await waitFor(() => expect(mocks.login).toHaveBeenCalledWith("Alva", "password"));
        expect(await screen.findByText("Felaktigt användarnamn eller lösenord")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Tillbaka" }));
        fireEvent.click(screen.getByRole("button", { name: /Logga in med vevIT/ }));
        expect(screen.getByLabelText("Lösenord")).toHaveValue("");
        expect(screen.queryByText("Felaktigt användarnamn eller lösenord")).not.toBeInTheDocument();
    });

    it("closes after a successful vevIT login", async () => {
        mocks.login.mockResolvedValue(true);
        render(<MemoryRouter><AuthPopup /></MemoryRouter>);
        fireEvent.click(screen.getByRole("button", { name: /Logga in med vevIT/ }));
        fireEvent.change(screen.getByLabelText("Användarnamn"), { target: { value: "Alva" } });
        fireEvent.change(screen.getByLabelText("Lösenord"), { target: { value: "password" } });
        fireEvent.click(screen.getByRole("button", { name: "Logga in" }));
        await waitFor(() => expect(mocks.setShowAuthPopup).toHaveBeenCalledWith(false));
    });

    it("keeps registration accessible and can return to the method selection", async () => {
        mocks.createUser.mockResolvedValue(true);
        render(<MemoryRouter><AuthPopup /></MemoryRouter>);
        fireEvent.click(screen.getByRole("button", { name: /Logga in med vevIT/ }));
        fireEvent.click(screen.getByRole("button", { name: "Registrera" }));
        fireEvent.click(screen.getByRole("button", { name: "Tillbaka" }));
        expect(screen.getByRole("button", { name: /Logga in med Gamma/ })).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: /Logga in med vevIT/ }));
        fireEvent.click(screen.getByRole("button", { name: "Registrera" }));
        fireEvent.change(screen.getByLabelText("Användarnamn"), { target: { value: "Alva" } });
        fireEvent.change(screen.getByLabelText("Lösenord"), { target: { value: "password" } });
        fireEvent.click(screen.getByRole("button", { name: "Registrera" }));
        await waitFor(() => expect(mocks.createUser).toHaveBeenCalledWith("Alva", "password"));
        expect(mocks.setShowAuthPopup).toHaveBeenCalledWith(false);
    });
});

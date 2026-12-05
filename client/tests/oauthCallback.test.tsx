import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import OAuthCallback from "../src/pages/OAuthCallback/OAuthCallback";

const mocks = vi.hoisted(() => ({
    completeGammaLogin: vi.fn(),
    linkGammaAccount: vi.fn(),
    confirmGammaConnection: vi.fn(),
    navigate: vi.fn(),
    search: "",
}));
vi.mock("../src/contexts/authContext", () => ({
    useAuthContext: () => mocks,
}));
vi.mock("react-router-dom", () => ({
    useNavigate: () => mocks.navigate,
    useLocation: () => ({ search: mocks.search }),
}));

beforeEach(() => {
    vi.resetAllMocks();
    mocks.search = "";
});

describe("Gamma callback", () => {
    it("prompts for the existing password and links on confirmation", async () => {
        mocks.completeGammaLogin.mockResolvedValue({ linkRequired: true, username: "existing" });
        mocks.linkGammaAccount.mockResolvedValue(undefined);
        render(<OAuthCallback />);
        expect(await screen.findByRole("dialog", { name: "Koppla Gamma-konto" })).toHaveTextContent("Kontot existing finns redan");
        expect(screen.getByRole("button", { name: "Koppla konto" })).toBeDisabled();
        fireEvent.change(screen.getByLabelText("vevIT-lösenord"), { target: { value: "password" } });
        fireEvent.click(screen.getByRole("button", { name: "Koppla konto" }));
        await waitFor(() => expect(mocks.linkGammaAccount).toHaveBeenCalledWith("password"));
        await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith("/", { replace: true }));
    });

    it("allows cancelling without linking", async () => {
        mocks.completeGammaLogin.mockResolvedValue({ linkRequired: true, username: "existing" });
        render(<OAuthCallback />);
        fireEvent.click(await screen.findByRole("button", { name: "Avbryt" }));
        expect(mocks.linkGammaAccount).not.toHaveBeenCalled();
        expect(mocks.navigate).toHaveBeenCalledWith("/", { replace: true });
    });

    it("submits from the password form", async () => {
        mocks.completeGammaLogin.mockResolvedValue({ linkRequired: true, username: "existing" });
        mocks.linkGammaAccount.mockResolvedValue(undefined);
        render(<OAuthCallback />);
        const password = await screen.findByLabelText("vevIT-lösenord");
        fireEvent.change(password, { target: { value: "password" } });
        fireEvent.submit(password.closest("form")!);
        await waitFor(() => expect(mocks.linkGammaAccount).toHaveBeenCalledWith("password"));
    });

    it("shows a failure without navigating when verification fails", async () => {
        mocks.completeGammaLogin.mockResolvedValue({ linkRequired: true, username: "existing" });
        mocks.linkGammaAccount.mockRejectedValue(new Error("invalid credentials"));
        render(<OAuthCallback />);
        fireEvent.change(await screen.findByLabelText("vevIT-lösenord"), { target: { value: "wrong" } });
        fireEvent.click(screen.getByRole("button", { name: "Koppla konto" }));
        expect(await screen.findByRole("alert")).toHaveTextContent("Kopplingen misslyckades");
        expect(mocks.navigate).not.toHaveBeenCalled();
    });

    it("navigates immediately when no linking is needed", async () => {
        mocks.completeGammaLogin.mockResolvedValue(null);
        render(<OAuthCallback />);
        await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith("/", { replace: true }));
    });

    it("explains an invalid state without attempting to exchange a token", () => {
        mocks.search = "?error=state";
        render(<OAuthCallback />);
        expect(screen.getByText(/Inloggningen har gått ut eller kunde inte verifieras/)).toBeInTheDocument();
        expect(screen.getByRole("link", { name: /försök igen/i })).toHaveAttribute("href", "/");
        expect(mocks.completeGammaLogin).not.toHaveBeenCalled();
    });

    it("confirms a signed-in connection and displays success", async () => {
        mocks.search = "?link=confirm";
        mocks.confirmGammaConnection.mockResolvedValue({ profileRefreshed: true });
        render(<OAuthCallback />);
        expect(await screen.findByRole("status")).toHaveTextContent("Gamma-kontot är nu kopplat");
        expect(mocks.completeGammaLogin).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole("button", { name: "Klart" }));
        expect(mocks.navigate).toHaveBeenCalledWith("/", { replace: true });
    });

    it("reports when linking succeeded but the profile could not be refreshed", async () => {
        mocks.search = "?link=confirm";
        mocks.confirmGammaConnection.mockResolvedValue({ profileRefreshed: false });
        render(<OAuthCallback />);
        expect(await screen.findByRole("status")).toHaveTextContent("Gamma-kontot är kopplat, men profilen kunde inte uppdateras");
    });

    it("explains when the Gamma account belongs to another user", async () => {
        mocks.search = "?link=confirm";
        mocks.confirmGammaConnection.mockRejectedValue({
            isAxiosError: true, response: { status: 409 },
        });
        render(<OAuthCallback />);
        expect(await screen.findByRole("status")).toHaveTextContent("redan kopplat till ett annat vevIT-konto");
        expect(mocks.completeGammaLogin).not.toHaveBeenCalled();
    });
});

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api, { setAuthToken } from "../src/api/axiosInstance";
import { AuthProvider, useAuthContext } from "../src/contexts/authContext";
import OAuthCallback from "../src/pages/OAuthCallback/OAuthCallback";
import userApi from "../src/api/userApi";
import authApi from "../src/api/authApi";

vi.mock("../src/api/userApi", () => ({
    default: { getCurrentUser: vi.fn() },
}));
vi.mock("../src/api/authApi", () => ({
    default: { exchangeGammaToken: vi.fn(), confirmGammaConnection: vi.fn() },
}));

const user = {
    id: "user-1",
    username: "test-user",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    gammaConnected: false,
};
const token = `${btoa("{}")}.${btoa(JSON.stringify({ exp: 4102444800 }))}.signature`;

const AuthStatus = () => {
    const { currentUser, logout, confirmGammaConnection } = useAuthContext();
    return (
        <>
            <p>{currentUser?.username ?? "guest"}</p>
            <button onClick={logout}>Logout</button>
            <p>{currentUser?.gammaConnected ? "Gamma linked" : "Gamma not linked"}</p>
            <button onClick={() => void confirmGammaConnection()}>Confirm Gamma</button>
        </>
    );
};

beforeEach(() => {
    localStorage.clear();
    delete api.defaults.headers.common.Authorization;
    vi.mocked(userApi.getCurrentUser).mockResolvedValue({ ...user });
    vi.mocked(authApi.exchangeGammaToken).mockResolvedValue({ token });
});

afterEach(() => {
    localStorage.clear();
    delete api.defaults.headers.common.Authorization;
    window.history.replaceState({}, "", "/");
    vi.clearAllMocks();
});

describe("authentication state", () => {
    it("loads the current user after receiving a Gamma callback token", async () => {
        window.history.replaceState({}, "", "/oauth/callback");
        render(
            <AuthProvider>
                <BrowserRouter>
                    <Routes>
                        <Route path="/oauth/callback" element={<OAuthCallback />} />
                        <Route path="/" element={<AuthStatus />} />
                    </Routes>
                </BrowserRouter>
            </AuthProvider>,
        );
        expect(await screen.findByText("test-user")).toBeInTheDocument();
    });

    it("removes the authorization header when logging out", async () => {
        setAuthToken(token);
        render(<AuthProvider><AuthStatus /></AuthProvider>);
        await waitFor(() => expect(userApi.getCurrentUser).toHaveBeenCalled());
        fireEvent.click(screen.getByRole("button", { name: "Logout" }));
        expect(localStorage.getItem("authToken")).toBeNull();
        expect(api.defaults.headers.common.Authorization).toBeUndefined();
    });

    it("refreshes connection status after Gamma is connected", async () => {
        setAuthToken(token);
        vi.mocked(authApi.confirmGammaConnection).mockResolvedValue(undefined);
        render(<AuthProvider><AuthStatus /></AuthProvider>);
        await screen.findByText("test-user");
        expect(screen.getByText("Gamma not linked")).toBeInTheDocument();
        vi.mocked(userApi.getCurrentUser).mockResolvedValue({ ...user, gammaConnected: true });
        fireEvent.click(screen.getByRole("button", { name: "Confirm Gamma" }));
        expect(await screen.findByText("Gamma linked")).toBeInTheDocument();
    });

    it("does not overwrite refreshed status with an older in-flight user request", async () => {
        setAuthToken(token);
        let finishInitial!: (value: typeof user) => void;
        vi.mocked(userApi.getCurrentUser)
            .mockImplementationOnce(() => new Promise(resolve => { finishInitial = resolve; }))
            .mockResolvedValueOnce({ ...user, gammaConnected: true });
        vi.mocked(authApi.confirmGammaConnection).mockResolvedValue(undefined);
        render(<AuthProvider><AuthStatus /></AuthProvider>);
        await waitFor(() => expect(userApi.getCurrentUser).toHaveBeenCalledTimes(1));
        fireEvent.click(screen.getByRole("button", { name: "Confirm Gamma" }));
        expect(await screen.findByText("Gamma linked")).toBeInTheDocument();
        await act(async () => { finishInitial({ ...user }); });
        expect(screen.getByText("Gamma linked")).toBeInTheDocument();
    });
});

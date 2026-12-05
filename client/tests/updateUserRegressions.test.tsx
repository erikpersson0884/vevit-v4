import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import UpdateUserPopup from "../src/components/updateUserPopup/UpdateUserPopup";
import { UsersProvider } from "../src/contexts/usersContext";
import userApi from "../src/api/userApi";

const user = {
    id: "user-1",
    username: "test-user",
    role: "user" as const,
    isAdmin: false,
    createdAt: new Date(),
    updatedAt: new Date(),
};

vi.mock("../src/contexts/authContext", () => ({
    useAuthContext: () => ({ currentUser: user, login: vi.fn() }),
}));
vi.mock("../src/api/userApi", () => ({
    default: { fetchUsers: vi.fn(), updateUser: vi.fn() },
}));

afterEach(() => vi.resetAllMocks());

describe("profile updates", () => {
    it("updates only the password without sending an empty username", async () => {
        vi.mocked(userApi.fetchUsers).mockResolvedValue([user]);
        vi.mocked(userApi.updateUser).mockResolvedValue(user);
        render(<UsersProvider><UpdateUserPopup user={user} onClose={vi.fn()} /></UsersProvider>);
        await waitFor(() => expect(userApi.fetchUsers).toHaveBeenCalled());
        fireEvent.change(screen.getByPlaceholderText("Nytt lösenord"), { target: { value: "new-password" } });
        fireEvent.click(screen.getByRole("button", { name: "Uppdatera" }));
        await waitFor(() => expect(userApi.updateUser).toHaveBeenCalledWith(user.id, undefined, "new-password"));
    });

    it("allows a password change when the username is unchanged", async () => {
        vi.mocked(userApi.fetchUsers).mockResolvedValue([user]);
        vi.mocked(userApi.updateUser).mockResolvedValue(user);
        render(<UsersProvider><UpdateUserPopup user={user} onClose={vi.fn()} /></UsersProvider>);
        await waitFor(() => expect(userApi.fetchUsers).toHaveBeenCalled());
        fireEvent.change(screen.getByPlaceholderText("Nytt användarnamn"), { target: { value: user.username } });
        fireEvent.change(screen.getByPlaceholderText("Nytt lösenord"), { target: { value: "new-password" } });
        fireEvent.click(screen.getByRole("button", { name: "Uppdatera" }));
        await waitFor(() => expect(userApi.updateUser).toHaveBeenCalledWith(user.id, undefined, "new-password"));
    });
});

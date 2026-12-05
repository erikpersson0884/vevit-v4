import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import vevApi from "../src/api/vevApi";
import { VevProvider, useVevContext } from "../src/contexts/vevContext";

vi.mock("../src/contexts/authContext", () => {
    const currentUser = { id: "user-1" };
    return { useAuthContext: () => ({ currentUser }) };
});
vi.mock("../src/contexts/usersContext", () => ({
    useUsersContext: () => ({ getUserById: () => ({ username: "User" }) }),
}));
vi.mock("../src/api/vevApi", () => ({
    default: {
        fetchVevs: vi.fn(),
        createVev: vi.fn(),
        updateVev: vi.fn(),
        deleteVev: vi.fn(),
        updateWinner: vi.fn(),
    },
}));

const initial = {
    id: "vev-1",
    challengerId: "user-1",
    challengedId: "user-2",
    date: new Date("2025-01-01T10:00:00Z"),
    reason: "initial",
    winnerId: null,
};
const added = { ...initial, id: "vev-2", reason: "new" };

const BookingList = () => {
    const { vevs, createVev, setFilters } = useVevContext();
    return (
        <>
            <p>{vevs.map(vev => vev.reason).join(",")}</p>
            <button onClick={() => void createVev("user-2", initial.date.toISOString(), "new")}>Create</button>
            <button onClick={() => setFilters({ timeFilter: "future", userFilter: "all" })}>Future</button>
        </>
    );
};

beforeEach(() => {
    vi.mocked(vevApi.fetchVevs).mockResolvedValue({ vevs: [{ ...initial }], total: 1, page: 0, limit: 25 });
    vi.mocked(vevApi.createVev).mockResolvedValue(added);
});

afterEach(() => vi.resetAllMocks());

describe("booking list refresh", () => {
    it("refreshes the list after creating a booking when all existing results were loaded", async () => {
        render(<VevProvider><BookingList /></VevProvider>);
        await screen.findByText("initial");
        vi.mocked(vevApi.fetchVevs).mockResolvedValue({ vevs: [{ ...initial }, { ...added }], total: 2, page: 0, limit: 25 });
        fireEvent.click(screen.getByRole("button", { name: "Create" }));
        expect(await screen.findByText("initial,new")).toBeInTheDocument();
    });

    it("fetches a fresh first page when a filter changes", async () => {
        render(<VevProvider><BookingList /></VevProvider>);
        await screen.findByText("initial");
        vi.mocked(vevApi.fetchVevs).mockClear();
        fireEvent.click(screen.getByRole("button", { name: "Future" }));
        await waitFor(() => expect(vevApi.fetchVevs).toHaveBeenCalledWith(0, undefined, "time", "asc", "future", "all"));
    });
});

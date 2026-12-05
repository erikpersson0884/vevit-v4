import { fireEvent, render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import Header from "../src/layout/header/Header";

const auth = vi.hoisted(() => ({ username: "space" }));
vi.mock("../src/contexts/authContext", () => ({
    useAuthContext: () => ({ currentUser: { username: auth.username }, isLoggedIn: true }),
}));

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    auth.username = "space";
});

describe("space background", () => {
    it("renders for space, redraws on resize, and stops when the user changes", () => {
        const context = {
            clearRect: vi.fn(),
            beginPath: vi.fn(),
            arc: vi.fn(),
            fill: vi.fn(),
            fillStyle: "",
        };
        vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as CanvasRenderingContext2D);
        const requestFrame = vi.fn().mockReturnValue(42);
        const cancelFrame = vi.fn();
        vi.stubGlobal("requestAnimationFrame", requestFrame);
        vi.stubGlobal("cancelAnimationFrame", cancelFrame);

        const { container, rerender } = render(<MemoryRouter><Header /></MemoryRouter>);
        const canvas = container.querySelector("canvas");
        expect(canvas).toHaveClass("space-background");
        expect(canvas).toHaveAttribute("aria-hidden", "true");
        expect(context.arc).toHaveBeenCalledTimes(150);

        vi.stubGlobal("innerWidth", 500);
        vi.stubGlobal("innerHeight", 300);
        fireEvent(window, new Event("resize"));
        expect(canvas).toHaveAttribute("width", "500");
        expect(canvas).toHaveAttribute("height", "300");

        auth.username = "another-user";
        rerender(<MemoryRouter><Header /></MemoryRouter>);
        expect(container.querySelector("canvas")).toBeNull();
        expect(cancelFrame).toHaveBeenCalledWith(42);
    });
});

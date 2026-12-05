import { afterEach, describe, expect, it, vi } from "vitest";
import api from "../src/api/axiosInstance";
import vevApi from "../src/api/vevApi";

afterEach(() => vi.restoreAllMocks());

describe("booking updates", () => {
    it("sends a null winner and an empty reason when clearing them", async () => {
        const patch = vi.spyOn(api, "patch").mockResolvedValue({ status: 200 });
        await vevApi.updateVev("vev-1", { winnerId: null, reason: "" });
        expect(patch).toHaveBeenCalledWith("/vev/vev-1", { winnerId: null, reason: "" });
    });
});

import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("booking HTTP error handling", () => {
    it("returns 400 for an invalid query without crashing or hanging", () => {
        const script = `
            import request from "supertest";
            import app from "./src/app.ts";
            const response = await request(app).get("/api/vev?limit=invalid").timeout(1500);
            if (response.status !== 400) {
                throw new Error("Expected 400, got " + response.status);
            }
        `;
        const run = () => execFileSync(process.execPath, ["--loader", "ts-node/esm", "--input-type=module", "-e", script], {
            cwd: process.cwd(),
            env: {
                ...process.env,
                DATABASE_URL: "postgresql://test:test@localhost:5432/test",
                JWT_SECRET: "test-secret",
                GAMMA_CLIENT_ID: "test-client",
                GAMMA_CLIENT_SECRET: "test-secret",
                GAMMA_REDIRECT_URI: "http://localhost:3001/api/auth/gamma/callback",
            },
            encoding: "utf8",
            timeout: 10000,
            stdio: "pipe",
        });
        expect(run).not.toThrow();
    }, 15000);
});

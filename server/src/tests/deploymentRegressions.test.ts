import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("production configuration", () => {
    it("uses the supplied JWT secret instead of a hard-coded secret", () => {
        const secret = "regression-test-jwt-secret";
        const output = execFileSync("docker", [
            "compose", "-f", "docker-compose.yml", "config", "--format", "json",
        ], {
            cwd: "..",
            env: {
                ...process.env,
                JWT_SECRET: secret,
                DATABASE_URL: "postgresql://myuser:test@db:5432/vevit-v4",
                POSTGRES_PASSWORD: "test",
                FRONTEND_URL: "https://example.test",
            },
            encoding: "utf8",
        });
        const config: { services: { backend: { environment: { JWT_SECRET: string } } } } = JSON.parse(output);
        expect(config.services.backend.environment.JWT_SECRET).toBe(secret);
    });
});

export function assertDevelopmentDatabase(): void {
    if (process.env.NODE_ENV !== "development") {
        throw new Error("Development tools require NODE_ENV=development.");
    }

    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) throw new Error("DATABASE_URL is not set.");
    const url = new URL(databaseUrl);
    if (!["postgres:", "postgresql:"].includes(url.protocol) ||
        !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
        url.searchParams.has("host") || url.searchParams.has("hostaddr")) {
        throw new Error("Development tools only support a local database without host overrides.");
    }
}

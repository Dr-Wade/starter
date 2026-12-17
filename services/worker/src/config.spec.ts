import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { baseSchema, REQUIRED_IN_PRODUCTION, WorkerConfig } from "./config.js";

const listed = JSON.parse(readFileSync(new URL("../../../.github/env-required/worker.json", import.meta.url), "utf8")) as string[];

const BASE = { DATABASE_URL: "postgresql://x@localhost/x", REDIS_URL: "redis://localhost" };

describe("environment", () => {
    it("defaults APP_URL to the dev client outside production", () => {
        expect(new WorkerConfig(BASE).env.APP_URL).toBe("http://localhost:4311");
    });

    it("refuses to boot in production without APP_URL", () => {
        expect(() => new WorkerConfig({ ...BASE, NODE_ENV: "production" }).env).toThrow(/required in production\s*→ at APP_URL/);
        expect(new WorkerConfig({ ...BASE, NODE_ENV: "production", APP_URL: "https://app.example.test" }).env.APP_URL).toBe("https://app.example.test");
    });

    it("lists in .github/env-required/worker.json exactly the variables a deploy cannot boot without", () => {
        const withoutDefault = Object.entries(baseSchema.shape).filter(([, field]) => !field.safeParse(undefined).success).map(([name]) => name);
        expect([...listed].sort()).toEqual([...new Set([...withoutDefault, ...REQUIRED_IN_PRODUCTION])].sort());
    });
});

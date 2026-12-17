import { Global, Injectable, Module } from "@nestjs/common";
import { z } from "zod";

// An empty variable means "unset": compose files and orchestrators pass
// `${VAR:-}` through as "", and Zod applies `.default()` only to undefined.
const unsetIfEmpty = <T extends z.ZodType>(schema: T) => z.preprocess(v => (v === "" ? undefined : v), schema);
const optional = unsetIfEmpty(z.string().optional());

/**
 * Settings that differ between environments: a deploy must set them, so in
 * production they have no default and a missing one stops the boot. Elsewhere
 * (development, tests) the defaults in DEV_DEFAULTS apply.
 */
export const REQUIRED_IN_PRODUCTION = ["APP_URL", "BETTER_AUTH_SECRET"] as const;
const DEV_DEFAULTS = { APP_URL: "http://localhost:4311" };

/**
 * The deploy checks Infisical for every variable without a default here, plus
 * REQUIRED_IN_PRODUCTION, before it touches Dokploy:
 * `.github/env-required/api.json`, which app-config.spec.ts keeps equal to this.
 */
export const baseSchema = z.object({
    NODE_ENV: unsetIfEmpty(z.enum(["development", "test", "production"]).default("development")),
    APP_VERSION: unsetIfEmpty(z.string().default("dev")),
    API_PORT: unsetIfEmpty(z.coerce.number().int().positive().default(4310)),
    DATABASE_URL: z.url(),
    REDIS_URL: z.url(),
    // Where users reach the app. The client is served there and /api is routed
    // beside it, so this is better-auth's base URL and its only trusted origin.
    APP_URL: unsetIfEmpty(z.url().optional()),
    BETTER_AUTH_SECRET: optional,
    SENTRY_DSN: optional,
    SENTRY_CLIENT_DSN: optional
});

const EnvSchema = baseSchema.superRefine((env, ctx) => {
    if (env.NODE_ENV !== "production") return;
    for (const name of REQUIRED_IN_PRODUCTION) {
        if (env[name] === undefined) ctx.addIssue({ code: "custom", path: [name], message: "required in production" });
    }
    // Without a secret better-auth signs sessions with a well-known development
    // key, so anyone could forge one. Refuse to start instead.
    if (env.BETTER_AUTH_SECRET && env.BETTER_AUTH_SECRET.length < 32) {
        ctx.addIssue({ code: "custom", path: ["BETTER_AUTH_SECRET"], message: "at least 32 characters in production" });
    }
}).transform(env => ({ ...env, APP_URL: env.APP_URL ?? DEV_DEFAULTS.APP_URL }));

export type Env = z.infer<typeof EnvSchema>;

export function parseEnv (source: NodeJS.ProcessEnv): Env {
    const result = EnvSchema.safeParse(source);
    if (!result.success) {
        throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
    }
    return result.data;
}

/**
 * The environment, validated on first use rather than at import or module
 * registration: a test can build any module with `new AppConfig({ ... })`
 * and no environment at all.
 */
@Injectable()
export class AppConfig {
    private parsed?: Env;

    constructor (private readonly source: NodeJS.ProcessEnv = process.env) {}

    get env (): Env {
        this.parsed ??= parseEnv(this.source);
        return this.parsed;
    }
}

@Global()
@Module({
    providers: [{ provide: AppConfig, useFactory: () => new AppConfig() }],
    exports: [AppConfig]
})
export class ConfigModule {}

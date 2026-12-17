import { Global, Injectable, Module } from "@nestjs/common";
import { z } from "zod";

// Same conventions as the API's AppConfig: "" means unset, validated on first use.
const unsetIfEmpty = <T extends z.ZodType>(schema: T) => z.preprocess(v => (v === "" ? undefined : v), schema);
const optional = unsetIfEmpty(z.string().optional());

/** As the API's: a deploy must set these; elsewhere APP_URL defaults to the dev client. */
export const REQUIRED_IN_PRODUCTION = ["APP_URL"] as const;

/** `.github/env-required/worker.json` lists what has no default here, plus REQUIRED_IN_PRODUCTION (config.spec.ts). */
export const baseSchema = z.object({
    NODE_ENV: unsetIfEmpty(z.enum(["development", "test", "production"]).default("development")),
    DATABASE_URL: z.url(),
    REDIS_URL: z.url(),
    APP_URL: unsetIfEmpty(z.url().optional()),
    SMTP_HOST: optional,
    SMTP_PORT: unsetIfEmpty(z.coerce.number().int().positive().default(587)),
    SMTP_USER: optional,
    SMTP_PASS: optional,
    SMTP_FROM: unsetIfEmpty(z.string().default("noreply@example.invalid"))
});

const EnvSchema = baseSchema.superRefine((env, ctx) => {
    if (env.NODE_ENV !== "production") return;
    for (const name of REQUIRED_IN_PRODUCTION) {
        if (env[name] === undefined) ctx.addIssue({ code: "custom", path: [name], message: "required in production" });
    }
}).transform(env => ({ ...env, APP_URL: env.APP_URL ?? "http://localhost:4311" }));

export type Env = z.infer<typeof EnvSchema>;

@Injectable()
export class WorkerConfig {
    private parsed?: Env;

    constructor (private readonly source: NodeJS.ProcessEnv = process.env) {}

    get env (): Env {
        if (!this.parsed) {
            const result = EnvSchema.safeParse(this.source);
            if (!result.success) {
                throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
            }
            this.parsed = result.data;
        }
        return this.parsed;
    }
}

@Global()
@Module({
    providers: [{ provide: WorkerConfig, useFactory: () => new WorkerConfig() }],
    exports: [WorkerConfig]
})
export class ConfigModule {}

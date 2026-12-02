// A private Postgres and Redis for one run: a Docker Compose project of its own on
// free ports, migrated, so worktrees (and Atlas's verify) running at once never share
// a database or collide on a port. With SERVICES_DATABASE_URL (and SERVICES_REDIS_URL)
// set, those running services are used instead and nothing is started.
//
// Used by e2e/gates/run.mjs and scripts/with-services.mjs.
import { spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Free loopback ports, one per name, released before they are handed out. */
export async function freePorts (names) {
    const one = () => new Promise((resolve, reject) => {
        const server = createServer();
        server.once("error", reject);
        server.listen(0, "127.0.0.1", () => {
            const { port } = server.address();
            server.close(() => resolve(port));
        });
    });
    const ports = {};
    for (const name of names) {
        let port;
        do port = await one(); while (Object.values(ports).includes(port));
        ports[name] = port;
    }
    return ports;
}

/**
 * Start (or adopt) the services and apply the migrations. Resolves to the env the app
 * and the tests need, and a `stop` that removes the Compose project with its volumes.
 * Rejects with a message when Docker or the migrations fail.
 */
export async function startServices (log = message => console.error(message)) {
    const own = !process.env.SERVICES_DATABASE_URL;
    const ports = await freePorts(["POSTGRES", "REDIS"]);
    const project = `services-${ports.POSTGRES}`;
    const env = {
        ...process.env,
        POSTGRES_PORT: String(ports.POSTGRES),
        REDIS_PORT: String(ports.REDIS),
        DATABASE_URL: process.env.SERVICES_DATABASE_URL ?? `postgresql://starter:starter@localhost:${ports.POSTGRES}/starter`,
        REDIS_URL: process.env.SERVICES_REDIS_URL ?? `redis://localhost:${ports.REDIS}`
    };
    const run = (label, command, args) => {
        log(label);
        return spawnSync(command, args, { cwd: ROOT, env, stdio: ["ignore", "inherit", "inherit"] }).status === 0;
    };
    const stop = () => {
        if (own) spawnSync("docker", ["compose", "-p", project, "down", "-v"], { cwd: ROOT, env, stdio: "ignore" });
    };
    if (own && !run("postgres and redis", "docker", ["compose", "-p", project, "up", "-d", "--wait", "postgres", "redis"])) {
        stop();
        throw new Error("could not start Postgres and Redis (is Docker running?)");
    }
    if (!run("migrations", "pnpm", ["db:deploy"])) {
        stop();
        throw new Error("could not apply the migrations");
    }
    return { env, stop };
}

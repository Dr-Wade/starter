#!/usr/bin/env node
// Atlas's preview (atlas.json#preview): its single `start`, which runs the whole app as
// children of this one process, on the ports the preview CLI picked:
//
//   Postgres and Redis   scripts/datastores.mjs on PREVIEW_PORT_DB / PREVIEW_PORT_REDIS
//   the API              the build `prepare` made, on PREVIEW_PORT_API, once migrated
//   the client           Vite's dev server on PREVIEW_PORT, proxying /api to the API
//
// The CLI runs this in a process group of its own and stops it with SIGTERM to the group,
// SIGKILL 2 s later. The children stay in that group (never `detached`), and this process
// forwards the signal to them too. When one of them exits, the others are stopped and this
// exits non-zero, so the CLI sees the preview down instead of a dev server proxying to
// nothing. The API is its build, not a watch mode: a watcher keeps running when the API
// crashes. Vite starts only once the API's readiness answers 200, because the CLI counts
// any answer on PREVIEW_PORT as healthy, Vite's 502 for a missing API included.
//
// Every preview has its own empty database, gone when it stops: sign up on the page.
// Try it locally (Docker running, `pnpm build` first):
//   PREVIEW_PORT=4400 PREVIEW_PORT_API=4401 PREVIEW_PORT_DB=4402 PREVIEW_PORT_REDIS=4403 node scripts/preview.mjs
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const MIGRATE_MS = 90_000;
const API_READY_MS = 120_000;
const log = message => console.error(`[preview] ${message}`);
const sleep = ms => new Promise(done => setTimeout(done, ms));

/** A port from the preview CLI's env; never a default. */
function port (name) {
    const value = process.env[name] ?? "";
    if (!/^\d+$/.test(value)) {
        throw new Error(`${name} is not a port (${value || "unset"}): run this as atlas.json#preview's start`);
    }
    return value;
}

const children = new Set();
let stopping = false;

async function shutdown (code) {
    if (stopping) return;
    stopping = true;
    for (const child of children) child.kill("SIGTERM");
    // Inside the CLI's 2 s before its SIGKILL to the group.
    for (let waited = 0; children.size > 0 && waited < 1500; waited += 100) await sleep(100);
    for (const child of children) child.kill("SIGKILL");
    process.exit(code);
}
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
    process.on(signal, () => {
        log(`${signal}: stopping`);
        void shutdown(0);
    });
}

/** A long-running child in our process group: its exit, however it happens, stops the preview. */
function start (label, command, args, options) {
    const child = spawn(command, args, { cwd: ROOT, stdio: "inherit", ...options });
    children.add(child);
    child.once("error", err => log(`${label}: ${err.message}`));
    child.once("exit", (code, signal) => {
        children.delete(child);
        if (stopping) return;
        log(`${label} exited (${signal ?? code}); stopping the preview`);
        void shutdown(code || 1);
    });
}

/** A command that runs to its end, also in our group; resolves to its exit code and output. */
function run (command, args, options) {
    const child = spawn(command, args, { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"], ...options });
    children.add(child);
    let output = "";
    for (const stream of [child.stdout, child.stderr]) stream.on("data", chunk => { output += chunk; });
    return new Promise(done => {
        child.once("error", err => { output += err.message; });
        child.once("close", code => {
            children.delete(child);
            done({ code, output });
        });
    });
}

/** Resolve once `url` answers 200; throw after `ms`. */
async function waitFor200 (url, ms) {
    for (const until = Date.now() + ms; Date.now() < until; await sleep(500)) {
        if (stopping) return;
        try {
            if ((await fetch(url, { signal: AbortSignal.timeout(2000) })).status === 200) return;
        } catch {
            // Not listening yet.
        }
    }
    throw new Error(`${url} did not answer 200 within ${ms / 1000} s`);
}

async function main () {
    const ports = { web: port("PREVIEW_PORT"), api: port("PREVIEW_PORT_API"), db: port("PREVIEW_PORT_DB"), redis: port("PREVIEW_PORT_REDIS") };
    const env = {
        ...process.env,
        NODE_ENV: "development",
        API_PORT: ports.api,
        DATABASE_URL: `postgresql://app:app@127.0.0.1:${ports.db}/app`,
        REDIS_URL: `redis://127.0.0.1:${ports.redis}`,
        // The tailnet URL the CLI serves this preview at: better-auth's only trusted origin.
        APP_URL: process.env.PREVIEW_URL ?? `http://127.0.0.1:${ports.web}`,
        // New on every start, like the database, so no session outlives it.
        BETTER_AUTH_SECRET: randomBytes(32).toString("base64")
    };

    start("datastores", process.execPath, ["scripts/datastores.mjs", "--db", ports.db, "--redis", ports.redis], { env });

    // Postgres restarts once after initdb, and Docker's port answers before it does: retry,
    // and show only the last attempt's output.
    for (const until = Date.now() + MIGRATE_MS; ;) {
        const { code, output } = await run("pnpm", ["db:deploy"], { env });
        if (stopping) return;
        if (code === 0) break;
        if (Date.now() > until) throw new Error(`the migrations did not apply:\n${output}`);
        await sleep(1000);
    }
    log("migrations applied");

    start("api", process.execPath, ["services/api/dist/main.js"], { env });
    await waitFor200(`http://127.0.0.1:${ports.api}/api/health/ready`, API_READY_MS);
    if (stopping) return;
    log(`API ready on 127.0.0.1:${ports.api}`);

    // Vite's own bin, run by node rather than through pnpm, so the signals reach it.
    const client = join(ROOT, "services/client");
    const vite = join(dirname(createRequire(join(client, "package.json")).resolve("vite/package.json")), "bin/vite.js");
    start("client", process.execPath, [vite, "--host", "127.0.0.1", "--port", ports.web, "--strictPort"], { cwd: client, env });
}

try {
    await main();
} catch (err) {
    log(err instanceof Error ? err.message : String(err));
    await shutdown(1);
}

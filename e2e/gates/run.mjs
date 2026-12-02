#!/usr/bin/env node
// The UI gates (handbook ci.md § UI gates): axe (WCAG 2.1 A/AA) and visual baselines
// (Playwright `toHaveScreenshot`) against the running app.
//
//   pnpm test:gates                      # both gates
//   pnpm test:gates -- --grep visual     # extra arguments go to Playwright
//   pnpm test:gates:update               # rewrite the visual baselines
//
// Atlas runs this in `verify` (atlas.json), before every review round: not in CI. It
// brings up a private copy of the app on free ports, so worktrees running it at once
// never collide: Postgres and Redis (scripts/services.mjs), the build, the API and
// `vite preview` of the client. Then Playwright, then it stops everything.
//
// Exit codes, for verify's `retryOn`: 0 passed, 1 a gate failed (the change's fault),
// 3 the environment did not come up (not the change's fault: never retried).
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { freePorts, ROOT, startServices } from "../../scripts/services.mjs";

const INFRA = 3;
const log = message => console.error(`gates: ${message}`);

let services;
try {
    services = await startServices(log);
} catch (err) {
    log(err.message);
    process.exit(INFRA);
}
const ports = await freePorts(["API", "PREVIEW"]);
const appUrl = `http://localhost:${ports.PREVIEW}`;
const env = {
    ...services.env,
    NODE_ENV: "test",
    API_PORT: String(ports.API),
    PREVIEW_PORT: String(ports.PREVIEW),
    APP_URL: appUrl,
    BETTER_AUTH_SECRET: randomBytes(32).toString("base64"),
    GATES_ORIGIN: appUrl
};

const children = [];
let stopping = false;
const running = () => children.filter(c => c.exitCode === null && c.signalCode === null);
/** TERM every process group we started, KILL what is left after 8 s, then the services. */
const stop = async () => {
    if (stopping) return;
    stopping = true;
    for (const child of children) {
        try { process.kill(-child.pid, "SIGTERM"); } catch { /* already gone */ }
    }
    const deadline = Date.now() + 8000;
    while (running().length && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 200));
    for (const child of children) {
        try { process.kill(-child.pid, "SIGKILL"); } catch { /* already gone */ }
    }
    services.stop();
};
const exit = async code => { await stop(); process.exit(code); };
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => void exit(130));

/** A long-running process in its own group, its output on our stderr. */
const start = (command, args) => {
    const child = spawn(command, args, { cwd: ROOT, env, detached: true, stdio: ["ignore", "inherit", "inherit"] });
    children.push(child);
    return child;
};

log("build");
if (spawnSync("pnpm", ["build"], { cwd: ROOT, env, stdio: ["ignore", "inherit", "inherit"] }).status !== 0) {
    log("the build failed");
    await exit(INFRA);
}

start("node", ["services/api/dist/main.js"]);
start("pnpm", ["--filter", "./services/client", "preview"]);
const health = [`http://localhost:${ports.API}/api/health`, appUrl];
const up = async url => {
    try { return (await fetch(url)).status < 500; } catch { return false; }
};
const readyBy = Date.now() + 120_000;
log("waiting for the API and the client");
while (!(await Promise.all(health.map(up))).every(Boolean)) {
    if (Date.now() > readyBy || running().length < children.length) {
        log("the app did not come up");
        await exit(INFRA);
    }
    await new Promise(resolve => setTimeout(resolve, 1000));
}

const BASELINES = join(ROOT, "e2e", "gates", "__screenshots__", process.platform);
const baselines = () => existsSync(BASELINES) ? readdirSync(BASELINES) : [];
const before = baselines();

log("running the gates");
const extra = process.argv.slice(2).filter(arg => arg !== "--");
// Async and in its own group, so a SIGTERM (Atlas's timeout) reaches the handler
// above while Playwright runs, and stop() takes Playwright down with the rest.
const gates = start("pnpm", ["exec", "playwright", "test", "-c", "e2e/gates/playwright.config.ts", ...extra]);
const status = await new Promise(resolve => gates.on("exit", code => resolve(code)));

// Baselines this run recorded because this platform had none for the page: to commit.
const recorded = baselines().filter(file => !before.includes(file));
if (recorded.length) {
    log(`recorded ${recorded.length} new baseline(s) for ${process.platform}; commit them:\n  ` +
        recorded.map(file => join("e2e", "gates", "__screenshots__", process.platform, file)).join("\n  "));
}
// Playwright exits 1 for a failed test; anything else is the harness, not the change.
await exit(status === 0 ? 0 : status === 1 ? 1 : INFRA);

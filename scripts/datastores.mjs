#!/usr/bin/env node
// A throwaway Postgres and Redis on the ports given, for Atlas's sandbox and preview
// (atlas.json): one `docker run --rm` each, attached to this process for as long as it runs.
//
//   node scripts/datastores.mjs --db <port> --redis <port>           run them
//   node scripts/datastores.mjs --pull                               pull the images (prepare)
//   node scripts/datastores.mjs --remove --db <port> --redis <port>  remove them (preview stop)
//
// Attached, not `docker compose up -d`: Atlas stops a sandbox or a preview by killing the
// process group it started, so the containers must belong to a process in that group. On
// SIGTERM this removes them (`docker rm -f -v`, no graceful shutdown: the data is
// throwaway) and exits, well inside the 2 s before the preview CLI's SIGKILL. A SIGKILL
// leaves them running, which is what `--remove` in the preview's `stop` is for. When a
// container dies, the other is removed and this exits 1, so Atlas sees the stack down.
//
// The names carry the port, which no other live sandbox or preview on the host holds, so
// nothing here touches another copy's containers. The data lives in memory (tmpfs).
import { execFileSync, spawn } from "node:child_process";
import { parseArgs } from "node:util";

// The same majors as docker-compose.yaml.
const POSTGRES = "postgres:18-alpine";
const REDIS = "redis:8-alpine";

const { values } = parseArgs({
    options: { db: { type: "string" }, redis: { type: "string" }, pull: { type: "boolean" }, remove: { type: "boolean" } }
});
const log = message => console.error(`datastores: ${message}`);

if (values.pull) {
    for (const image of [POSTGRES, REDIS]) execFileSync("docker", ["pull", "-q", image], { stdio: "inherit" });
    process.exit(0);
}

for (const name of ["db", "redis"]) {
    if (!/^\d+$/.test(values[name] ?? "")) {
        log(`--${name} <port> is missing: run this from atlas.json (sandbox or preview)`);
        process.exit(2);
    }
}
const containers = [
    {
        name: `atlas-db-${values.db}`,
        // The user, password and database are the ones the sandbox and preview scripts connect with.
        args: ["-p", `127.0.0.1:${values.db}:5432`, "-e", "POSTGRES_USER=app", "-e", "POSTGRES_PASSWORD=app",
            "-e", "POSTGRES_DB=app", "--tmpfs", "/var/lib/postgresql", POSTGRES]
    },
    {
        name: `atlas-redis-${values.redis}`,
        args: ["-p", `127.0.0.1:${values.redis}:6379`, REDIS, "redis-server", "--save", "", "--appendonly", "no"]
    }
];
const names = containers.map(c => c.name);

const removeAll = () => {
    try {
        execFileSync("docker", ["rm", "-f", "-v", ...names], { stdio: "ignore", timeout: 5000 });
    } catch {
        // Already gone (--rm), or Docker is not answering: nothing more to do here.
    }
};

if (values.remove) {
    removeAll();
    process.exit(0);
}

const children = [];
let stopping = false;
const stop = code => {
    if (stopping) return;
    stopping = true;
    removeAll();
    for (const child of children) child.kill("SIGTERM");
    process.exit(code);
};
for (const signal of ["SIGTERM", "SIGINT", "SIGHUP"]) process.on(signal, () => stop(0));

// Left over under one of these names (a run killed outright): the port is ours now.
removeAll();
for (const c of containers) {
    // In this process's group, so a group kill reaches the docker clients too.
    const child = spawn("docker", ["run", "--rm", "--name", c.name, ...c.args], { stdio: ["ignore", "inherit", "inherit"] });
    children.push(child);
    child.on("error", err => {
        log(`${c.name} did not start: ${err.message}`);
        stop(1);
    });
    child.on("exit", (code, signal) => {
        if (stopping) return;
        log(`${c.name} exited (${signal ?? code}); removing the other`);
        stop(1);
    });
}
log(`postgres on 127.0.0.1:${values.db}, redis on 127.0.0.1:${values.redis}`);

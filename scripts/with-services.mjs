#!/usr/bin/env node
// Run a command with a private, migrated Postgres and Redis (scripts/services.mjs),
// then remove them. Atlas's verify runs the test suite this way:
//
//   node scripts/with-services.mjs pnpm test
//
// The command's exit code is passed through; 3 means the services did not come up
// (an environment failure, which verify does not send back as a fix).
import { spawn } from "node:child_process";

import { ROOT, startServices } from "./services.mjs";

const [command, ...args] = process.argv.slice(2);
if (!command) {
    console.error("usage: node scripts/with-services.mjs <command> [args...]");
    process.exit(2);
}

let services;
try {
    services = await startServices(message => console.error(`services: ${message}`));
} catch (err) {
    console.error(`services: ${err.message}`);
    process.exit(3);
}
const child = spawn(command, args, { cwd: ROOT, env: services.env, stdio: "inherit" });
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => child.kill(signal));
child.on("exit", (code, signal) => {
    services.stop();
    process.exit(code ?? (signal ? 1 : 0));
});

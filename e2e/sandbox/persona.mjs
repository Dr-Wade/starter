#!/usr/bin/env node
// Signs a persona in for Atlas's sandbox (atlas.json#sandbox.personas) and writes the
// session as a Playwright storageState:
//
//   node e2e/sandbox/persona.mjs --out <file>      (under e2e/sandbox/env.sh)
//
// Each persona is a new account on the sandbox's own database, signed up through the
// app's API with a random password that is never written down: no real account, and no
// password for the agent to see. A project whose users cannot sign up themselves seeds
// them instead and writes their sessions (better-auth's test utilities make one).
import { randomBytes, randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";

import { request } from "@playwright/test";

const { values } = parseArgs({ options: { out: { type: "string" } } });
const origin = process.env.APP_URL;
if (!values.out || !origin) {
    console.error("usage: sh e2e/sandbox/env.sh node e2e/sandbox/persona.mjs --out <file>");
    process.exit(2);
}

// better-auth checks the Origin of a cookie-setting request against APP_URL.
const api = await request.newContext({ baseURL: origin, extraHTTPHeaders: { origin } });
try {
    const signUp = await api.post("/api/auth/sign-up/email", {
        data: { name: "Sam Sandbox", email: `sandbox-${randomUUID()}@example.com`, password: randomBytes(18).toString("base64url") }
    });
    if (!signUp.ok()) throw new Error(`sign-up failed: ${signUp.status()} ${await signUp.text()}`);
    // The session stays out of stdout and the logs: only the file holds it.
    await writeFile(values.out, JSON.stringify(await api.storageState()), { mode: 0o600 });
    console.error("persona: signed up and signed in");
} catch (err) {
    console.error(`persona: ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
} finally {
    await api.dispose();
}

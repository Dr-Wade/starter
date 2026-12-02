import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

import { request } from "@playwright/test";

import { USER_STATE } from "./pages.js";

// The gates' world: one signed-in user and what their pages show. Fixed titles and
// no reminder dates, so the screenshots do not move from one run to the next. The
// email is new each run (the database may be shared) and appears on no page.
export const TODOS = ["Water the plants", "Book the venue", "Send the invitations"];

export default async function setup () {
    const origin = process.env.GATES_ORIGIN!;
    // better-auth checks the Origin of a cookie-setting request against APP_URL.
    const api = await request.newContext({ baseURL: origin, extraHTTPHeaders: { origin } });
    const signUp = await api.post("/api/auth/sign-up/email", {
        data: { name: "Ada Gates", email: `gates-${randomUUID()}@example.com`, password: "correct horse battery" }
    });
    if (!signUp.ok()) throw new Error(`sign-up failed: ${signUp.status()} ${await signUp.text()}`);

    for (const title of TODOS) {
        const created = await api.post("/api/todos", { data: { title, remindAt: null } });
        if (!created.ok()) throw new Error(`could not seed "${title}": ${created.status()} ${await created.text()}`);
    }
    // One done, so the done style is in the baselines and under axe too.
    const [first] = await (await api.get("/api/todos")).json() as { id: string; title: string }[];
    if (first) await api.patch(`/api/todos/${first.id}`, { data: { done: true } });

    mkdirSync(dirname(USER_STATE), { recursive: true });
    await api.storageState({ path: USER_STATE });
    await api.dispose();
}

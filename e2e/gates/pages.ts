import { fileURLToPath } from "node:url";

import { expect, type Page } from "@playwright/test";

/** The signed-in user's session, written by setup.ts. */
export const USER_STATE = fileURLToPath(new URL("../../test-results/gates/.auth/user.json", import.meta.url));

export interface GatePage {
    /** Stable name: the baseline file is `<name>-<project>.png`. */
    name: string
    path: string
    /** Signed in as the gates' user; otherwise a visitor. */
    signedIn?: boolean
    /** Resolves once the page shows its data, so a check never runs on a loading state. */
    ready: (page: Page) => Promise<void>
    /**
     * In the visual baselines. Only pages whose content stays still between runs: a page
     * that shows today's date or a server-generated value is in the axe check only, or
     * marks that element `data-volatile` (masked).
     */
    visual?: boolean
}

const heading = (name: string | RegExp) => async (page: Page) => {
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible({ timeout: 20_000 });
};

// Every page a user works on. A new page goes here, signed in or not.
export const PAGES: GatePage[] = [
    { name: "sign-in", path: "/sign-in", ready: heading(/sign in/i), visual: true },
    { name: "sign-up", path: "/sign-up", ready: heading(/create/i), visual: true },
    {
        name: "todos",
        path: "/",
        signedIn: true,
        ready: async page => {
            await heading("Todos")(page);
            await expect(page.getByText("Send the invitations")).toBeVisible();
        },
        visual: true
    }
];

/** Fonts in, the first burst of requests over: a stable frame for axe and the screenshot. */
export const settle = async (page: Page) => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => {});
};

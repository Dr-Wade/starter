import { fileURLToPath } from "node:url";

import { expect, type Page } from "@playwright/test";

/** The signed-in user's session, written by setup.ts. */
export const USER_STATE = fileURLToPath(new URL("../../test-results/gates/.auth/user.json", import.meta.url));

export interface GatePage {
    /** Names the page in the test title. */
    name: string
    path: string
    /** Signed in as the gates' user; otherwise a visitor. */
    signedIn?: boolean
    /** Resolves once the page shows its data, so a check never runs on a loading state. */
    ready: (page: Page) => Promise<void>
}

const heading = (name: string | RegExp) => async (page: Page) => {
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible({ timeout: 20_000 });
};

// Every page a user works on. A new page goes here, signed in or not.
export const PAGES: GatePage[] = [
    { name: "sign-in", path: "/sign-in", ready: heading(/sign in/i) },
    { name: "sign-up", path: "/sign-up", ready: heading(/create/i) },
    {
        name: "todos",
        path: "/",
        signedIn: true,
        ready: async page => {
            await heading("Todos")(page);
            await expect(page.getByText("Send the invitations")).toBeVisible();
        }
    }
];

/** Fonts in, the first burst of requests over: a stable frame for axe. */
export const settle = async (page: Page) => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => {});
};

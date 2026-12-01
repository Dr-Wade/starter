import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

import { PAGES, settle, USER_STATE } from "./pages.js";

// Gate 1: axe (WCAG 2.1 A + AA, contrast included) on every page in pages.ts, at
// desktop and phone width. A violation names the rule, the element and why. A rule
// disabled here carries its reason on the line above it.

const WCAG_21_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

const audit = async (page: Page) => {
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG_21_AA).analyze();
    return violations.map(v =>
        `${v.id} (${v.impact}): ${v.help}\n${v.nodes.slice(0, 5).map(n =>
            `    ${n.target.join(" ")}  ${n.failureSummary?.split("\n").slice(1).join(" ") ?? ""}`).join("\n")}`);
};

for (const signedIn of [false, true]) {
    test.describe(signedIn ? "signed in" : "visitor", () => {
        test.use({ storageState: signedIn ? USER_STATE : undefined });
        for (const gate of PAGES.filter(p => Boolean(p.signedIn) === signedIn)) {
            test(`axe: ${gate.name}`, async ({ page }) => {
                await page.goto(gate.path);
                await gate.ready(page);
                await settle(page);
                expect(await audit(page)).toEqual([]);
            });
        }
    });
}

// A state a page alone does not show: the form's error messages.
test.describe("signed in, states", () => {
    test.use({ storageState: USER_STATE });
    test("axe: a refused new todo, with its error", async ({ page }) => {
        await page.goto("/");
        await expect(page.getByRole("heading", { name: "Todos", level: 1 })).toBeVisible({ timeout: 20_000 });
        await page.getByRole("button", { name: "Add" }).click();
        await expect(page.locator("#title-error")).toBeVisible();
        expect(await audit(page)).toEqual([]);
    });
});

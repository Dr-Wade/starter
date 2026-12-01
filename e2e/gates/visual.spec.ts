import { existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

import { expect, test } from "@playwright/test";

import { PAGES, settle, USER_STATE } from "./pages.js";

// Gate 2: visual baselines. Each page marked `visual` in pages.ts is compared with its
// committed screenshot (e2e/gates/__screenshots__/<platform>/), at desktop and phone
// width. A failure saves the expected, actual and diff images in test-results/gates/.
//
// A change that MEANS to look different updates its baselines in the same PR
// (`pnpm test:gates:update`), so the review sees the before and after images.
// Anything that moves on its own carries `data-volatile` and is masked.
//
// Baselines are per platform: Chromium draws text differently on macOS, where Atlas's
// runner is, and on Linux. A platform with no baseline for a page records one and
// passes (run.mjs lists the files to commit); from the next run on, it compares.

for (const signedIn of [false, true]) {
    const gates = PAGES.filter(p => p.visual && Boolean(p.signedIn) === signedIn);
    test.describe(signedIn ? "signed in" : "visitor", () => {
        test.use({ storageState: signedIn ? USER_STATE : undefined });
        for (const gate of gates) {
            test(`visual: ${gate.name}`, async ({ page }) => {
                await page.goto(gate.path);
                await gate.ready(page);
                await settle(page);
                const options = { fullPage: true, mask: [page.locator("[data-volatile]")], maskColor: "#ff00ff" };
                const baseline = test.info().snapshotPath(`${gate.name}.png`, { kind: "screenshot" });
                if (!existsSync(baseline)) {
                    mkdirSync(dirname(baseline), { recursive: true });
                    await page.screenshot({ ...options, path: baseline, animations: "disabled", caret: "hide", scale: "css" });
                    test.info().annotations.push({ type: "baseline recorded", description: baseline });
                    return;
                }
                await expect(page).toHaveScreenshot(`${gate.name}.png`, options);
            });
        }
    });
}

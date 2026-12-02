import { defineConfig, devices } from "@playwright/test";

// The UI gates (see run.mjs). Runs only against an app that run.mjs started: it never
// starts a server, and it reads the app's address from GATES_ORIGIN.
const origin = process.env.GATES_ORIGIN;
if (!origin) {
    throw new Error("The UI gates run against the app run.mjs starts: use `pnpm test:gates`.");
}

export default defineConfig({
    testDir: ".",
    testMatch: "*.spec.ts",
    // Signs the gates' user up and seeds what the pages show (setup.ts).
    globalSetup: "./setup.ts",
    forbidOnly: true,
    retries: 0,
    workers: 2,
    reporter: "list",
    timeout: 60_000,
    // One baseline per page, viewport and platform: Chromium draws text differently on
    // macOS (Atlas's runner) and Linux. A platform with none records it (visual.spec.ts).
    snapshotPathTemplate: "{testDir}/__screenshots__/{platform}/{arg}-{projectName}{ext}",
    expect: {
        toHaveScreenshot: {
            // A changed text colour or a 1 px shift must fail; anti-aliasing must not.
            threshold: 0.1,
            maxDiffPixelRatio: 0.001,
            animations: "disabled",
            caret: "hide",
            scale: "css"
        }
    },
    use: {
        baseURL: origin,
        trace: "retain-on-failure",
        screenshot: "only-on-failure",
        reducedMotion: "reduce",
        timezoneId: "Europe/Paris",
        locale: "en-GB"
    },
    outputDir: "../../test-results/gates",
    projects: [
        { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
        { name: "phone", use: { ...devices["Pixel 7"] } }
    ]
});

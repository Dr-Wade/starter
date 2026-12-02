---
title: Visual baselines
include: ["e2e/gates/**", "services/client/src/**/*.vue", "services/client/src/**/*.css", "services/client/src/theme.ts"]
exclude: ["**/*.spec.ts"]
model: haiku
effort: low
maxUsdPerRun: 0.10
blocking: false
---
The UI gates (`e2e/gates/`, Atlas verify `ui-gates`) compare pages with committed screenshots in
`e2e/gates/__screenshots__/<platform>/`. A change that means to look different rewrites them with
`pnpm test:gates:update`; anything else must leave them alone. Review only the changed files. Answer:

1. Did a baseline under `e2e/gates/__screenshots__/` change, and does a change in this diff to the
   page or component it shows (template, classes, theme, copy) explain it? Name each baseline whose
   change nothing in the diff explains: rewriting a baseline to make the gate pass hides the regression.
2. Was a baseline deleted, a page removed from `e2e/gates/pages.ts`, a `data-volatile` added to
   something that does not move on its own (a mask hides it from the comparison), an axe rule
   disabled, or a tolerance in `e2e/gates/playwright.config.ts` loosened, without a stated reason?

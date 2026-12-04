import config from "@drwade/eslint-config";
import ui from "@drwade/eslint-config/ui";

export default [
    ...config,
    // Colours come from the design tokens (handbook ci.md § UI gates); theme.ts defines them.
    ...ui,
    { files: ["services/client/src/theme.ts"], rules: { "no-restricted-syntax": "off" } },
    {
        ignores: [
            "**/dist/**",
            "**/coverage/**",
            "**/src/generated/**",
            "playwright-report/**",
            "test-results/**"
        ]
    }
];

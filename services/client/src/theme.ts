import { definePreset } from "@primeuix/themes";
import Aura from "@primeuix/themes/aura";

// Message text in a severity's 700 shade: Aura's 600s are under WCAG AA's 4.5:1 on
// white for small text (red 4.2, green 3.3, yellow 2.9). The UI gates' axe check
// (e2e/gates) holds every page to it.
const severityText = (palette: string) => ({
    color: `{${palette}.700}`,
    outlined: { color: `{${palette}.700}`, borderColor: `{${palette}.700}` },
    simple: { color: `{${palette}.700}` }
});

// The project's look: Aura with its own primary colour. Change the palette
// here; components and Tailwind's primary utilities follow.
export const preset = definePreset(Aura, {
    semantic: {
        primary: {
            50: "{indigo.50}",
            100: "{indigo.100}",
            200: "{indigo.200}",
            300: "{indigo.300}",
            400: "{indigo.400}",
            500: "{indigo.500}",
            600: "{indigo.600}",
            700: "{indigo.700}",
            800: "{indigo.800}",
            900: "{indigo.900}",
            950: "{indigo.950}"
        },
        colorScheme: {
            light: {
                // Aura fills buttons and colours links with the 500: white on indigo-500
                // is 4.46:1, under AA. The 600 is 6.3:1, both as a fill and as text.
                primary: {
                    color: "{primary.600}",
                    contrastColor: "#ffffff",
                    hoverColor: "{primary.700}",
                    activeColor: "{primary.800}"
                }
            }
        }
    },
    components: {
        message: {
            colorScheme: {
                light: {
                    info: severityText("blue"),
                    success: severityText("green"),
                    warn: severityText("yellow"),
                    error: severityText("red")
                }
            }
        }
    }
});

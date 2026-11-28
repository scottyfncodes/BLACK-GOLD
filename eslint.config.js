import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

/**
 * Architecture boundaries (docs/DESIGN.md §3.1) are lint errors, not conventions:
 *  - sim/ is pure and deterministic: no UI, rendering, app or browser imports; no wall
 *    clock, Math.random or DOM globals.
 *  - ui/ and render/ may only learn about the subsurface through sim/knowledge. Geological
 *    truth (sim/geology/truth) is sealed from them, and so is everything else the player must
 *    learn rather than be told (sim/hidden: drillers' true ability, what a casing seat seals).
 */
const TRUTH = ["**/sim/geology/truth", "**/sim/geology/truth/**", "**/geology/truth", "**/geology/truth/**", "**/sim/hidden", "**/sim/hidden/**", "**/hidden/**"];

export default tseslint.config(
  { ignores: ["dist", "node_modules", "test-results", "playwright-report", "gitcraft-out"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  {
    files: ["src/sim/**/*.ts"],
    languageOptions: { globals: { ...globals.es2022 } },
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["**/ui", "**/ui/**", "**/render", "**/render/**", "**/app", "**/app/**", "preact", "preact/**"], message: "sim/ must not depend on UI, rendering or the app layer." },
          ],
        },
      ],
      "no-restricted-globals": [
        "error",
        ...["window", "document", "navigator", "localStorage", "sessionStorage", "indexedDB", "performance", "crypto", "fetch", "requestAnimationFrame", "setTimeout", "setInterval", "Date"].map((name) => ({
          name,
          message: "sim/ is deterministic: no browser APIs, timers or wall clock. Pass time in through the engine.",
        })),
      ],
      "no-restricted-properties": [
        "error",
        { object: "Math", property: "random", message: "Use a seeded stream (ctx.random) or rngKey." },
      ],
    },
  },
  {
    // The Rush decides from public facts only: no truth and nothing hidden (M8b).
    files: ["src/sim/rush/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: TRUTH, message: "Other operators decide from public facts only: a rival well meets the ground in sim/hidden/rivals.ts." },
            { group: ["**/ui", "**/ui/**", "**/render", "**/render/**", "**/app", "**/app/**", "preact", "preact/**"], message: "sim/ must not depend on UI, rendering or the app layer." },
          ],
        },
      ],
    },
  },
  {
    // The company's readings of the ground (M7, M9a) are built from its evidence only.
    files: ["src/sim/knowledge/reading.ts", "src/sim/knowledge/rises.ts", "src/sim/knowledge/beds.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: TRUTH, message: "The company reads the ground from its evidence only: no truth and nothing hidden." },
            { group: ["**/ui", "**/ui/**", "**/render", "**/render/**", "**/app", "**/app/**", "preact", "preact/**"], message: "sim/ must not depend on UI, rendering or the app layer." },
          ],
        },
      ],
    },
  },
  {
    // Truth is sealed inside sim/. Only the dev-only god view (src/debug, never in production
    // builds) may read it from outside.
    files: ["src/ui/**/*.{ts,tsx}", "src/render/**/*.{ts,tsx}", "src/app/**/*.{ts,tsx}", "src/main.tsx", "src/content/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: TRUTH, message: "UI and rendering read the subsurface only through sim/knowledge, never geological truth." }, { group: ["**/debug/**", "**/debug"], message: "The dev god view is loaded only by main.tsx in development." }] },
      ],
    },
  },
);

export default [
  {
    ignores: [
      "node_modules/",
      "dist/",
      "build/",
      "coverage/",
      "playwright-report/",
      "test-results/",
    ],
  },
  {
    files: ["**/*.{js,mjs}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        clearInterval: "readonly",
        clearTimeout: "readonly",
        console: "readonly",
        document: "readonly",
        fetch: "readonly",
        location: "readonly",
        performance: "readonly",
        requestAnimationFrame: "readonly",
        setInterval: "readonly",
        setTimeout: "readonly",
        WebSocket: "readonly",
        window: "readonly",
      },
    },
    rules: {
      "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
  {
    files: ["views/**/*.js", "helpers/**/*.js"],
    rules: {
      "no-restricted-globals": [
        "error",
        {
          name: "fetch",
          message: "Network I/O belongs in hooks/ (spec 005 contract).",
        },
        {
          name: "WebSocket",
          message: "Network I/O belongs in hooks/ (spec 005 contract).",
        },
        { name: "setTimeout", message: "Timers belong in hooks/ (spec 005 contract)." },
        {
          name: "setInterval",
          message: "Timers belong in hooks/ (spec 005 contract).",
        },
      ],
    },
  },
  {
    files: ["helpers/**/*.js"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/hooks/**", "**/views/**"],
              message: "helpers/ are pure logic; no hooks or views.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["views/**/*.js"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/hooks/**", "**/app.js"],
              message: "Views accept props; only app.js composes hooks.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["scripts/*.mjs", "tests/*.js", "playwright.config.js"],
    languageOptions: {
      globals: {
        Buffer: "readonly",
        console: "readonly",
        process: "readonly",
      },
    },
  },
];

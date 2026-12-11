import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",

    include: ["tests/**/*.test.ts"],

    globals: false,

    testTimeout: 30000,

    hookTimeout: 120000,

    clearMocks: true,

    restoreMocks: true,

    coverage: {
      provider: "v8",

      reporter: ["text", "html", "lcov", "json-summary"],

      reportsDirectory: "./coverage",

      include: ["src/**/*.ts"],

      exclude: ["src/server.ts"],
    },
  },
});

import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
    setupFiles: ["tests/setup.ts"],
    mockReset: true, // fresh mocks per test: queued values never leak into the next test
    restoreMocks: true,
    coverage: {
      provider: "v8",
      include: ["src/server/**/*.ts", "src/lib/**/*.ts"],
      // db.ts is a thin mysql2 wrapper with no logic; it is exercised by the integration test (scripts/smoke.mjs)
      exclude: ["src/server/modules/db.ts"],
      reporter: ["text", "html"],
      // the run fails if coverage drops below these
      thresholds: { lines: 85, statements: 85, functions: 80, branches: 75 },
    },
  },
});

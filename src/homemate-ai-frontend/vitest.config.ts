import { defineConfig } from "vitest/config";

// Unit tests cover plain TypeScript logic (src/utils, src/services).
// React Native screens are not rendered here.
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/utils/**", "src/services/**"],
      reporter: ["text", "json-summary"],
      reportsDirectory: "coverage",
    },
  },
});

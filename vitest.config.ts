import { defineConfig } from "vitest/config";

// Unit tests cover the pure-logic leaves only (no Next/server/DOM deps).
export default defineConfig({
  resolve: { alias: { "@": import.meta.dirname } },
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts"],
  },
});

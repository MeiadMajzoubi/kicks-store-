import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true, // understands @/lib/... imports
    alias: {
      // Outside Next.js, "server-only" throws on import; tests run server code on purpose.
      "server-only": fileURLToPath(new URL("./node_modules/server-only/empty.js", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom", // fake browser, for localStorage
  },
});

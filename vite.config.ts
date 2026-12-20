import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 43124,
    proxy: {
      "/api": "http://127.0.0.1:43125",
    },
  },
  test: {
    environment: "node",
    coverage: {
      provider: "v8",
      include: ["src/engine/**/*.ts"],
      reporter: ["text", "json-summary"],
    },
  },
});

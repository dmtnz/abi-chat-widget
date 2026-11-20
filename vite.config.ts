import { defineConfig } from "vitest/config";
import preact from "@preact/preset-vite";

export default defineConfig(({ command }) => ({
  plugins: [preact()],
  // En modo librería Vite no sustituye process.env.NODE_ENV. Lo fijamos para
  // que el archivo compilado funcione en cualquier página sin Node.
  define: command === "build" ? { "process.env.NODE_ENV": JSON.stringify("production") } : {},
  build: {
    lib: {
      entry: "src/main.ts",
      name: "ABIChat",
      formats: ["iife"],
      fileName: () => "abi-chat.js",
    },
    target: "es2020",
    copyPublicDir: false,
  },
  test: {
    include: ["tests/**/*.test.{ts,tsx}"],
    environment: "node",
  },
}));

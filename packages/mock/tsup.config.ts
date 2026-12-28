import { defineConfig } from "tsup";

export default defineConfig((options) => ({
  entry: {
    index: "src/index.ts",
    vite: "src/vite-plugin.ts",
    // What an app runs when it does not mock, without the mock's own dependencies: MSW reads the
    // browser's storage while it is imported, which a browser that blocks site data refuses.
    "stop-mocking": "src/stop-mocking.ts",
  },
  format: ["esm"],
  dts: !options.watch,
  splitting: true,
  treeshake: true,
  clean: !options.watch,
  external: [/^zod/, /^msw/, /^@simplix-react/, /^vite$/],
}));

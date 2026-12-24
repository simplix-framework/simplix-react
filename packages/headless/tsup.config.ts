import { defineConfig } from "tsup";

export default defineConfig((options) => ({
  entry: {
    index: "src/index.ts",
    // The browser's storage alone, which imports neither React nor a store: i18n, auth, access and
    // mock run without React and read it from here.
    storage: "src/browser-storage.ts",
  },
  format: ["esm"],
  dts: !options.watch,
  splitting: true,
  treeshake: true,
  clean: !options.watch,
  external: [/^react/],
}));

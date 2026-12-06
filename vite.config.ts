// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import type { Plugin } from "vite";
import { fileURLToPath } from "node:url";

// MongoDB's URL parser asks for the Node built-in as "punycode/". The server build's
// own alias rewrites that to a runtime shim and keeps the trailing slash, which the
// bundler then tries to read as a directory. Putting this entry in front of every
// other punycode mapping sends the request straight to the userland package instead.
const punycodeShim = fileURLToPath(new URL("node_modules/punycode/punycode.es6.js", import.meta.url));
const punycodeEntry = { find: /^punycode\/?$/, replacement: punycodeShim };

function punycodeAliasFirst(): Plugin {
  return {
    name: "punycode-alias-first",
    configResolved(config) {
      const alias = config.resolve.alias as unknown as unknown[] | undefined;
      if (!Array.isArray(alias)) return;

      const isPunycode = (entry: unknown) => {
        if (typeof entry === "string") return entry === "punycode" || entry.startsWith("punycode/");
        if (entry && typeof entry === "object") return String((entry as { find?: unknown }).find).includes("punycode");
        return false;
      };

      const rest = alias.filter((entry) => !isPunycode(entry));
      alias.splice(0, alias.length, punycodeEntry, ...rest);
    },
  };
}

export default defineConfig({
  vite: {
    plugins: [punycodeAliasFirst()],
    resolve: {
      alias: [{ find: /^punycode\/?$/, replacement: punycodeShim }],
    },
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});

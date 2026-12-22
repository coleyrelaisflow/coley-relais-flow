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

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
    // SPA shell: static hosting (preview/publish) serves only files under the
    // publish dir, so prerender a shell page that boots the app client-side.
    spa: { enabled: true, prerender: { outputPath: "/index" } },
  },
  nitro: {
    // Pin the publish layout (dist root + dist/server) outside the sandbox too,
    // where sandbox auto-detection would otherwise fall back to `.output`.
    preset: "cloudflare-module",
    output: { dir: "dist", publicDir: "dist", serverDir: "dist/server" },
    cloudflare: { nodeCompat: true, deployConfig: true },
  },
  vite: {
    // Publish the client build directly at dist/ root (index.html + assets),
    // where the preview/publish pipeline looks for them.
    environments: { client: { build: { outDir: "dist" } } },
  },
});

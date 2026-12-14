import adapter from '@sveltejs/adapter-node';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { preloadWhatIsMissing } from './scripts/bundle/preload-deps.mjs';

const preload = preloadWhatIsMissing();

/**
 * Vite dev-server config.
 *
 * NO `/api/*` proxy. The BFF route handler at
 * `src/routes/api/[...path]/+server.ts` is the canonical proxy in BOTH
 * dev and prod — it reads the httpOnly access cookie, injects Bearer +
 * X-Tenant-Id headers, and forwards to GO_API_URL.
 *
 * A Vite dev-server proxy on `/api/*` would BYPASS the SvelteKit route
 * (Vite proxies short-circuit the SvelteKit handler chain), shipping
 * browser requests directly to Go without the Bearer header → 401 on
 * every authenticated route. That bug landed once already; don't add
 * the proxy back. See `src/routes/api/[...path]/+server.ts` for the
 * full proxy chain.
 *
 * Chunking is left to Kit 3's `output.codeSplitting` (a custom `manualChunks`
 * is ignored by rolldown there). Bundle size is informational (desktop-first).
 *
 * A lazy import's preload list leaves out the chunks its importing chunk already loaded (its static import chain):
 * Vite keeps them in the list, where they only cost their file names (scripts/bundle/preload-deps.mjs).
 */
export default defineConfig({
	plugins: [
		tailwindcss(),
		preload.plugin,
		// SvelteKit config — adapter-node for BFF deployment.
		//
		// SvelteKit's Node server is the auth-context owner: httpOnly cookies
		// live at the SvelteKit <-> browser boundary; SvelteKit talks server-to-
		// server to the Go API with Bearer tokens. Browser never sees a token.
		//
		// Per docs.svelte.dev/docs/kit/adapter-node: `out` is the directory for
		// the compiled Node server. `precompress` brotli + gzip so the static
		// asset handler serves pre-compressed files directly without per-request
		// compression.
		sveltekit({
			preprocess: vitePreprocess(),
			adapter: adapter({ out: 'build', precompress: true }),
			// Strict CSP. Kit adds per-request nonces to its own inline scripts and
			// the app.html theme-prime script. script-src is never loosened.
			csp: {
				mode: 'auto',
				directives: {
					'default-src': ['self'],
					'script-src': ['self'],
					// Svelte 5 transitions use the Web Animations API (no inline <style>).
					// style-src-attr is needed for style="" attributes (app.html's
					// display:contents wrapper, Svelte style: directives); style-src-elem
					// stays 'self' so injected <style> elements are blocked.
					'style-src': ['self'],
					'style-src-elem': ['self'],
					'style-src-attr': ['unsafe-inline'],
					'img-src': ['self', 'data:'],
					'font-src': ['self', 'data:'],
					'connect-src': ['self'],
					'worker-src': ['self'],
					'manifest-src': ['self'],
					'frame-ancestors': ['none'],
					'base-uri': ['self'],
					'form-action': ['self'],
					'object-src': ['none']
				}
			}
		})
	],
	resolve: {
		alias: [
			// TODO: remove once Tailwind resolves tw-animate-css upstream.
			// tw-animate-css exports its stylesheet under the `style` condition
			// only. Kit 3's SSR build could not resolve the bare app.css
			// `@import` (Tailwind's resolver conditions are ignored for the ssr
			// environment), so point the exact bare specifier at the file.
			{
				find: /^tw-animate-css$/,
				replacement: fileURLToPath(
					new URL('./node_modules/tw-animate-css/dist/tw-animate.css', import.meta.url)
				)
			}
		]
	},
	build: { modulePreload: { resolveDependencies: preload.resolveDependencies } },
	server: { port: 5173, strictPort: true }
});

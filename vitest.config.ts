import { svelte } from '@sveltejs/vite-plugin-svelte';
import { resolve } from 'path';
import { defaultClientConditions } from 'vite';
import { defineConfig } from 'vitest/config';

// `#lib/*` resolves through package.json `imports`. We can't inherit vite.config.ts (it uses the `sveltekit()` plugin which
// requires a full SvelteKit server context and crashes under Vitest 4).
// Instead we use the bare `svelte()` plugin and replicate aliases here.
export default defineConfig({
	plugins: [svelte()],
	resolve: {
		alias: {
			// SvelteKit virtual modules — stubbed via `vi.mock(...)` in
			// individual tests but vite still needs a resolvable alias
			// during import-analysis. Empty stubs at known paths satisfy
			// that without affecting test behaviour.
			'$app/forms': resolve(__dirname, 'tests/unit/stubs/app-forms.ts'),
			'$app/env/private': resolve(__dirname, 'tests/unit/stubs/app-env-private.ts'),
			'$app/env/public': resolve(__dirname, 'tests/unit/stubs/app-env-public.ts'),
			'$app/env': resolve(__dirname, 'tests/unit/stubs/app-env.ts'),
			'$app/navigation': resolve(__dirname, 'tests/unit/stubs/app-navigation.ts'),
			'$app/paths': resolve(__dirname, 'tests/unit/stubs/app-paths.ts'),
			'$app/service-worker': resolve(__dirname, 'tests/unit/stubs/app-service-worker.ts'),
			'$app/manifest': resolve(__dirname, 'tests/unit/stubs/app-manifest.ts'),
			'$app/state': resolve(__dirname, 'tests/unit/stubs/app-state.ts'),
			'$app/server': resolve(__dirname, 'tests/unit/stubs/app-server.ts')
		}
	},
	test: {
		// Vitest's 5 s default is for I/O-light tests. The BFF source walkers build a TypeScript program per case
		// and the component tests mount Svelte under jsdom; on a 2-vCPU runner with coverage on, a case measured
		// over 5 s (app-server-files layout-reset self-tests failed with it at --maxWorkers=2). 20 s is a ceiling
		// for a slow machine, not a budget: a hung test still fails.
		testTimeout: 20_000,
		// keeps transformed modules on disk (CI restores them, _test.yml); without it every run compiles the app again
		experimental: { fsModuleCache: true },
		// Two projects, so each test runs in the environment its code runs in:
		//   server: tests/unit/server/** (BFF modules), tests/unit/contract/** and tests/unit/scripts/**
		//           (read files / run build scripts, no DOM), and tests/unit/{live,e2e-mock}/** (the
		//           live-suite helpers and the mock server: they open sockets and spawn processes)
		//           in plain node, default (node) resolve
		//           conditions, no DOM: a browser global used on the server fails here.
		//   client: everything else in jsdom with Svelte's client runtime (`browser` condition,
		//           kept next to Vite's own client conditions) so component tests can mount().
		// Project ORDER matters for coverage: a file a shard never loads is added as an "untested" placeholder, transformed by
		// the first project whose root holds it. Svelte compiles differently for node (SSR) and jsdom (DOM), so a server-first order
		// gave every .svelte placeholder another statement map than the real run, and the merged shards counted both (75% vs 78%).
		// Keep `client` first so a placeholder is the DOM build the component tests load.
		projects: [
			{
				extends: true,
				resolve: { conditions: ['browser', ...defaultClientConditions] },
				test: {
					name: 'client',
					environment: 'jsdom',
					setupFiles: ['./tests/unit/setup.ts'],
					include: ['tests/unit/**/*.test.ts', 'src/**/*.test.ts'],
					exclude: [
						'tests/unit/server/**',
						'tests/unit/contract/**',
						'tests/unit/scripts/**',
						// node-side suites (fs/net/child process, the live helpers and the mock server):
						// they run in the `server` project below, not under jsdom
						'tests/unit/live/**',
						'tests/unit/e2e-mock/**',
						// the `built` project's (they read build/)
						'tests/unit/service-worker/precache.test.ts'
					]
				}
			},
			{
				extends: true,
				test: {
					name: 'server',
					environment: 'node',
					include: [
						'tests/unit/server/**/*.test.ts',
						'tests/unit/contract/**/*.test.ts',
						'tests/unit/scripts/**/*.test.ts',
						// node-side suites: the live-suite helpers/config walker and the mock
						// server's own tests read files and open sockets, so they run in node
						'tests/unit/live/**/*.test.ts',
						'tests/unit/e2e-mock/**/*.test.ts'
					]
				}
			},
			// Reads build/ (the built service worker + CSS), so it needs `npm run build` first and fails under CI
			// without one. Not in the unit run (`npm test`, `npm run test:coverage` pick the projects above); the build
			// job runs it right after building: `npx vitest run tests/unit/service-worker`.
			{
				extends: true,
				resolve: { conditions: ['browser', ...defaultClientConditions] },
				test: {
					name: 'built',
					environment: 'jsdom',
					setupFiles: ['./tests/unit/setup.ts'],
					include: ['tests/unit/service-worker/precache.test.ts']
				}
			}
		],
		coverage: {
			provider: 'v8',
			reporter: ['text', 'html', 'lcov', 'json-summary'],
			reportsDirectory: './coverage',
			include: ['src/**/*.{ts,svelte}'],
			exclude: [
				'src/app.html',
				'src/app.d.ts',
				'src/hooks.client.ts',
				'src/lib/i18n/locales/**',
				'src/styles/**',
				'**/*.test.ts',
				'**/*.spec.ts',
				// Storybook stories — render-only, no logic to test
				'**/*.stories.{ts,svelte}',
				// Feature barrels — pure re-export shells, no testable behaviour
				'src/lib/features/*/index.ts',
				'src/lib/features/*/*/index.ts',
				'src/lib/components/**/index.ts',
				'src/lib/hooks/index.ts',
				'src/lib/icons/index.ts'
			],
			// Coverage floors, set by the owner on 2026-11-24: "at least 50 percent"; ratcheted on 2026-11-28 to 78/73/74/78 from
			// a single run, then re-based the same day to 73/72/67/75 once CI's merged-shard figure was made equal to the single
			// run (project order, see `projects`). Measured on both: 73.6/72.9/67.3/75.8. Just under it so float drift and a small
			// untested change do not flake the build.
			// They are enforced on the WHOLE suite by the merged-coverage job in .github/workflows/_test.yml (each
			// shard switches its own off: a shard alone sees a fraction of the code). Raise them as coverage grows;
			// never lower one to make a build pass.
			// 2026-12-24: the owner set the functions floor to 60.
			thresholds: {
				statements: 73,
				branches: 72,
				functions: 60,
				lines: 75
			}
		}
	}
});

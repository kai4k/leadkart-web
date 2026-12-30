import type { KnipConfig } from 'knip';

/**
 * Knip — dead-code + dead-export gate (arch tests #98-101).
 *
 * Runs `knip --no-progress` and fails CI on any unused file, unused
 * export, unused dependency, or unused type. Entry points listed below
 * are the legitimate ones SvelteKit invokes; everything reached
 * transitively from them must be referenced.
 *
 * Tuning notes:
 *   - SvelteKit's filesystem routing means `+page.svelte`, `+layout.ts`,
 *     `+server.ts`, etc. are implicit entries.
 *   - Storybook + Chromatic are not wired yet — once they are, add their
 *     story files as entries.
 */
const config: KnipConfig = {
	entry: [
		// SvelteKit filesystem-routed entries
		'src/routes/**/+{page,layout,error,server}.{ts,svelte}',
		'src/routes/**/+{page,layout}.server.ts',
		'src/hooks.{client,server}.ts',
		'src/app.{d.ts,html}',
		// Kit 3 env schema + service worker (framework-loaded by convention)
		'src/env.ts',
		'src/service-worker/index.ts',
		// Architecture script runner + custom checks
		'scripts/**/*.{ts,js,mjs,cjs}',
		// Tests
		'tests/e2e/**/*.spec.ts',
		'tests/unit/**/*.test.ts',
		// The a11y coverage gate: a reporter `test:a11y:coverage` loads by path.
		'tests/a11y/route-coverage.ts',
		// Feature + component barrels — public API surface; their exports
		// count as "used" even when no in-repo consumer references them
		// (consumers may live in future feature work or external bundlers).
		'src/lib/features/*/index.ts!',
		'src/lib/features/*/*/index.ts!',
		'src/lib/components/*/index.ts!',
		'src/lib/components/**/index.ts!',
		'src/lib/icons/index.ts!',
		'src/lib/hooks/index.ts!',
		'src/lib/api/api-errors.ts!',
		'src/lib/api/bff-client.ts!',
		// Storybook stories — entries consumed by Storybook's filesystem
		// loader (.storybook/main.ts globs them). knip can't see that wire.
		'src/lib/**/*.stories.@(ts|svelte)!'
	],
	// The test-data generator is a project too: its dependency (@faker-js/faker) counts as used and its exports are held
	// to the same no-dead-code rule as src (it is reached from the e2e specs and the unit tests above).
	project: [
		'src/**/*.{ts,svelte,svelte.ts}',
		'scripts/**/*.{ts,js,mjs,cjs}',
		'tests/support/fake/**/*.ts',
		// Helpers the specs share: a dependency imported only here still counts as used.
		'tests/e2e/helpers/**/*.ts'
	],
	ignore: ['src/lib/api/generated/**'],
	// Kit 3 virtual modules ($app/*) have no file on disk. ($service-worker is removed in Kit 3 and banned by eslint.)
	// Both Playwright configs are read by the plugin: their testDirs, globalSetup / globalTeardown and web servers are
	// the entries of the e2e, a11y, visual and live suites. (The live config no longer throws without LK_LIVE_*.)
	playwright: { config: ['playwright.config.ts', 'playwright.live.config.ts'] },
	ignoreUnresolved: [/^\$app\//],
	ignoreDependencies: [
		// Tailwind 4 — consumed via `@import 'tailwindcss'` in app.css
		'tailwindcss',
		// postcss — peer of stylelint declaration-strict-value plugin, resolved by stylelint itself
		'postcss',
		// OpenAPI generators — spawned via npx from scripts/openapi-codegen.mjs
		'openapi-typescript',
		'openapi-zod-client',
		// Lighthouse CI — its CLI is spawned by path from tests/lhci/lighthouse.spec.ts (`require.resolve`)
		'@lhci/cli'
	]
};

export default config;

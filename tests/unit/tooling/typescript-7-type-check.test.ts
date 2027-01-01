import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const manifest = JSON.parse(readFileSync('package.json', 'utf8'));
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));

describe('type checking runs on TypeScript 7', () => {
	it('installs one TypeScript, version 7, with no alias to an older one', () => {
		expect(manifest.devDependencies.typescript).toMatch(/^\^7\./);
		expect(manifest.devDependencies).not.toHaveProperty('@typescript/native');

		const installed = Object.entries<{ version: string }>(lock.packages).filter(([path]) =>
			/node_modules\/(typescript|@typescript\/(native|typescript6))$/.test(path)
		);
		expect(installed.map(([path]) => path)).toEqual(['node_modules/typescript']);
		expect(installed[0]![1].version).toMatch(/^7\./);
	});

	it('runs svelte-check without the --tsgo bridge', () => {
		expect(manifest.scripts.check).toContain('svelte-check');
		expect(manifest.scripts.check).not.toContain('--tsgo');
		expect(manifest.scripts['check:watch']).not.toContain('--tsgo');
	});

	it('generates the API types without the TypeScript compiler', () => {
		expect(manifest.devDependencies).not.toHaveProperty('openapi-typescript');
		expect(manifest.devDependencies).not.toHaveProperty('openapi-zod-client');
	});
});

describe('the service worker, which has no Svelte files', () => {
	it('is type checked by tsc, which is TypeScript 7 here', () => {
		expect(manifest.scripts.check).toContain('tsc --noEmit -p ./src/service-worker/tsconfig.json');
	});
});

describe('the Svelte content mapper', () => {
	const config = (file: string) => JSON.parse(readFileSync(file, 'utf8'));

	// oxlint-tsgolint cannot load content mappers and skips every type-aware rule if it meets one
	it('is declared for svelte-check only, not in the tsconfig oxlint reads', () => {
		expect(config('tsconfig.json')).not.toHaveProperty('contentMappers');
		expect(config('tsconfig.svelte-check.json')).toMatchObject({
			extends: './tsconfig.json',
			contentMappers: [{ package: '@sveltejs/ts-content-mapper' }]
		});
		for (const name of ['check', 'check:watch']) {
			expect(manifest.scripts[name]).toContain('--tsconfig ./tsconfig.svelte-check.json');
		}
	});
});

describe('Storybook prop documentation', () => {
	// Storybook takes the tsconfig nearest to a component; without the mapper it documents no props
	it('finds the content mapper in a tsconfig that holds only Svelte files', () => {
		const components = JSON.parse(readFileSync('src/lib/components/tsconfig.json', 'utf8'));
		expect(components).toEqual({
			extends: '../../../tsconfig.json',
			contentMappers: [{ package: '@sveltejs/ts-content-mapper' }],
			include: ['./**/*.svelte']
		});
	});
});

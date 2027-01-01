import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const manifest = JSON.parse(readFileSync('package.json', 'utf8'));

describe('type checking runs on TypeScript 7', () => {
	it('installs TypeScript 7 as the compiler, with TypeScript 6 only as the API library', () => {
		expect(manifest.devDependencies['@typescript/native']).toMatch(/^npm:typescript@\^7\./);
		expect(manifest.devDependencies.typescript).toMatch(/^npm:@typescript\/typescript6@/);
	});

	it('passes --tsgo to every svelte-check run', () => {
		for (const name of ['check', 'check:watch']) {
			const runs = manifest.scripts[name]
				.split('&&')
				.filter((s: string) => s.includes('svelte-check'));
			expect(runs.length).toBeGreaterThan(0);
			for (const run of runs) expect(run).toContain('--tsgo');
		}
	});

	it('generates the API types without the TypeScript compiler', () => {
		expect(manifest.devDependencies).not.toHaveProperty('openapi-typescript');
	});
});

describe('the service worker, which has no Svelte files', () => {
	it('is type checked by tsc, which is TypeScript 7 here', () => {
		expect(manifest.scripts.check).toContain('tsc --noEmit -p ./src/service-worker/tsconfig.json');
	});
});

import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** TypeScript 7 has no compiler API under the bare specifier: its API lives in subpaths (`/sync`, `/ast`). */
const OLD_API = /(?:\bfrom|\bimport|\brequire\s*\()\s*\(?\s*['"]typescript(?:\/lib\/[^'"]*)?['"]/;

const ROOT = join(import.meta.dirname, '../../..');

describe('the old TypeScript compiler API', () => {
	it('is imported by no source file', () => {
		const files = globSync(
			['{src,scripts,tests}/**/*.{ts,mts,cts,js,mjs,cjs,svelte}', '*.{ts,js,mjs,cjs}'],
			{ cwd: ROOT }
		);
		expect(files.length).toBeGreaterThan(1000);
		expect(files.filter((f) => OLD_API.test(readFileSync(join(ROOT, f), 'utf8')))).toEqual([]);
	});

	it('is recognised in every import form, and the TypeScript 7 subpaths are not it', () => {
		const old = ['type', 'script'].join('');
		for (const planted of [
			`import ts from '${old}';`,
			`import * as ts from "${old}";`,
			`await import('${old}')`,
			`require('${old}')`,
			`/** @param {import('${old}').Node} n */`,
			`import ts from '${old}/lib/${old}.js';`
		]) {
			expect(OLD_API.test(planted), planted).toBe(true);
		}
		expect(OLD_API.test(`import { API } from '${old}/sync';`)).toBe(false);
		expect(OLD_API.test(`import { API } from '@${old}/native/sync';`)).toBe(false);
	});
});

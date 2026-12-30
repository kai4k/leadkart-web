import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

// A rule that names one file stops checking anything when that file is renamed.
const config = createRequire(import.meta.url)('../../../.dependency-cruiser.cjs');

const named = (config.forbidden as { from?: object; to?: object }[])
	.flatMap((rule) => [rule.from, rule.to])
	.flatMap((side) => Object.values(side ?? {}).flat())
	.filter((p): p is string => typeof p === 'string')
	.map((p) => /^\^?(src\/[\w\-/]+)\\\.(ts|svelte)\$$/.exec(p))
	.filter((m) => m !== null)
	.map((m) => `${m[1]}.${m[2]}`);

describe('dependency-cruiser rules', () => {
	it('name only files that exist', () => {
		expect(named.length).toBeGreaterThan(0);
		expect(named.filter((file) => !existsSync(file))).toEqual([]);
	});
});

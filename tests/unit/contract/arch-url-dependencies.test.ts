import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findUrlDependencyViolations } from '../../../scripts/arch/check-url-dependencies.mjs';

const read = (rel: string) => readFileSync(new URL(`../../../${rel}`, import.meta.url), 'utf8');
const list = JSON.parse(read('scripts/arch/allowlists/url-dependencies.json')) as Record<
	string,
	{ spec: string; resolved: string; integrity: string; why: string }
>;

describe('the real URL-dependency list', () => {
	// the ceiling lives here, not in the JSON: adding a package outside the registry is a reviewed change of this line
	it('holds exactly xlsx (SheetJS publishes it on its own CDN only)', () => {
		expect(Object.keys(list)).toEqual(['xlsx']);
	});

	it('says why for every entry', () => {
		for (const [name, entry] of Object.entries(list))
			expect(entry.why.trim().length, name).toBeGreaterThan(0);
	});

	it('is satisfied by the real package.json and package-lock.json', () => {
		expect(
			findUrlDependencyViolations(read('package.json'), read('package-lock.json'), list)
		).toEqual([]);
	});
});

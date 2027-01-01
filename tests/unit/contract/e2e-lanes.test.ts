/**
 * tests/e2e/lanes.ts is the one list of which spec runs in which project (playwright.config.ts). A spec
 * missing from all three lanes, listed in two, or listed but no longer on disk would be silently skipped —
 * a lane list that does not cover the directory turns a whole file's tests off without failing anything.
 * These pin that the three lanes partition tests/e2e/*.spec.ts exactly, perf by pattern.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
	BFF_SPECS,
	JOURNEY_SPECS,
	PERF_SPEC_PATTERN,
	RENDER_SPECS,
	laneMatch
} from '../../e2e/lanes.ts';

const ROOT = process.cwd();
const E2E = join(ROOT, 'tests/e2e');

const onDisk = (readdirSync(E2E) as string[])
	.filter((f) => f.endsWith('.spec.ts'))
	.map((f) => f.slice(0, -'.spec.ts'.length))
	.sort();

const LANES = { JOURNEY_SPECS, RENDER_SPECS, BFF_SPECS } as const;
const listed: string[] = [...JOURNEY_SPECS, ...RENDER_SPECS, ...BFF_SPECS];

describe('the e2e lanes partition tests/e2e', () => {
	it('found the specs', () => {
		expect(onDisk.length).toBeGreaterThan(100);
	});

	it('every spec on disk is in exactly one lane (or is a perf bench)', () => {
		const unlaned = onDisk.filter(
			(name) => !listed.includes(name) && !PERF_SPEC_PATTERN.test(`${name}.spec.ts`)
		);
		expect(unlaned, 'spec in no lane: it runs in no project').toEqual([]);
	});

	it('no name is in two lanes (the second project would rerun, or shadow, the first)', () => {
		const seen = new Set<string>();
		const twice = listed.filter((name) => !seen.add(name));
		expect(twice, 'name in two lanes').toEqual([]);
	});

	it.each(Object.entries(LANES))('%s names only specs that exist', (_lane, names) => {
		const absent = names.filter((name) => !onDisk.includes(name));
		expect(absent, 'listed but not on disk: Playwright would match nothing').toEqual([]);
	});

	it('no lane spec is also a perf bench (it would run in the timing project too)', () => {
		const both = listed.filter((name) => PERF_SPEC_PATTERN.test(`${name}.spec.ts`));
		expect(both).toEqual([]);
	});

	it('laneMatch builds the Playwright testMatch for a lane', () => {
		expect(laneMatch(['leads'])).toEqual(['**/leads.spec.ts']);
	});

	// The projects are what enforce the lanes; a lane list wired into no project is a list nothing reads.
	it('playwright.config.ts wires all three lanes and the perf pattern', () => {
		const config = readFileSync(join(ROOT, 'playwright.config.ts'), 'utf8');
		for (const lane of ['JOURNEY_SPECS', 'RENDER_SPECS', 'BFF_SPECS'])
			expect(config).toContain(`laneMatch(${lane})`);
		expect(config).toContain('PERF_SPEC_PATTERN');
		// the old blanket ignore let every non-perf spec run cross-browser: the journey lane replaced it
		expect(config).not.toContain('testIgnore: /[.]perf[.]spec[.]ts$/');
	});
});

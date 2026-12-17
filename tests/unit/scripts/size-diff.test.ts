import { describe, expect, it } from 'vitest';
import { compareReports, renderMarkdown, SIZE_DIFF_MARKER } from '../../../scripts/size/diff.mjs';

/** A size report (`npm run size:report`) holding only the areas a test names, gzip bytes each. */
const report = (areas: Record<string, number>) => ({
	areas: Object.fromEntries(
		Object.entries(areas).map(([key, gzip]) => [key, { label: `${key} label`, gzip }])
	)
});

const levelOf = (base: number | null, pr: number | null) => {
	const b: Record<string, number> = base === null ? {} : { a: base };
	const p: Record<string, number> = pr === null ? {} : { a: pr };
	return compareReports(report(b), report(p)).rows.find((r) => r.area === 'a')?.level;
};

describe('size diff: per area, against the base branch', () => {
	it('an area within +5% is ok', () => {
		expect(levelOf(100_000, 105_000)).toBe('ok');
		expect(levelOf(100_000, 90_000)).toBe('ok');
	});

	it('marks growth above +5% as grew, never as a failure', () => {
		expect(levelOf(100_000, 105_001)).toBe('grew');
		expect(levelOf(50_000, 500_000)).toBe('grew');
	});

	it('marks growth above +10 kB as grew even under +5% (a large area)', () => {
		expect(levelOf(1_000_000, 1_010_000)).toBe('ok');
		expect(levelOf(1_000_000, 1_010_001)).toBe('grew');
	});

	it('a new area is marked grew (it has no percentage)', () => {
		expect(levelOf(null, 2_000)).toBe('grew');
		const row = compareReports(report({}), report({ a: 2_000 })).rows[0]!;
		expect(row).toMatchObject({ base: null, pr: 2_000, delta: 2_000, pct: null });
	});

	it('a removed area is ok and listed', () => {
		const row = compareReports(report({ a: 2_000 }), report({})).rows[0]!;
		expect(row).toMatchObject({ area: 'a', base: 2_000, pr: null, delta: -2_000, level: 'ok' });
	});

	it('an area of zero bytes that grows is judged as new', () => {
		expect(levelOf(0, 500)).toBe('grew');
	});

	it('the result says whether any area grew; there is no failing verdict', () => {
		const grown = compareReports(
			report({ a: 10_000, b: 10_000 }),
			report({ a: 10_000, b: 90_000 })
		);
		expect(grown.grew).toBe(true);
		expect(grown).not.toHaveProperty('failed');
		expect(compareReports(report({ a: 100 }), report({ a: 100 })).grew).toBe(false);
	});

	it('lists the PR’s areas in its order, then the areas it removed', () => {
		const rows = compareReports(report({ x: 1, a: 1 }), report({ b: 1, a: 1 })).rows;
		expect(rows.map((r) => r.area)).toEqual(['b', 'a', 'x']);
	});
});

describe('size diff: the PR comment', () => {
	it('starts with the sticky marker and tabulates base, PR and the deltas in kB and %', () => {
		const md = renderMarkdown(
			compareReports(report({ a: 100_000 }), report({ a: 112_000 })),
			'main'
		);
		expect(md.startsWith(SIZE_DIFF_MARKER)).toBe(true);
		expect(md).toContain('| Area | main (kB) | PR (kB) | Δ kB | Δ % | Result |');
		expect(md).toContain('| a label | 100.00 | 112.00 | +12.00 | +12.0% | grew |');
	});

	it('says sizes are reported, never capped, and names no approval label', () => {
		const md = renderMarkdown(
			compareReports(report({ a: 100_000 }), report({ a: 120_000 })),
			'main'
		);
		expect(md).toContain('grew');
		expect(md).toMatch(/never capped/);
		expect(md).not.toMatch(/size-approved|approv/i);
	});

	it('marks a new and a removed area instead of a percentage', () => {
		const md = renderMarkdown(
			compareReports(report({ old: 1_000 }), report({ new: 1_000 })),
			'main'
		);
		expect(md).toContain('| new label | — | 1.00 | +1.00 | new | grew |');
		expect(md).toContain('| old label | 1.00 | — | -1.00 | removed | ok |');
	});
});

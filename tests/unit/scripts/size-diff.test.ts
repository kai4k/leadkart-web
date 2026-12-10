import { describe, expect, it } from 'vitest';
import {
	compareReports,
	FAIL_BYTES,
	NOISE_AREA_BYTES,
	NOISE_DELTA_BYTES,
	renderMarkdown,
	SIZE_DIFF_MARKER
} from '../../../scripts/size/diff.mjs';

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

	it('warns above +5% and up to +10%', () => {
		expect(levelOf(100_000, 105_001)).toBe('warn');
		expect(levelOf(50_000, 55_000)).toBe('warn');
	});

	it('fails above +10%', () => {
		expect(levelOf(50_000, 55_001)).toBe('fail');
	});

	it('noise floor: an area under 20 kB does not fail +10% on a change under 1 kB (it warns)', () => {
		expect(levelOf(9_000, 9_000 + NOISE_DELTA_BYTES - 1)).toBe('warn');
		expect(levelOf(9_000, 9_000 + NOISE_DELTA_BYTES)).toBe('fail');
		expect(NOISE_AREA_BYTES).toBe(20_000);
		expect(NOISE_DELTA_BYTES).toBe(1_000);
	});

	it('noise floor: +0.9 kB on a 4 kB area (+22.5%) warns and the PR passes without the label', () => {
		const base = { areas: { a: { label: 'a', gzip: 4_000 } } };
		const pr = { areas: { a: { label: 'a', gzip: 4_900 } } };
		expect(compareReports(base, pr)).toMatchObject({ status: 'warn', failed: false });
	});

	it('fails above +10 kB even under +10% (a large area)', () => {
		expect(levelOf(500_000, 500_000 + FAIL_BYTES)).toBe('ok');
		expect(levelOf(500_000, 500_000 + FAIL_BYTES + 1)).toBe('fail');
	});

	it('a new area warns, and fails only above +10 kB (it has no percentage)', () => {
		expect(levelOf(null, FAIL_BYTES)).toBe('warn');
		expect(levelOf(null, FAIL_BYTES + 1)).toBe('fail');
		const row = compareReports(report({}), report({ a: 2_000 })).rows[0]!;
		expect(row).toMatchObject({ base: null, pr: 2_000, delta: 2_000, pct: null });
	});

	it('a removed area is ok and listed', () => {
		const row = compareReports(report({ a: 2_000 }), report({})).rows[0]!;
		expect(row).toMatchObject({ area: 'a', base: 2_000, pr: null, delta: -2_000, level: 'ok' });
	});

	it('an area of zero bytes that grows is judged as new', () => {
		expect(levelOf(0, 500)).toBe('warn');
	});

	it('the result fails when one area fails, unless the PR carries the approval', () => {
		const base = report({ a: 10_000, b: 10_000 });
		const pr = report({ a: 10_000, b: 12_000 });
		expect(compareReports(base, pr)).toMatchObject({ status: 'fail', failed: true });
		expect(compareReports(base, pr, { approved: true })).toMatchObject({
			status: 'approved',
			failed: false
		});
	});

	it('the result is a warning when the worst area warns, and ok when none moves', () => {
		expect(compareReports(report({ a: 100 }), report({ a: 106 })).status).toBe('warn');
		expect(compareReports(report({ a: 100 }), report({ a: 100 })).status).toBe('ok');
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
		expect(md).toContain('| a label | 100.00 | 112.00 | +12.00 | +12.0% | fail |');
	});

	it('names the approval label when the PR fails, and the approval when it carries it', () => {
		const base = report({ a: 100_000 });
		const pr = report({ a: 120_000 });
		expect(renderMarkdown(compareReports(base, pr), 'main')).toContain('`size-approved`');
		expect(renderMarkdown(compareReports(base, pr, { approved: true }), 'main')).toMatch(
			/approved/i
		);
	});

	it('marks a new and a removed area instead of a percentage', () => {
		const md = renderMarkdown(
			compareReports(report({ old: 1_000 }), report({ new: 1_000 })),
			'main'
		);
		expect(md).toContain('| new label | — | 1.00 | +1.00 | new | warn |');
		expect(md).toContain('| old label | 1.00 | — | -1.00 | removed | ok |');
	});
});

import { describe, expect, it } from 'vitest';
import { judgeRuns } from '../../../scripts/size/lighthouse-budgets.mjs';

const run = (lcp: number, cls = 0, tbt = 0, path = '/home') => ({ path, lcp, cls, tbt });

describe('Lighthouse budgets', () => {
	it('passes a route whose median run is within every limit', () => {
		const verdict = judgeRuns([run(2500, 0.1, 200), run(9000, 0.9, 900), run(100)]);
		expect(verdict.errors).toEqual([]);
		expect(verdict.warnings).toEqual([]);
	});

	it('fails LCP and CLS and only warns on TBT, per route', () => {
		const slow = run(2501, 0.101, 201, '/leads/all');
		const verdict = judgeRuns([slow, slow, slow, run(100), run(100), run(100)]);
		expect(verdict.errors).toEqual([
			'/leads/all: largest-contentful-paint 2501.000 is above 2500',
			'/leads/all: cumulative-layout-shift 0.101 is above 0.1'
		]);
		expect(verdict.warnings).toEqual(['/leads/all: total-blocking-time 201.000 is above 200']);
		expect(verdict.summary).toContain('/home');
		expect(verdict.summary).toContain('LCP 2501 ms  CLS 0.101  TBT 201 ms  (median of 3)');
	});

	it('refuses to judge no runs', () => {
		expect(() => judgeRuns([])).toThrow(/no Lighthouse runs/);
	});
});

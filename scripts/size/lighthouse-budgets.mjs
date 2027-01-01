/**
 * The limits Lighthouse holds the key routes to (docs/performance/size-budget-policy.md): LCP and CLS are the Core Web
 * Vitals thresholds (web.dev) and fail the run; TBT, the lab proxy for INP, warns above Lighthouse's own "good" mark.
 */
/** @type {{ metric: 'lcp' | 'cls' | 'tbt', audit: string, max: number, level: 'errors' | 'warnings' }[]} */
const BUDGETS = [
	{ metric: 'lcp', audit: 'largest-contentful-paint', max: 2500, level: 'errors' },
	{ metric: 'cls', audit: 'cumulative-layout-shift', max: 0.1, level: 'errors' },
	{ metric: 'tbt', audit: 'total-blocking-time', max: 200, level: 'warnings' }
];

/** @param {number[]} values */
const median = (values) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];

/**
 * Judges the median run of each route.
 * @param {{ path: string, lcp: number, cls: number, tbt: number }[]} runs
 * @returns {{ errors: string[], warnings: string[], summary: string }}
 */
export function judgeRuns(runs) {
	if (runs.length === 0) throw new Error('no Lighthouse runs to judge');
	/** @type {{ errors: string[], warnings: string[] }} */
	const verdict = { errors: [], warnings: [] };
	const lines = [];
	for (const path of [...new Set(runs.map((r) => r.path))].sort()) {
		const of = runs.filter((r) => r.path === path);
		const mid = Object.fromEntries(
			BUDGETS.map((b) => [b.metric, median(of.map((r) => r[b.metric]))])
		);
		for (const { metric, audit, max, level } of BUDGETS) {
			if (mid[metric] > max)
				verdict[level].push(`${path}: ${audit} ${mid[metric].toFixed(3)} is above ${max}`);
		}
		lines.push(
			`  ${path.padEnd(12)} LCP ${mid.lcp.toFixed(0)} ms  CLS ${mid.cls.toFixed(3)}  TBT ${mid.tbt.toFixed(0)} ms  (median of ${of.length})`
		);
	}
	return { ...verdict, summary: lines.join('\n') };
}

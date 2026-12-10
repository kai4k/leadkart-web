/**
 * The per-PR size diff (docs/performance/size-budget-policy.md): each area of the PR's size report against the base
 * branch's. Pure: `scripts/size-diff.mjs` reads the reports and posts nothing.
 *
 *   ok    within +5%
 *   warn  above +5% (Codecov's default warning), or a new area
 *   fail  above +10% or above +10 kB (monosize's default), a new area above +10 kB; the PR fails unless it carries
 *         the owner's `size-approved` label
 * Noise floor (owner 2026-12-10): an area under 20 kB does not fail the +10% rule on a change under 1 kB (it warns);
 * the +10 kB rule and the label still apply.
 */

const WARN_PCT = 5;
const FAIL_PCT = 10;
/** 10 kB, in bytes (kB = 1000 bytes, as the report's). */
export const FAIL_BYTES = 10_000;
/** The noise floor (bytes): an area under this size fails +10% only from a change of NOISE_DELTA_BYTES up. */
export const NOISE_AREA_BYTES = 20_000;
/** The noise floor's smallest change that can fail +10% (bytes). */
export const NOISE_DELTA_BYTES = 1_000;
/** The first line of the PR comment: CI finds its own comment by it and updates it (one sticky comment). */
/** .github/workflows/_size.yml finds its sticky comment by this marker (the workflow repeats it). */
export const SIZE_DIFF_MARKER = '<!-- size-diff -->';
/** The owner's approval label (the workflows repeat it: _size.yml, size-approved.yml). */
const APPROVAL_LABEL = 'size-approved';

/**
 * @typedef {{ areas: Record<string, { label: string, gzip: number }> }} SizeReport
 * @typedef {'ok' | 'warn' | 'fail'} Level
 * @typedef {{ area: string, label: string, base: number | null, pr: number | null, delta: number,
 *   pct: number | null, level: Level }} Row
 * @typedef {Level | 'approved'} Status
 * @typedef {{ rows: Row[], status: Status, failed: boolean }} Comparison
 */

/**
 * @param {number | null} base
 * @param {number} delta
 * @returns {Level}
 */
function levelOf(base, delta) {
	if (delta > FAIL_BYTES) return 'fail';
	// a new area (or one that was empty) has no percentage: only the absolute rule judges it
	if (!base) return delta > 0 ? 'warn' : 'ok';
	const pct = (delta / base) * 100;
	const noise = base < NOISE_AREA_BYTES && delta < NOISE_DELTA_BYTES;
	if (pct > FAIL_PCT && !noise) return 'fail';
	return pct > WARN_PCT ? 'warn' : 'ok';
}

/** @type {Record<Level, number>} */
const RANK = { ok: 0, warn: 1, fail: 2 };

/**
 * Compares two size reports (`{ areas: { [key]: { label, gzip } } }`). Rows follow the PR's areas, then the areas it
 * removed. `failed` is true only when an area fails and the PR is not approved.
 * @param {SizeReport} base
 * @param {SizeReport} pr
 * @param {{ approved?: boolean }} [options]
 * @returns {Comparison}
 */
export function compareReports(base, pr, { approved = false } = {}) {
	const keys = [
		...Object.keys(pr.areas),
		...Object.keys(base.areas).filter((k) => !(k in pr.areas))
	];
	/** @type {Row[]} */
	const rows = keys.map((area) => {
		/** @type {Row['base']} */
		const b = base.areas[area]?.gzip ?? null;
		/** @type {Row['pr']} */
		const p = pr.areas[area]?.gzip ?? null;
		const delta = (p ?? 0) - (b ?? 0);
		return {
			area,
			label: pr.areas[area]?.label ?? base.areas[area]?.label ?? area,
			base: b,
			pr: p,
			delta,
			pct: b ? (delta / b) * 100 : null,
			level: p === null ? 'ok' : levelOf(b, delta)
		};
	});
	const worst = rows.reduce(
		(w, r) => (RANK[r.level] > RANK[w] ? r.level : w),
		/** @type {Level} */ ('ok')
	);
	/** @type {Status} */
	const status = worst === 'fail' && approved ? 'approved' : worst;
	return { rows, status, failed: status === 'fail' };
}

/** @param {number} bytes */
const kB = (bytes) => (bytes / 1000).toFixed(2);
/**
 * @param {string} s
 * @param {number} n
 */
const signed = (s, n) => (n > 0 ? `+${s}` : s);

/** @param {Row} row */
function pctCell(row) {
	if (row.pr === null) return 'removed';
	if (row.pct === null) return 'new';
	return `${signed(row.pct.toFixed(1), row.pct)}%`;
}

/** @type {Record<Status, string>} */
const HEADLINE = {
	ok: 'No area grew past +5%.',
	warn: 'An area grew past +5% (a warning: no action needed if it is expected).',
	fail: `An area grew past +10% or +10 kB: this fails until the owner adds the \`${APPROVAL_LABEL}\` label.`,
	approved: `An area grew past +10% or +10 kB, approved by the owner (\`${APPROVAL_LABEL}\`).`
};

/**
 * The PR comment: the marker, a headline and the table (area, base, PR, Δ kB, Δ %, level).
 * @param {Comparison} result
 * @param {string} baseRef
 */
export function renderMarkdown(result, baseRef) {
	const lines = [
		SIZE_DIFF_MARKER,
		`### Bundle size against \`${baseRef}\` (gzip)`,
		'',
		HEADLINE[result.status],
		'',
		`| Area | ${baseRef} (kB) | PR (kB) | Δ kB | Δ % | Result |`,
		'| --- | ---: | ---: | ---: | ---: | --- |',
		...result.rows.map(
			(r) =>
				`| ${r.label} | ${r.base === null ? '—' : kB(r.base)} | ${r.pr === null ? '—' : kB(r.pr)} | ${signed(kB(r.delta), r.delta)} | ${pctCell(r)} | ${r.level} |`
		),
		'',
		`Warn above +${WARN_PCT}%; fail above +${FAIL_PCT}% or +${FAIL_BYTES / 1000} kB (an area under ${NOISE_AREA_BYTES / 1000} kB fails +${FAIL_PCT}% only from +${NOISE_DELTA_BYTES / 1000} kB). The critical path has its own hard cap (\`npm run size:critical\`). Policy: docs/performance/size-budget-policy.md.`
	];
	return `${lines.join('\n')}\n`;
}

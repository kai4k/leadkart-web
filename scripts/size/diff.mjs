/**
 * The per-PR size diff (docs/performance/size-budget-policy.md): each area of the PR's size report against the base
 * branch's. Report only (owner 2026-12-17): nothing here fails a PR. Pure: `scripts/size-diff.mjs` reads the reports
 * and posts nothing.
 *
 *   ok    within +5%, and under +10 kB
 *   grew  above +5% or +10 kB, or a new area: a marker for the reader, not a verdict
 */

const GREW_PCT = 5;
/** 10 kB, in bytes (kB = 1000 bytes, as the report's). */
const GREW_BYTES = 10_000;
/** The first line of the PR comment: CI finds its own comment by it and updates it (one sticky comment). */
/** .github/workflows/_size.yml finds its sticky comment by this marker (the workflow repeats it). */
export const SIZE_DIFF_MARKER = '<!-- size-diff -->';

/**
 * @typedef {{ areas: Record<string, { label: string, gzip: number }> }} SizeReport
 * @typedef {'ok' | 'grew'} Level
 * @typedef {{ area: string, label: string, base: number | null, pr: number | null, delta: number,
 *   pct: number | null, level: Level }} Row
 * @typedef {{ rows: Row[], grew: boolean }} Comparison
 */

/**
 * @param {number | null} base
 * @param {number} delta
 * @returns {Level}
 */
function levelOf(base, delta) {
	if (delta > GREW_BYTES) return 'grew';
	// a new area (or one that was empty) has no percentage: any growth marks it
	if (!base) return delta > 0 ? 'grew' : 'ok';
	return (delta / base) * 100 > GREW_PCT ? 'grew' : 'ok';
}

/**
 * Compares two size reports (`{ areas: { [key]: { label, gzip } } }`). Rows follow the PR's areas, then the areas it
 * removed.
 * @param {SizeReport} base
 * @param {SizeReport} pr
 * @returns {Comparison}
 */
export function compareReports(base, pr) {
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
	return { rows, grew: rows.some((r) => r.level === 'grew') };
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

/**
 * The PR comment: the marker, a headline and the table (area, base, PR, Δ kB, Δ %, marker).
 * @param {Comparison} result
 * @param {string} baseRef
 */
export function renderMarkdown(result, baseRef) {
	const lines = [
		SIZE_DIFF_MARKER,
		`### Bundle size against \`${baseRef}\` (gzip)`,
		'',
		result.grew
			? `An area grew past +${GREW_PCT}% or +${GREW_BYTES / 1000} kB (marked \`grew\`). Sizes are reported, never capped.`
			: `No area grew past +${GREW_PCT}% or +${GREW_BYTES / 1000} kB. Sizes are reported, never capped.`,
		'',
		`| Area | ${baseRef} (kB) | PR (kB) | Δ kB | Δ % | Result |`,
		'| --- | ---: | ---: | ---: | ---: | --- |',
		...result.rows.map(
			(r) =>
				`| ${r.label} | ${r.base === null ? '—' : kB(r.base)} | ${r.pr === null ? '—' : kB(r.pr)} | ${signed(kB(r.delta), r.delta)} | ${pctCell(r)} | ${r.level} |`
		),
		'',
		"Report only: no size fails a PR. The key routes' first load is printed by `npm run size:critical`. Policy: docs/performance/size-budget-policy.md."
	];
	return `${lines.join('\n')}\n`;
}

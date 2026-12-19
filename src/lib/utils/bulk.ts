/**
 * What every bulk change shares (leads, medicines, dispatch): the key of one request for its command id, the toast
 * that says what changed and what was skipped, and which skipped rows stay ticked. Pure; each feature brings its own
 * words for Go's skip codes.
 */
import type { BulkSelection } from '#lib/hooks/use-bulk-selection.svelte.ts';

/** A row Go left alone, by its code; the id's field name is each endpoint's own. */
type Skip = { code: string };

/**
 * The key of one bulk request: the same ids (in any order) with the same fields are the same request; Go refuses one
 * id with two bodies, and wants a retry of the same body to carry the same id.
 */
export function bulkRequestKey(ids: readonly string[], fields: object = {}): string {
	return JSON.stringify([
		[...ids].sort(),
		Object.entries(fields).sort(([a], [b]) => (a < b ? -1 : 1))
	]);
}

/** "26 changed, 4 skipped": what a bulk change did; the skipped part is left out when none was. */
export function bulkSummary(changed: number, skipped: number, done = 'changed'): string {
	return skipped === 0 ? `${changed} ${done}` : `${changed} ${done}, ${skipped} skipped`;
}

/** The summary, and when some rows were skipped, how many for each reason. */
export function bulkToast<C extends string>(
	changed: number,
	skipped: readonly { code: C }[],
	reason: (code: C) => string,
	done?: string
): string {
	const counts = new Map<C, number>();
	for (const s of skipped) counts.set(s.code, (counts.get(s.code) ?? 0) + 1);
	const why = [...counts].map(([code, n]) => `${n} ${reason(code).toLowerCase()}`).join(', ');
	const summary = bulkSummary(changed, skipped.length, done);
	return why ? `${summary} (${why})` : summary;
}

/** Why a selection is too big to send, or nothing when it is fine: refused before a request is made. */
export function selectionLimitError(count: number, limit: number): string | undefined {
	return count > limit ? `Select up to ${limit} at a time` : undefined;
}

/**
 * After a bulk change the rows skipped for a reason the person can act on stay ticked, so they can see which ones and
 * try again; the ones already at the target (`unchanged`) are done and are not.
 */
export function keepSkipped<S extends Skip>(
	selection: BulkSelection<{ id: string }>,
	skipped: readonly S[],
	idOf: (skip: S) => string
): void {
	selection.clear();
	for (const s of skipped) if (s.code !== 'unchanged') selection.toggle(idOf(s));
}

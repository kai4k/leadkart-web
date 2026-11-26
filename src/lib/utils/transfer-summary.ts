/**
 * What a (possibly summed) bulk transfer did, for leads and tasks alike: counts, each skipped record by name with
 * why, and what still waits. Pure display text; no async, no DOM.
 */

export interface TransferSummary {
	message: string;
	variant: 'success' | 'warning';
	skipped: Array<{ name: string; why: string }>;
}

/** Go's skip codes (CRM: `lead_not_found`, `lead_moved`; Tasks: `work_item_not_found`, `work_item_terminal`). */
const SKIPPED_WHY: Readonly<Record<string, string>> = {
	lead_not_found: 'No longer in your scope.',
	work_item_not_found: 'No longer in your scope.',
	lead_moved: 'Moved to someone else since you picked it.',
	work_item_terminal: 'Already finished or cancelled.'
};

type Noun = { one: string; other: string };

/**
 * `idOf` reads a skipped entry's record id; `nameOf` turns the id into what the person saw on screen
 * (a lead's name, a task's title), falling back to the id itself.
 */
export function transferSummary<Skip extends { code: string }>(
	result: { assigned: number; skipped: Skip[]; remaining: number },
	noun: Noun,
	idOf: (skip: Skip) => string,
	nameOf: (id: string) => string
): TransferSummary {
	const skipped = result.skipped.map((s) => ({
		name: nameOf(idOf(s)),
		why: SKIPPED_WHY[s.code] ?? 'Could not be reassigned.'
	}));
	const count = (n: number) => `${n} ${n === 1 ? noun.one : noun.other}`;
	const parts = [`${count(result.assigned)} reassigned`];
	if (skipped.length > 0) parts.push(`${skipped.length} skipped`);
	if (result.remaining > 0) parts.push(`${result.remaining} still waiting`);
	return {
		message: parts.join(', '),
		variant: skipped.length > 0 || result.remaining > 0 ? 'warning' : 'success',
		skipped
	};
}

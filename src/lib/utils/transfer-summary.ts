/**
 * What a (possibly summed) bulk transfer did, for leads, tasks and a leaver's reports alike: counts, each skipped
 * record by name with why, and what still waits. Pure display text; no async, no DOM.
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

/** What differs between one transfer kind and another: the verb, and the reasons a record stayed where it was. */
export interface TransferWording {
	/** Past tense of what happened to a moved record. Default `reassigned`. */
	verb?: string;
	/** Skip code to reason; merged over the lead and task codes. */
	why?: Readonly<Record<string, string>>;
	/** For a code nobody mapped. Default `Could not be reassigned.` */
	fallbackWhy?: string;
}

/**
 * `idOf` reads a skipped entry's record id; `nameOf` turns the id into what the person saw on screen
 * (a lead's name, a task's title), falling back to the id itself.
 */
export function transferSummary<Skip extends { code: string }>(
	result: { assigned: number; skipped: Skip[]; remaining: number },
	noun: Noun,
	idOf: (skip: Skip) => string,
	nameOf: (id: string) => string,
	wording: TransferWording = {}
): TransferSummary {
	const { verb = 'reassigned', why = {}, fallbackWhy = 'Could not be reassigned.' } = wording;
	const skipped = result.skipped.map((s) => ({
		name: nameOf(idOf(s)),
		why: why[s.code] ?? SKIPPED_WHY[s.code] ?? fallbackWhy
	}));
	const count = (n: number) => `${n} ${n === 1 ? noun.one : noun.other}`;
	const parts = [`${count(result.assigned)} ${verb}`];
	if (skipped.length > 0) parts.push(`${skipped.length} skipped`);
	if (result.remaining > 0) parts.push(`${result.remaining} still waiting`);
	return {
		message: parts.join(', '),
		variant: skipped.length > 0 || result.remaining > 0 ? 'warning' : 'success',
		skipped
	};
}

/**
 * A run that stopped on an error after earlier batches had committed: say what moved, then why it stopped. The
 * caller re-reads, so the screen already shows the moved records.
 */
export function partialTransferSummary(
	moved: number,
	noun: Noun,
	reason: string,
	verb = 'reassigned'
): TransferSummary {
	return {
		message: `${moved} ${moved === 1 ? noun.one : noun.other} ${verb} before the transfer stopped (${reason})`,
		variant: 'warning',
		skipped: []
	};
}

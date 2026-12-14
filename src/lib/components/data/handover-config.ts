/**
 * What differs between one kind of handover and another (leads, tasks): the wording, the mutation, the picker and
 * how the answer reads. A feature supplies one of these; `HandoverDialog` is the only dialog. Components stay
 * feature-agnostic: the mutation and the picker arrive as factories, called while the dialog initialises.
 */
import type { ComboboxOption } from '#lib/components/form/Combobox.svelte';
import type { TransferSummary } from '#lib/utils/transfer-summary.ts';

/**
 * What to move: the named records, or everything of `from` (the leaver; for a book config, the earlier hand-over
 * whose records move, `HandoverSelection` `batch`).
 */
export type HandoverVars = { to: string; reason: string } & (
	{ ids: readonly string[]; from?: undefined } | { from: string; ids?: undefined }
);

/**
 * What the dialog hands over (LVR-M14): everything a leaver holds, the records ticked among theirs, or every record
 * one earlier hand-over moved (a book), whoever holds it now. `holders`: how many people hold the book's records on
 * screen now, so the dialog can say the move takes them from each.
 */
export type HandoverSelection =
	| { kind: 'member'; membershipId: string; name: string }
	| { kind: 'ids'; ids: readonly string[]; name: string }
	| { kind: 'batch'; batchId: string; holders: number };

/** A leaver's selection: the ticked records, or everything they hold when none is ticked. */
export function leaverSelection(
	membershipId: string,
	name: string,
	ids: readonly string[]
): HandoverSelection {
	return ids.length > 0 ? { kind: 'ids', ids, name } : { kind: 'member', membershipId, name };
}

/** The mutation's input for a selection. */
export function handoverVars(
	selection: HandoverSelection,
	values: { to: string; reason: string }
): HandoverVars {
	if (selection.kind === 'ids') return { ...values, ids: selection.ids };
	return {
		...values,
		from: selection.kind === 'member' ? selection.membershipId : selection.batchId
	};
}

interface HandoverMutation<Result> {
	mutateAsync: (vars: HandoverVars) => Promise<Result>;
	reset: () => void;
}

/** What `createMemberPicker()` returns. */
interface HandoverPicker {
	setQuery: (q: string) => void;
	options: ComboboxOption[];
	loading: boolean;
	failed: boolean;
	emptyState: string;
}

export interface HandoverConfig<Result, Row> {
	/** Singular and plural: `lead` / `leads`. */
	noun: { one: string; other: string };
	formId: string;
	/** A status code to the line shown for it (403, 404). */
	errorLines: Record<number, string>;
	useMutation: () => HandoverMutation<Result>;
	usePicker: () => HandoverPicker;
	/** The answer as text; each skipped record is named from the rows on screen. */
	summarise: (result: Result, rows: ReadonlyArray<Row>) => TransferSummary;
}

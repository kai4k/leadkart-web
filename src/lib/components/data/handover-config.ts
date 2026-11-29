/**
 * What differs between one kind of handover and another (leads, tasks): the wording, the mutation, the picker and
 * how the answer reads. A feature supplies one of these; `HandoverDialog` is the only dialog. Components stay
 * feature-agnostic: the mutation and the picker arrive as factories, called while the dialog initialises.
 */
import type { ComboboxOption } from '#lib/components/form/index.ts';
import type { TransferSummary } from '#lib/utils/transfer-summary.ts';

/** What to move: the named records, or everything of `from`. */
export type HandoverVars = { to: string; reason: string } & (
	| { ids: readonly string[]; from?: undefined }
	| { from: string; ids?: undefined }
);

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

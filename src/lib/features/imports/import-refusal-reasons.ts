/**
 * Go's bulk reasons (ADR 0080 and 0081: why a row is not imported) in words, for every place an import says so: the
 * wizard's Review and its file of rows not imported (a per-kind page, the team import), the whole workbook's result
 * and the Import inbox. One sentence per code (a keyed table), the field's label leading it; a code no table knows
 * still reads as a sentence, never as Go's text. A field is named by one resolver (`fieldLabel`): its column, the name
 * a sheet gives a field of Go's no column carries or a column carries under Go's own name, else "This value". Pure.
 */
import { KIND_ORDER, kindRoute, type WorkbookSheet } from './workbook/workbook-sheets.ts';

/**
 * The names a kind's fields go by: its columns (`key` → `label`), Go's names of fields no column carries (`labels`),
 * and the column that carries a field Go calls by another name (`cellOf`: Go's field → the column's key).
 */
export interface FieldNames {
	fields: readonly { key: string; label: string }[];
	labels?: Readonly<Record<string, string>>;
	cellOf?: Readonly<Record<string, string>>;
}

const own = <T>(table: Readonly<Record<string, T>> | undefined, key: string): T | undefined =>
	table && Object.hasOwn(table, key) ? table[key] : undefined;

/** A field as the person knows it: its column, the name the kind gives Go's field, the column carrying it. */
export function fieldLabel(names: FieldNames, field: string): string {
	const column = (key: string | undefined) => names.fields.find((f) => f.key === key)?.label;
	return (
		column(field) ?? own(names.labels, field) ?? column(own(names.cellOf, field)) ?? 'This value'
	);
}

/** A workbook sheet's names: its columns by member, and Go's fields (a column's own, without its format hint). */
export function sheetNames(sheet: Pick<WorkbookSheet, 'columns' | 'labels'>): Required<FieldNames> {
	const carried = sheet.columns.flatMap((c) => (c.field ? [c] : []));
	return {
		fields: sheet.columns.map((c) => ({ key: c.member, label: c.header })),
		// Expiry (YYYY-MM): Expiry
		labels: {
			...sheet.labels,
			...Object.fromEntries(carried.map((c) => [c.field, c.header.replace(/ \([^)]*\)$/, '')]))
		},
		cellOf: Object.fromEntries(carried.map((c) => [c.field, c.member]))
	};
}

/** Each shared code of the bulk contract as a sentence, the field's label leading it. */
const REASON_COPY: Readonly<Record<string, (label: string) => string>> = {
	required: (label) => `${label} is required.`,
	invalid: (label) => `${label} is not valid.`,
	too_long: (label) => `${label} is too long.`,
	invalid_characters: (label) => `${label} holds a character that cannot be saved.`,
	duplicate_in_import: (label) => `${label} appears more than once in the file.`,
	duplicate_in_workbook: () => 'This source key is on an earlier row: the first row is imported.',
	clashes_with: (label) => `${label} is already used by another record.`,
	waiting_for: (label) => `${label} names a record that is not imported yet.`,
	parent_dismissed: (label) => `${label} names a record that was dismissed from the Import inbox.`,
	not_whole: (label) => `${label} must be a whole number.`,
	not_imported: () => 'The import stopped before every part of this row was sent: import it again.',
	// a row of a kind the person may not import (decided here, never sent: Go would answer 403)
	not_permitted: () => 'Your role may not import this kind of record, so it was not sent.'
};

/** A code no table knows (a kind's own, a new one). */
const UNKNOWN_REASON = 'This row cannot be imported.';

/** Whether the importer has words for a reason code (a code it does not know reads as `UNKNOWN_REASON`). */
export const hasReasonCopy = (code: string): boolean => own(REASON_COPY, code) !== undefined;

/** One reason code of the field labelled `label`, as a sentence. */
export const reasonCopy = (code: string, label: string): string =>
	own(REASON_COPY, code)?.(label) ?? UNKNOWN_REASON;

/** A row of another kind a reason names: `products` and `P9`. */
interface Ref {
	kind: string;
	source_key: string;
}

/** How a kind's record is named in a sentence ("medicine"): its route's noun; a kind no sheet lands is a record. */
export const kindNoun = (kind: string): string => {
	const known = KIND_ORDER.find((k) => k === kind);
	return known ? kindRoute(known).noun : 'record';
};

/** A row's key as it reads: a row held without a usable key has none to show. */
export const keyText = (key: string): string => key || 'with no key';

/** The codes whose sentence names the row their reason links to, when Go names it (a keyed table). */
const REF_COPY: Readonly<Record<string, (ref: Ref) => string>> = {
	waiting_for: (ref) => `Waiting for ${kindNoun(ref.kind)} ${keyText(ref.source_key)}.`
};

/** One reason of a landed row (a workbook kind's, the Import inbox's) in words: a parent it waits for is named. */
export function landingReasonText(
	reason: { code: string; field?: string; ref?: Ref },
	names: FieldNames
): string {
	const linked = reason.ref ? own(REF_COPY, reason.code) : undefined;
	return linked && reason.ref
		? linked(reason.ref)
		: reasonCopy(reason.code, fieldLabel(names, reason.field ?? ''));
}

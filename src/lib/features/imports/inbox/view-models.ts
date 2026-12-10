/**
 * The Import inbox, drawn: which kinds each app's inbox holds, why a row is held (one sentence per reason code, a keyed
 * table, never a switch), the list row, the facts of an open row, and the form values and payload of an edit. Pure: no
 * DOM, no fetch, no stores. A field is named by its workbook column (`ROW_FIELDS`); Go's own text is never shown.
 */
import type { StatusRow } from '#lib/components/data/status-row.ts';
import type { BadgeVariant } from '#lib/components/ui/badge/index.ts';
import { formatDate } from '#lib/utils/format.ts';
import { fromDateOnly } from '#lib/utils/date-only.ts';
import { parseExpiryMonth } from '#lib/utils/expiry-month.ts';
import { ROW_FIELDS, fieldChoices, rowFields, type RowField, type RowInput } from './row-fields';
import type {
	InboxKind,
	InboxPayload,
	InboxReason,
	InboxRowDto,
	InboxRowSummaryDto,
	InboxStatus
} from './schemas';

/** The apps with an Import inbox: each holds the kinds its import permission lands. */
export type InboxApp = 'purchase' | 'stock' | 'payments';

export const INBOX_KINDS: Readonly<Record<InboxApp, readonly InboxKind[]>> = {
	purchase: ['suppliers'],
	stock: ['products', 'batches'],
	payments: ['customer_accounts', 'opening_bills']
};

/** The app whose inbox holds a kind (a waiting row of another kind opens in its own app). */
export const KIND_APP: Readonly<Record<InboxKind, InboxApp>> = {
	suppliers: 'purchase',
	products: 'stock',
	batches: 'stock',
	customer_accounts: 'payments',
	opening_bills: 'payments'
};

/** How a kind is named in a sentence ("Waiting for product P9") and as a label ("Product P9"). */
const KIND_NAMES: Readonly<Record<InboxKind, { one: string; label: string }>> = {
	suppliers: { one: 'supplier', label: 'Supplier' },
	products: { one: 'product', label: 'Product' },
	batches: { one: 'batch', label: 'Batch' },
	customer_accounts: { one: 'customer', label: 'Customer' },
	opening_bills: { one: 'open bill', label: 'Open bill' }
};

const isKind = (kind: string): kind is InboxKind => Object.hasOwn(KIND_NAMES, kind);
const humanise = (name: string): string => {
	const words = name.replaceAll('_', ' ');
	return words.charAt(0).toUpperCase() + words.slice(1);
};

/** A row's key as it reads: a row held without a usable key has none to show. */
const keyText = (key: string): string => key || 'with no key';

/** "Product P9". */
export const kindKey = (kind: InboxKind, key: string): string =>
	`${KIND_NAMES[kind].label} ${keyText(key)}`;

/** A member of a kind's row by its workbook column (any kind's when the row's kind does not list it). */
function fieldLabel(field: string, kind?: InboxKind): string {
	if (field === 'source_key') return 'Source key';
	const own = kind ? ROW_FIELDS[kind] : [];
	const found =
		own.find((f) => f.member === field) ??
		Object.values(ROW_FIELDS)
			.flat()
			.find((f) => f.member === field);
	return found?.label ?? humanise(field);
}

/** One reason's sentence; `whole` when it says the field itself (or needs none), else it is shown after the field. */
type ReasonCopy = { text: (r: InboxReason, field: string) => string; whole: boolean };

const REASON_COPY: Readonly<Record<string, ReasonCopy>> = {
	waiting_for: {
		text: (r) =>
			r.ref
				? `Waiting for ${isKind(r.ref.kind) ? KIND_NAMES[r.ref.kind].one : 'record'} ${r.ref.source_key}`
				: 'Waiting for the record it links to',
		whole: true
	},
	parent_dismissed: { text: () => 'Its parent was dismissed', whole: true },
	duplicate_in_workbook: { text: () => 'Duplicate in the workbook', whole: true },
	clashes_with: { text: () => 'Clashes with an existing record', whole: false },
	required: { text: (_r, f) => `${f} is missing`, whole: true },
	too_long: { text: (_r, f) => `${f} is too long`, whole: true },
	invalid: { text: (_r, f) => `${f} is not valid`, whole: true },
	invalid_characters: { text: (_r, f) => `${f} has characters that cannot be saved`, whole: true },
	not_whole: { text: (_r, f) => `${f} must be a whole number`, whole: true }
};

/** A code this table does not know (a kind's own): the field and the code, in words. */
const OTHER_REASON: ReasonCopy = {
	text: (r, f) =>
		r.field
			? `${f} cannot be used: ${r.code.replaceAll('_', ' ')}`
			: `Cannot be imported: ${r.code.replaceAll('_', ' ')}`,
	whole: true
};

const copyOf = (code: string): ReasonCopy =>
	(Object.hasOwn(REASON_COPY, code) && REASON_COPY[code]) || OTHER_REASON;

/** Why a row is held, in one sentence. */
export function reasonText(reason: InboxReason, kind?: InboxKind): string {
	return copyOf(reason.code).text(reason, fieldLabel(reason.field ?? '', kind));
}

/** Why a row is held, naming the field when the sentence does not ("SKU: Clashes with an existing record"). */
export function reasonLine(reason: InboxReason, kind?: InboxKind): string {
	const text = reasonText(reason, kind);
	return !copyOf(reason.code).whole && reason.field
		? `${fieldLabel(reason.field, kind)}: ${text}`
		: text;
}

/** Where a row stands: an open row waiting for its parent is Waiting, not To fix. */
export type RowState = 'open' | 'waiting' | 'resolved' | 'dismissed';

export const ROW_STATES: Readonly<Record<RowState, { label: string; variant: BadgeVariant }>> = {
	open: { label: 'To fix', variant: 'warning' },
	waiting: { label: 'Waiting', variant: 'info' },
	resolved: { label: 'Resolved', variant: 'success' },
	dismissed: { label: 'Dismissed', variant: 'neutral' }
};

export const rowState = (row: Pick<InboxRowSummaryDto, 'status' | 'waiting_for'>): RowState =>
	row.status === 'open' && row.waiting_for ? 'waiting' : row.status;

/** How a resolved row landed. */
export const RESOLVED_COPY: Readonly<
	Record<NonNullable<InboxRowSummaryDto['resolved_state']>, string>
> = {
	created: 'Imported',
	incomplete: 'Imported, with fields still to fill',
	already_there: 'Already imported before'
};

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

/** The record a row will be: its name, batch or bill number, else its kind and key. */
export function recordName(
	row: Pick<InboxRowSummaryDto, 'kind' | 'source_key' | 'payload'>
): string {
	const p = row.payload as Record<string, unknown>;
	return (
		text(p.name).trim() ||
		text(p.batch_number).trim() ||
		text(p.bill_number).trim() ||
		kindKey(row.kind, row.source_key)
	);
}

/** The line under a row's name: why it is held, how it landed, or why it was dismissed. */
function rowOutcome(row: InboxRowSummaryDto): string {
	if (row.status === 'resolved')
		return row.resolved_state ? RESOLVED_COPY[row.resolved_state] : 'Imported';
	if (row.status === 'dismissed')
		return row.dismiss_reason ? `Dismissed: ${row.dismiss_reason}` : 'Dismissed';
	const first = row.reasons[0];
	return first ? reasonLine(first, row.kind) : ROW_STATES.open.label;
}

/** One row of the inbox list. */
export function inboxRow(row: InboxRowSummaryDto): StatusRow {
	const state = ROW_STATES[rowState(row)];
	return {
		id: row.id,
		title: recordName(row),
		sub: rowOutcome(row),
		meta: `${kindKey(row.kind, row.source_key)} · ${formatDate(row.updated_at)}`,
		stateLabel: state.label,
		stateVariant: state.variant
	};
}

/** A row waiting for this one, as its link reads ("Batch B1 · Resolved"). */
export const childLabel = (child: InboxRowDto['waiting_children'][number]): string =>
	`${kindKey(child.kind, child.source_key)} · ${ROW_STATES[child.status].label}`;

/** What the list says when a status holds no row. */
export const INBOX_EMPTY: Readonly<Record<InboxStatus, { title: string; description: string }>> = {
	open: {
		title: 'Nothing to fix',
		description: 'Rows an import could not bring in wait here until they are fixed or dismissed.'
	},
	resolved: {
		title: 'Nothing resolved yet',
		description: 'Rows fixed here, or brought in with the row they waited for, are listed here.'
	},
	dismissed: {
		title: 'Nothing dismissed',
		description: 'Rows you dismiss stay here, with the reason you gave.'
	}
};

/** The status chips: To fix is the inbox itself (the chip that is on when no other is). */
export const STATUS_CHIPS: ReadonlyArray<{ value: Exclude<InboxStatus, 'open'>; label: string }> = [
	{ value: 'resolved', label: 'Resolved' },
	{ value: 'dismissed', label: 'Dismissed' }
];

export interface RowFact {
	label: string;
	value: string;
	mono?: boolean;
}

/** The filled cells of a row, by column, its source key first. */
export function rowFacts(row: Pick<InboxRowDto, 'kind' | 'source_key' | 'payload'>): RowFact[] {
	const p = row.payload as Record<string, unknown>;
	const cells = ROW_FIELDS[row.kind].map((f) => ({ label: f.label, value: text(p[f.member]) }));
	return [{ label: 'Source key', value: row.source_key, mono: true }, ...cells].filter(
		(f) => f.value.trim() !== ''
	);
}

/** The reason that names each field, for the field's own line in the edit form. */
export function fieldReasons(row: Pick<InboxRowDto, 'kind' | 'reasons'>): Record<string, string> {
	const byField: Record<string, string> = {};
	for (const r of row.reasons) if (r.field) byField[r.field] ??= reasonText(r, row.kind);
	return byField;
}

/** A held cell as its editor starts: its typed value, or empty with the cell kept when it does not read. */
interface HeldCell {
	value: string;
	/** the cell as the workbook had it, when it does not read as its input kind */
	unread?: string;
}

/** Letters only, lower case: how Go compares a chosen cell ("Opening difference", "opening-difference"). */
const choiceKey = (s: string): string => s.toLowerCase().replace(/[^\p{L}]/gu, '');

/** How each input kind reads a held cell (a keyed table): `undefined` when the cell is not that kind's. */
const READ_CELL: Readonly<Record<RowInput, (cell: string, field: RowField) => string | undefined>> =
	{
		text: (cell) => cell,
		whole: (cell) => cell,
		money: (cell) => cell,
		month: (cell) => parseExpiryMonth(cell),
		date: (cell) => (fromDateOnly(cell.trim()) ? cell.trim() : undefined),
		choice: (cell, field) => fieldChoices(field).find((c) => choiceKey(c) === choiceKey(cell)),
		yesno: (cell, field) => fieldChoices(field).find((c) => choiceKey(c) === choiceKey(cell))
	};

function heldCell(field: RowField, payload: Record<string, unknown>): HeldCell {
	const cell = text(payload[field.member]);
	if (cell.trim() === '') return { value: '' };
	const value = READ_CELL[field.input](cell, field);
	return value === undefined ? { value: '', unread: cell } : { value };
}

const heldCells = (row: Pick<InboxRowDto, 'kind' | 'source_key' | 'payload'>) =>
	rowFields(row).map((f) => [f, heldCell(f, row.payload as Record<string, unknown>)] as const);

/**
 * The edit form's values: every editable member as its editor starts. A month reads as Go's `YYYY-MM`, a choice as the
 * workbook's word; a cell that does not read as its kind starts empty (`unreadCells` keeps it for the hint).
 */
export function editValues(
	row: Pick<InboxRowDto, 'kind' | 'source_key' | 'payload'>
): InboxPayload {
	return Object.fromEntries(heldCells(row).map(([f, held]) => [f.member, held.value]));
}

/** The held cells that did not read as their kind, by member: shown in their field's hint, so nothing Go read is hidden. */
export function unreadCells(
	row: Pick<InboxRowDto, 'kind' | 'source_key' | 'payload'>
): Record<string, string> {
	return Object.fromEntries(
		heldCells(row).flatMap(([f, held]) =>
			held.unread === undefined ? [] : [[f.member, held.unread]]
		)
	);
}

/** How an input kind writes its edited cell back, where Go reads it other than as typed. */
const WRITE_CELL: Partial<Record<RowInput, (value: string) => string | undefined>> = {
	month: (value) => parseExpiryMonth(value)
};

/**
 * What a retry sends: the whole row (Go replaces it), the edited cells over it, each as Go reads it (a month typed as
 * printed, `09/2027`, goes as `2027-09`). A cell that did not read and that the person left empty without typing into
 * (`typed` holds the members they did) goes back as the workbook had it, so Go judges that text again: "" would mean
 * no value (an optional date dropped, an Entry taken as Bill, a supplier kind defaulted). Emptied after typing, it is
 * an edit and goes empty. An existing key is always the row's own; a row held without one sends the key typed.
 */
export function retryPayload(
	row: Pick<InboxRowDto, 'kind' | 'source_key' | 'payload'>,
	values: InboxPayload,
	typed: ReadonlySet<string> = new Set()
): InboxPayload {
	const kept = Object.entries(row.payload as Record<string, unknown>).filter(
		(entry): entry is [string, string] => typeof entry[1] === 'string'
	);
	const unread = unreadCells(row);
	const edited = rowFields(row).flatMap((f): [string, string][] => {
		const value = values[f.member];
		if (value === undefined) return [];
		const held = unread[f.member];
		if (held !== undefined && value === '' && !typed.has(f.member)) return [[f.member, held]];
		return [[f.member, WRITE_CELL[f.input]?.(value) ?? value]];
	});
	const ownKey: InboxPayload = row.source_key === '' ? {} : { source_key: row.source_key };
	return { ...Object.fromEntries(kept), ...Object.fromEntries(edited), ...ownKey };
}

/** The reasons the edit sheet lists above its fields: those no field shows (none named, or a member not edited). */
export function sheetReasons(
	row: Pick<InboxRowDto, 'kind' | 'source_key' | 'reasons'>
): InboxReason[] {
	const edited = new Set(rowFields(row).map((f) => f.member));
	return row.reasons.filter((r) => !r.field || !edited.has(r.field));
}

/**
 * The import kind of one workbook sheet (`WORKBOOK_SHEETS`): every workbook kind is this one builder over its table
 * entry, never a branch on the kind. A row is the sheet's members as text, as the CLI sends them (Go parses every
 * value): the reader undoes Excel's formatting (`cells: 'values'`), and a row only drops what a typist adds by column
 * type (`₹` and grouping in money, a yes/no's case, a date-time's time, a month's day). A v1 sheet is taken by its
 * exact headers with no Columns step; any other file is matched by the fields' labels and aliases. The kind lands row
 * by row (`perRow`): Go judges each row (four states), holds a row still to fix in the app's Import inbox, and keys
 * every row by its source key, so a repeat of an earlier key is Go's to flag (`duplicate_in_workbook`).
 */
import { sendSheetChunk } from './workbook-land.ts';
import { planKinds } from './workbook-plan.ts';
import { takesOf } from '../import-request-bodies.ts';
import { legOf, pendingRoutes, rowFault, withAnswered, type MayImport } from './workbook-route.ts';
import { sheetNames } from '../import-refusal-reasons.ts';
import { TEMPLATES } from '../import-template-files.ts';
import type { DraftRow, ImportField, ImportKind, ValueMatch, ValueSet } from '../types.ts';
import {
	INFO_HEADERS,
	WORKBOOK_SHEETS,
	type CellType,
	type SheetColumn,
	type SheetRow,
	type V1SheetKey,
	type WorkbookKindKey,
	type WorkbookSheetKey
} from './workbook-sheets.ts';

/** A workbook row: the sheet's non-empty members, each as text. */
export type WorkbookRow = SheetRow;

const ISO_DATE = /^(\d{4}-\d{2})-\d{2}(?:T.*)?$/;

/** A date column takes a day: a time a spreadsheet kept with it (`2027-01-15 11:30`) goes. */
const dayOf = (value: string): string =>
	value.replace(/^(\d{4}-\d{2}-\d{2}) \d{2}:\d{2}(?::\d{2})?$/, '$1');

/** An amount with thousands commas, Indian (1,24,500) or international (124,500): Go's `groupedAmount`. */
const GROUPED_AMOUNT = /^-?(\d{1,2}(,\d{2})*,\d{3}|\d{1,3}(,\d{3})+)(\.\d+)?$/;

/** What a typist or Excel adds to a cell of each type, undone (the CLI's `textCell`); anything else is Go's. */
const TIDY: Readonly<Record<CellType, (value: string) => string>> = {
	text: (value) => value,
	whole: (value) => value,
	choice: (value) => value,
	money: (value) => {
		const amount = value.replaceAll('₹', '').trim();
		return GROUPED_AMOUNT.test(amount) ? amount.replaceAll(',', '') : amount;
	},
	yesno: (value) => {
		const lower = value.toLowerCase();
		return lower === 'true' ? 'yes' : lower === 'false' ? 'no' : lower;
	},
	date: (value) => dayOf(value.includes('T') && ISO_DATE.test(value) ? value.slice(0, 10) : value),
	datetime: (value) => value,
	month: (value) => ISO_DATE.exec(dayOf(value))?.[1] ?? value
};

/** How Excel stored a cell where the CLI's undo depends on it: a date, or a TRUE/FALSE (`normalise.go` cell kinds). */
export type StoredAs = 'date' | 'bool';

/**
 * Go's `isoTime` (`normalise.go`) on a text with a T: `time.Parse` with RFC 3339 (a fraction after `.` or `,` optional),
 * the same with no zone, or with no seconds; a one-digit hour reads, and so does a zone up to 24:60, as Go's do.
 */
const GO_DATE_TIME =
	/^(\d{4})-(\d{2})-(\d{2})T(\d{1,2}):(\d{2})(?::(\d{2})(?:[.,]\d+)?(?:Z|[+-](\d{2}):(\d{2}))?)?$/;
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const daysIn = (month: number, year: number) =>
	month === 2 && year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
		? 29
		: (DAYS[month - 1] ?? 0);

/** The date (YYYY-MM-DD) of a text Go reads as an ISO date-time, with time.Parse's ranges; none when Go would not. */
function goDateOf(value: string): string | undefined {
	const m = GO_DATE_TIME.exec(value);
	if (!m) return undefined;
	const [
		year = 0,
		month = 0,
		day = 0,
		hour = 0,
		minute = 0,
		second = 0,
		zoneHour = 0,
		zoneMinute = 0
	] = m.slice(1).map((part) => Number(part ?? 0));
	const valid =
		month >= 1 &&
		month <= 12 &&
		day >= 1 &&
		day <= daysIn(month, year) &&
		hour < 24 &&
		minute < 60 &&
		second < 60 &&
		zoneHour <= 24 &&
		zoneMinute <= 60;
	return valid ? value.slice(0, 10) : undefined;
}

/**
 * The CLI's undo when how each cell was stored is known (a whole workbook, `book.ts`): a date cell is cut to its month
 * in a month column and a TRUE/FALSE cell is yes or no in a yes/no column; text keeps what the typist wrote but its
 * case in a yes/no (`TRUE` is sent `true`, for Go to judge) and an ISO date-time's time. `TIDY` stays the looser undo
 * of a file whose storage is not known (a CSV, a per-kind upload).
 */
const STORED: Readonly<Record<CellType, (value: string, as: StoredAs | undefined) => string>> = {
	...TIDY,
	yesno: (value, as) => (as === 'bool' ? (value === 'TRUE' ? 'yes' : 'no') : value.toLowerCase()),
	date: (value, as) => dayOf(as ? value : (goDateOf(value) ?? value)),
	datetime: (value) => value,
	month: (value, as) =>
		as === 'date' ? value.slice(0, 7) : (goDateOf(value)?.slice(0, 7) ?? value)
};

/** The row of `values`: each column's value tidied, a choice matched by `match` (none: as written), empty ones left out. */
function rowOf(
	columns: readonly SheetColumn[],
	values: Readonly<Record<string, string>>,
	tidy: (column: SheetColumn, value: string) => string,
	match: ValueMatch
): WorkbookRow {
	const row: Record<string, string> = {};
	for (const column of columns) {
		const value = tidy(column, (values[column.member] ?? '').trim());
		if (value === '') continue;
		row[column.member] = column.choices ? (match(column.member, value) ?? value) : value;
	}
	return row;
}

/** A whole workbook's row of sheet `key`: undone as the CLI does, by how each member's cell was `stored`; a choice as written. */
export function workbookRow(
	key: WorkbookSheetKey,
	values: Readonly<Record<string, string>>,
	stored: Readonly<Record<string, StoredAs>>
): WorkbookRow {
	return rowOf(
		WORKBOOK_SHEETS[key].columns,
		values,
		(column, value) => STORED[column.type](value, stored[column.member]),
		() => undefined
	);
}

const fieldOf = (column: SheetColumn): ImportField => ({
	key: column.member,
	label: column.header,
	required: column.required === true,
	aliases: [column.header, ...(column.aliases ?? [])],
	editor: column.format === 'email' || column.format === 'phone' ? column.format : 'text'
});

/** A column's fixed list, matched value by value (a label the file spells pre-matches); unmatched is sent as written. */
const valueSetOf = (column: SheetColumn, choices: readonly string[]): ValueSet => {
	const options = choices.map((choice) => ({ value: choice, label: choice }));
	return {
		key: column.member,
		label: column.header,
		plural: `${column.header.toLowerCase()} values`,
		column: column.member,
		target: { kind: 'options', options: () => options },
		required: false
	};
};

/** Every row an edit of row `index` may change Go's verdict on: its key's rows, and every row held as a repeat. */
function recheckSet(index: number, rows: readonly DraftRow<WorkbookRow>[]): number[] {
	const key = rows[index]?.row.source_key;
	const others = rows.filter(
		(row) =>
			row.index !== index &&
			((key !== undefined && row.row.source_key === key) ||
				(row.verdict.state === 'fix' &&
					(row.verdict.errors['']?.includes('duplicate_in_workbook') ?? false)))
	);
	return [index, ...others.map((row) => row.index)];
}

/** What a kind's list of past imports is called beside its sheet's other lists. */
const LOG_LABELS: Readonly<Record<WorkbookKindKey, string>> = {
	suppliers: 'Suppliers',
	products: 'Medicines',
	batches: 'Batches',
	customers: 'Customers',
	customer_accounts: 'Customer accounts',
	opening_receivables: 'Bills owed by customers',
	opening_payables: 'Bills owed to suppliers',
	leads: 'Leads',
	lead_follow_ups: 'Follow-ups'
};

/**
 * The import kind of workbook sheet `key`: a sheet that lands as several kinds sends each row to every kind that takes it,
 * as the whole-workbook run does (`planKinds`). A row of a kind the person may not import (`may`) is to fix here, not sent.
 */
export function workbookImportKind(
	key: V1SheetKey,
	may: MayImport = () => true
): ImportKind<WorkbookRow> {
	const sheet = WORKBOOK_SHEETS[key];
	const names = sheetNames(sheet);
	const columns: readonly SheetColumn[] = sheet.columns;
	const byHeader = new Map(columns.map((column) => [column.header, column]));
	const known = new Set<string>([...byHeader.keys(), ...INFO_HEADERS]);
	const required = columns.filter((column) => column.required).map((column) => column.header);

	return {
		// the import log's kind of the page: the sheet's first (a Customers sheet makes a customers and a customer accounts import)
		key: sheet.kinds[0]?.kind ?? 'suppliers',
		// Go's log lists one kind per request: a list for each kind of the sheet the person may import
		logs: sheet.kinds
			.filter((route) => may(route.kind))
			.map((route) => ({ kind: route.kind, label: LOG_LABELS[route.kind] })),
		title: sheet.title,
		noun: sheet.noun,
		fields: columns.map(fieldOf),
		valueSets: columns.flatMap((column) =>
			column.choices ? [valueSetOf(column, column.choices)] : []
		),
		template: TEMPLATES[key],
		cells: 'values',

		// the CLI's rule: exact headers; here every header must be v1's too (any other column goes to Columns, so the
		// person sees it is left out)
		recognise(headers) {
			const found = headers.map((header) => header.trim());
			if (!found.every((header) => known.has(header))) return null;
			if (!required.every((header) => found.includes(header))) return null;
			const at: Record<string, number> = {};
			found.forEach((header, i) => {
				const column = byHeader.get(header);
				if (column) at[column.member] = i;
			});
			return at;
		},

		toRow: (values, match) =>
			rowOf(columns, values, (column, value) => TIDY[column.type](value), match),

		// the rows go kind by kind (a kind's import ends with the chunk holding its last row): by the kind that takes each
		order: (rows) => ({
			order: rows
				.map((row) => ({ index: row.index, leg: legOf(sheet, row.row) }))
				.sort((a, b) => a.leg - b.leg || a.index - b.index)
				.map((row) => row.index),
			groupOf: () => undefined
		}),
		context: (row) => withAnswered(row.row, row.answered),
		recheckSet,
		// a row no kind of the sheet takes (an open bill with no party kind), or one the person may not import, is not
		// sent: it is to fix here
		localChecks: (rows) =>
			new Map(
				rows.flatMap((row) => {
					const reason = rowFault(sheet, row.row, may);
					return reason ? [[row.index, { [reason.field]: [reason.code] }] as const] : [];
				})
			),
		// each kind's requests, as the whole-workbook run cuts them: an import ends with its own last request
		plan: (rows, fileName) =>
			planKinds(
				sheet,
				rows.map((row) => withAnswered(row.row, row.answered)),
				fileName,
				may,
				rows.map((row) => takesOf(row.verdict))
			).flatMap((chunk) => {
				const taken = chunk.at.flatMap((at) => rows[at] ?? []);
				return taken.length === 0 ? [] : [{ rows: taken, leg: chunk.kind, last: chunk.last }];
			}),
		errorCopy: {},
		send: (body, commandId) => sendSheetChunk(sheet, body, commandId),
		perRow: {
			// the keys a row holds, per kind it lands as
			keysOf: (row) =>
				pendingRoutes(sheet, row).map((route) => ({ kind: route.kind, key: row.source_key ?? '' })),
			// Go's names of the sheet's fields (`sheetNames`: a column's own is named as the column, without its hint)
			cellOf: names.cellOf,
			labels: names.labels
		}
	};
}

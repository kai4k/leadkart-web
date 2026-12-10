/**
 * The import kind of one workbook sheet (`WORKBOOK_SHEETS`): every workbook kind is this one builder over its table
 * entry, never a branch on the kind. A row is the sheet's members as text, as the CLI sends them (Go parses every
 * value): the reader undoes Excel's formatting (`cells: 'values'`), and a row only drops what a typist adds by column
 * type (`₹` and grouping in money, a yes/no's case, a date-time's time, a month's day). A v1 sheet is taken by its
 * exact headers with no Columns step; any other file is matched by the fields' labels and aliases. The kind lands row
 * by row (`perRow`): Go judges each row (four states), holds a row still to fix in the app's Import inbox, and keys
 * every row by its source key, so a repeat of an earlier key is Go's to flag (`duplicate_in_workbook`).
 */
import { sendLandingChunk } from './api.ts';
import { COMPLETE_YOUR_DATA, WORKBOOK_PAGES } from './pages.ts';
import { TEMPLATES } from '../templates.ts';
import type { DraftRow, ImportField, ImportKind, ValueSet } from '../types.ts';
import {
	INFO_HEADERS,
	WORKBOOK_SHEETS,
	type CellType,
	type SheetColumn,
	type WorkbookKindKey
} from './sheets.ts';

/** A workbook row: the sheet's non-empty members, each as text. */
export type WorkbookRow = Readonly<Record<string, string>>;

const ISO_DATE = /^(\d{4}-\d{2})-\d{2}(?:T.*)?$/;

/** What a typist or Excel adds to a cell of each type, undone (the CLI's `textCell`); anything else is Go's. */
const TIDY: Readonly<Record<CellType, (value: string) => string>> = {
	text: (value) => value,
	whole: (value) => value,
	choice: (value) => value,
	money: (value) => value.replaceAll('₹', '').replaceAll(',', '').trim(),
	yesno: (value) => {
		const lower = value.toLowerCase();
		return lower === 'true' ? 'yes' : lower === 'false' ? 'no' : lower;
	},
	date: (value) => (value.includes('T') && ISO_DATE.test(value) ? value.slice(0, 10) : value),
	month: (value) => ISO_DATE.exec(value)?.[1] ?? value
};

const fieldOf = (column: SheetColumn): ImportField => ({
	key: column.member,
	label: column.header,
	required: column.required === true,
	aliases: [column.header, ...(column.aliases ?? [])],
	editor: column.email ? 'email' : 'text'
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

/** The import kind of workbook sheet `key`. */
export function workbookImportKind(key: WorkbookKindKey): ImportKind<WorkbookRow> {
	const sheet = WORKBOOK_SHEETS[key];
	const columns: readonly SheetColumn[] = sheet.columns;
	const byHeader = new Map(columns.map((column) => [column.header, column]));
	const known = new Set<string>([...byHeader.keys(), ...INFO_HEADERS]);
	const required = columns.filter((column) => column.required).map((column) => column.header);

	return {
		key,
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

		toRow(values, match) {
			const row: Record<string, string> = {};
			for (const column of columns) {
				const value = TIDY[column.type]((values[column.member] ?? '').trim());
				if (value === '') continue;
				row[column.member] = column.choices ? (match(column.member, value) ?? value) : value;
			}
			return row;
		},

		order: (rows) => ({ order: rows.map((row) => row.index), groupOf: () => undefined }),
		context: (row) => row.row,
		recheckSet,
		localChecks: () => new Map(),
		errorCopy: {},
		send: (body, commandId) => sendLandingChunk(sheet.path, body, commandId),
		perRow: {
			keyOf: (row) => row.source_key ?? '',
			inbox: WORKBOOK_PAGES[key].inbox,
			completeYourData: COMPLETE_YOUR_DATA,
			cellOf: Object.fromEntries(
				sheet.columns.flatMap((c) => (c.field ? [[c.field, c.member] as const] : []))
			),
			// a Go field a column carries is named as the column, without its format hint (Expiry (YYYY-MM): Expiry)
			labels: {
				...sheet.labels,
				...Object.fromEntries(
					columns.flatMap((c) => (c.field ? [[c.field, c.header.replace(/ \([^)]*\)$/, '')]] : []))
				)
			}
		}
	};
}

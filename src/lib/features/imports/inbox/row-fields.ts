/**
 * What a held row is edited by, per kind: the columns of its workbook sheet its kind carries (`kindColumns`, from
 * `WORKBOOK_SHEETS`, the one table of the v1 workbook), one field per member of Go's bulk row, named by its column, so the person fixing a row reads the name
 * they filled in. An existing source key is never edited: a row's key is how the import knows it, and Go refuses to
 * change it (`not_editable`). A row held without one takes one (`rowFields`), which Go checks as it checks a workbook's
 * key. The kind is the inbox's own.
 *
 * Every value is the text of a cell as Go parses it, and Go's parsers are strict: a date is `YYYY-MM-DD`, a month
 * `YYYY-MM`, a choice one of the workbook's words, Yes or No. So each input kind has its editor (`ROW_EDITORS`): a date
 * is picked or typed in the date field (written back as `toDateOnly` writes it), a choice or Yes / No is chosen from the
 * workbook's own words, a month is typed as printed (`09/2027`) and written back as Go reads it. Free text, rupees
 * (`1250.50`) and whole numbers stay text: Go's format for them is the plain one a person types. The input kind also
 * says which keyboard and which hint a text field gets (`ROW_INPUTS`): keyed tables, never a branch in a component.
 */
import { z } from 'zod';
import { parseExpiryMonth } from '#lib/utils/expiry-month.ts';
import type { TextFormat } from '#lib/utils/indian-formats.ts';
import {
	kindColumns,
	perKind,
	type CellType,
	type SheetColumn
} from '../workbook/workbook-sheets.ts';
import type { InboxKind, InboxRowDto } from './schemas';

/** How a cell is typed in the workbook: its column's type (`CellType`). */
export type RowInput = CellType;

export interface RowField<Member extends string = string> {
	member: Member;
	/** the workbook column */
	label: string;
	input: RowInput;
	/** the values a choice takes, as the workbook spells them (Go compares them by their letters only) */
	choices?: readonly string[];
	/** a keyboard and tidy-up of its own (GSTIN, PAN, phone, PIN, email) */
	format?: TextFormat;
}

/** What each input kind gives its field: the phone keyboard and the hint under it. */
export const ROW_INPUTS: Readonly<
	Record<RowInput, { inputmode: 'text' | 'numeric' | 'decimal'; hint?: string }>
> = {
	text: { inputmode: 'text' },
	choice: { inputmode: 'text' },
	whole: { inputmode: 'numeric', hint: 'A whole number, as 4' },
	yesno: { inputmode: 'text' },
	money: { inputmode: 'decimal', hint: 'Rupees, as 1250.50' },
	month: { inputmode: 'numeric', hint: 'As 2027-09, or as printed: 09/2027' },
	date: { inputmode: 'numeric' },
	datetime: { inputmode: 'numeric', hint: 'As 2027-01-15, or with a time: 2027-01-15 11:30' }
};

/** The editor of each input kind. */
export type RowEditor = 'text' | 'date' | 'select';
export const ROW_EDITORS: Readonly<Record<RowInput, RowEditor>> = {
	text: 'text',
	whole: 'text',
	money: 'text',
	month: 'text',
	date: 'date',
	datetime: 'text',
	choice: 'select',
	yesno: 'select'
};

const YES_NO = ['Yes', 'No'] as const;

/** The words a chosen cell takes: a choice's own, Yes or No; none for a typed cell. */
export const fieldChoices = (field: RowField): readonly string[] =>
	field.input === 'yesno' ? YES_NO : (field.choices ?? []);

/** A column as its field: a text column with a fixed list (Products Status) is chosen from the list too. */
const rowField = (column: SheetColumn): RowField => ({
	member: column.member,
	label: column.header,
	input: column.choices && column.type === 'text' ? 'choice' : column.type,
	...(column.choices ? { choices: column.choices } : {}),
	...(column.format ? { format: column.format } : {})
});

const KEY_MEMBER = 'source_key';

/** Each kind's fields: its sheet's columns but the source key (a row's key is how the import knows it). */
export const ROW_FIELDS: Readonly<Record<InboxKind, readonly RowField[]>> = perKind((kind) =>
	kindColumns(kind)
		.filter((c) => c.member !== KEY_MEMBER)
		.map(rowField)
);

/** A typed month goes empty or when it reads (Go reads `YYYY-MM`; a printed `09/2027` is written back so). */
const monthReads = (v: string) => v.trim().length === 0 || parseExpiryMonth(v) !== undefined;

/**
 * A cell's check in the edit form, where its input kind has one (a keyed table); every other cell is any text. Its
 * message is a catalogue key, the batch form's own for a printed month.
 */
const CELL_SCHEMA: Partial<Record<RowInput, z.ZodType<string, string>>> = {
	month: z.string().refine(monthReads, 'form.errors.expiryMonthInvalid')
};

/** The key column every sheet starts with (workbook v1 "Source key"). */
const KEY_FIELD: RowField = { member: KEY_MEMBER, label: 'Source key', input: 'text' };
/** Go's longest key, in characters (`bulkimport.MaxSourceKeyRunes`). */
const KEY_MAX = 200;

/** The fields a row is edited by: its kind's, after a key field when it was held without a key. */
export const rowFields = (row: Pick<InboxRowDto, 'kind' | 'source_key'>): readonly RowField[] =>
	row.source_key === '' ? [KEY_FIELD, ...ROW_FIELDS[row.kind]] : ROW_FIELDS[row.kind];

/** A member's own check, before its input kind's: the key, required and at most 200 characters, as Go checks it. */
const MEMBER_SCHEMA: Readonly<Record<string, z.ZodType<string, string>>> = {
	source_key: z
		.string()
		.trim()
		.min(1, { error: 'form.required', abort: true })
		.refine((key) => [...key].length <= KEY_MAX, 'form.tooLong')
};

/** The edit form of a row: one string per editable member, checked as the member or its input kind needs. */
export function rowFormSchema(row: Pick<InboxRowDto, 'kind' | 'source_key'>) {
	const shape: Record<string, z.ZodType<string, string>> = Object.fromEntries(
		rowFields(row).map((f) => [
			f.member,
			MEMBER_SCHEMA[f.member] ?? CELL_SCHEMA[f.input] ?? z.string()
		])
	);
	return z.object(shape);
}

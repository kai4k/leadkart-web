/**
 * The result workbook of a whole-workbook import, as the CLI writes it (`cmd/import-workbook/run/result.go`): per sheet,
 * a title row, the header (Source row, the sheet's own headers, then what LeadKart made of each row), and every source
 * row as read, led by its row number in the workbook and followed by the row's state, Go's reasons, the fields it
 * misses, Go's notes, the importer's warnings and the record's id. A sheet not sent says why in each row's warnings.
 * One departure: the Reasons column says each reason in the importer's own words (`import-refusal-reasons.ts`, as Review and the
 * Import inbox say it), where the CLI writes Go's codes. Like the CLI's, it still names the record a reason points at
 * (`(record <id>)`: the record a key clashes with) and a code the importer has no words for (`(<code>)`), so the
 * file keeps what support needs.
 * Pure: the rows are written to an .xlsx in the worker (`book-file.ts` `writeResult`).
 */
import {
	hasReasonCopy,
	landingReasonText,
	sheetNames,
	type FieldNames
} from '../import-refusal-reasons.ts';
import type { LandedRow } from '../workbook/api.ts';
import { WORKBOOK_SHEETS } from '../workbook/workbook-sheets.ts';
import type { BookSheet } from './book.ts';
import type { ResultSheet } from './book-raw-cells.ts';

/** The columns the result adds after each sheet's own. */
export const RESULT_COLUMNS = [
	'LeadKart state',
	'Reasons',
	'Missing fields',
	'Notes from LeadKart',
	'Importer warnings',
	'LeadKart id'
] as const;

const SOURCE_ROW = 'Source row';

const STATES: Record<LandedRow['state'], string> = {
	created: 'created',
	incomplete: 'incomplete',
	already_there: 'already there',
	to_fix: 'to fix'
};

type LandingReason = NonNullable<LandedRow['reasons']>[number];

const reasonText = (r: LandingReason, names: FieldNames) =>
	[
		landingReasonText(r, names),
		hasReasonCopy(r.code) ? '' : `(${r.code})`,
		r.record_id ? `(record ${r.record_id})` : ''
	]
		.filter(Boolean)
		.join(' ');

const reasonsText = (o: LandedRow, names: FieldNames) =>
	(o.reasons ?? []).map((r) => reasonText(r, names)).join(' ');

const missingText = (o: LandedRow) =>
	(o.missing_fields ?? [])
		.map((g) => (g.blocks.length > 0 ? `${g.field} (blocks ${g.blocks.join(', ')})` : g.field))
		.join('; ');

const notesText = (o: LandedRow) =>
	(o.notes ?? [])
		.map(
			(n) =>
				`${n.field}: ${n.code}${n.original !== undefined && n.original !== '' ? ` (was ${JSON.stringify(n.original)})` : ''}`
		)
		.join('; ');

/** One sheet of the run: the sheet as read, each row's latest answer (none: not answered), and why it was not sent. */
export interface ResultInput {
	sheet: BookSheet;
	outcomes: readonly (LandedRow | undefined)[];
	/** Why the sheet was not imported, past the CLI's refusal ("not imported: Products failed"). */
	note?: string;
}

/** The result workbook's sheets, in the run's order. */
export function resultSheets(fileName: string, sheets: readonly ResultInput[]): ResultSheet[] {
	const title = `LeadKart import of ${fileName}: what each row became`;
	return sheets.map(({ sheet, outcomes, note }) => {
		const lead = [
			...(sheet.refused ? [`sheet refused: ${sheet.refused}`] : []),
			...(note ? [`sheet ${note}`] : [])
		];
		const names = sheetNames(WORKBOOK_SHEETS[sheet.key]);
		const rows = sheet.rows.map((row, i) => {
			const o = outcomes[i];
			return [
				row.number,
				...sheet.headers.map((header) => row.cells[header] ?? ''),
				o ? STATES[o.state] : '',
				o ? reasonsText(o, names) : '',
				o ? missingText(o) : '',
				o ? notesText(o) : '',
				[...lead, ...row.warnings].join('; '),
				o?.id ?? ''
			];
		});
		return {
			name: sheet.name,
			rows: [[title], [SOURCE_ROW, ...sheet.headers, ...RESULT_COLUMNS], ...rows]
		};
	});
}

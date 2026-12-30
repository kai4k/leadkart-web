/**
 * What the whole-workbook import says (`book/view-models.ts`): why a workbook is refused, what each sheet will do on
 * Review, where each sheet stands while it runs and after, and where Done sends the person next.
 */
import { describe, expect, it, vi } from 'vitest';
// Done's links are checked by where they go: Kit's resolve, filled
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));
import type { BookSheet } from '#lib/features/imports/book/book.ts';
import type { SheetRun } from '#lib/features/imports/book/book-run.svelte.ts';
import {
	BOOK_READ_COPY,
	bookGstValues,
	bookNotes,
	bookCreditImports,
	doneLinks,
	doneNote,
	refusalText,
	resultFileName,
	reviewSheets,
	reviewSummary,
	runSheets
} from '#lib/features/imports/book/view-models.ts';
import { ChunkTooLargeError } from '#lib/features/imports/import-chunking.ts';
import { BulkLandedRow } from '#lib/api/generated/contract/purchase.ts';
import { fake } from '../../../support/fake/vitest.ts';

const sheet = (extra: Partial<BookSheet> = {}): BookSheet => ({
	key: 'suppliers',
	name: 'Suppliers',
	headers: ['Source key', 'Name'],
	rows: [
		{ number: 2, cells: {}, row: { source_key: 'S1' }, warnings: ['Suppliers!C2: x'] },
		{ number: 3, cells: {}, row: { source_key: 'S2' }, warnings: [] }
	],
	warnings: ['Suppliers: column "Old" is not a v1 column: ignored'],
	forbidden: [],
	denied: false,
	...extra
});

const COUNTS = { created: 0, incomplete: 0, alreadyThere: 0, toFix: 0 };
const run = (extra: Partial<SheetRun>): SheetRun => ({
	importIdOf: (kind) => `id-of-${kind}`,
	key: 'suppliers',
	name: 'Suppliers',
	sheet: sheet(),
	state: 'waiting',
	sent: { chunks: 0, of: 1 },
	failure: undefined,
	stoppedBy: undefined,
	outcomes: [],
	counts: COUNTS,
	held: [],
	...extra
});

describe('book view-models', () => {
	it(`offers an import's credits on a landed open-bills sheet, both sides, and nowhere else`, () => {
		expect(bookCreditImports([run({ key: 'open_bills', state: 'done' })])).toEqual([
			{ side: 'customer', importId: 'id-of-opening_receivables' },
			{ side: 'supplier', importId: 'id-of-opening_payables' }
		]);
		expect(bookCreditImports([run({ key: 'open_bills', state: 'failed' })])).toEqual([]);
		expect(bookCreditImports([run({ key: 'suppliers', state: 'done' })])).toEqual([]);
	});

	it('says why a workbook is refused', () => {
		expect(refusalText('no_read_me')).toBe(
			'This is not a LeadKart workbook: it has no "Read me" sheet.'
		);
		expect(refusalText('no_version')).toBe(
			'The Read me names no workbook version. This importer reads version 1.'
		);
		expect(refusalText({ version: '2' })).toBe(
			'This is a version 2 workbook. This importer reads version 1.'
		);
		expect(refusalText('no_sheets')).toBe(
			'This workbook has no LeadKart sheet. Each sheet keeps its name from the template: Suppliers, Products, Batches, Customers, Open bills.'
		);
		expect(BOOK_READ_COPY.not_xlsx).toBe(
			'This is not an .xlsx workbook. Save it as .xlsx and try again.'
		);
	});

	it('Review: each sheet with its rows, its warnings, what it will do and its own notes', () => {
		const rows = reviewSheets([
			sheet(),
			sheet({ key: 'products', name: 'Products', denied: true }),
			sheet({
				key: 'batches',
				name: 'Batches',
				refused: 'the sheet has no "Batch number" column'
			}),
			sheet({ key: 'customers', name: 'Customers', rows: [], warnings: [] })
		]);
		expect(rows[0]!.notes).toEqual(['Suppliers: column "Old" is not a v1 column: ignored']);
		expect(rows.map(({ notes: _notes, ...row }) => row)).toEqual([
			{ key: 'suppliers', name: 'Suppliers', rows: 2, warnings: 2, action: 'Imports 2 rows' },
			{
				key: 'products',
				name: 'Products',
				rows: 2,
				warnings: 2,
				action: "Not imported: you can't import medicines"
			},
			{
				key: 'batches',
				name: 'Batches',
				rows: 2,
				warnings: 2,
				action: 'Refused: the sheet has no "Batch number" column'
			},
			{ key: 'customers', name: 'Customers', rows: 0, warnings: 0, action: 'No rows' }
		]);
	});

	it('Review says how many sheets will be sent, of the sheets read', () => {
		expect(
			reviewSummary('company.xlsx', [
				sheet(),
				sheet({ key: 'products', denied: true }),
				sheet({ key: 'batches', refused: 'x' }),
				sheet({ key: 'customers', rows: [] })
			])
		).toEqual({
			line: 'company.xlsx: 1 of 4 sheets to import, in the order they link to each other.',
			sending: 1
		});
		expect(reviewSummary('a.xlsx', [sheet({ denied: true })])).toEqual({
			line: 'a.xlsx: 0 of 1 sheet to import, in the order they link to each other.',
			sending: 0
		});
	});

	it("lists the workbook's own notes; a sheet's are on its row", () => {
		expect(
			bookNotes({ sheets: [sheet()], warnings: ['sheet "Lists" is not a v1 sheet: ignored'] })
		).toEqual(['Sheet "Lists" is not a v1 sheet: ignored']);
	});

	it('while it runs and after: each sheet where it stands, with its counts', () => {
		const rows = runSheets(
			[
				run({ state: 'checking', sent: { chunks: 1, of: 3 } }),
				run({ state: 'importing', sent: { chunks: 0, of: 3 } }),
				run({ state: 'done', counts: { created: 5, incomplete: 1, alreadyThere: 2, toFix: 3 } }),
				run({ state: 'failed', failure: 'the chunk' }),
				run({ state: 'stopped', stoppedBy: 'Suppliers' }),
				run({ state: 'skipped', sheet: sheet({ denied: true }) }),
				run({ state: 'waiting' })
			],
			(error) => `described ${String(error)}`
		);
		expect(rows.map((r) => r.status)).toEqual([
			'Checking: 1 of 3 parts',
			'Importing: 0 of 3 parts',
			'Imported',
			'Failed: described the chunk',
			'Not imported: Suppliers was not imported',
			"Not imported: you can't import suppliers",
			'Waiting'
		]);
		expect(rows[2]).toMatchObject({ created: 5, incomplete: 1, alreadyThere: 2, toFix: 3 });
	});

	it('a commit that fails part-way says the rows before it landed, and how to go on', () => {
		const landed = fake(BulkLandedRow, { index: 0, state: 'created' });
		const [row] = runSheets(
			[run({ state: 'failed', failure: 'x', outcomes: [landed, undefined] })],
			(error) => `described ${String(error)}`
		);
		expect(row?.status).toBe(
			'Failed: described x. The rows before it were imported: import the workbook again to go on (they show as already there).'
		);
	});

	it('a row too big for one request names its row in the sheet', () => {
		const [row] = runSheets(
			[run({ state: 'failed', failure: new ChunkTooLargeError(1, 1_200_000, 1) })],
			() => 'never'
		);
		expect(row?.status).toBe('Failed: row 3 is over the 9,60,000 bytes one request may carry');
	});

	// keyed on the error's name, as CLAUDE.md asks (no instanceof dispatch): the class is not what is matched
	it('a failure is worded by its name, never its prototype', () => {
		const tooLarge = { name: 'ChunkTooLargeError', rows: 1, bytes: 1_200_000, index: 1 };
		const [row] = runSheets([run({ state: 'failed', failure: tooLarge })], () => 'never');
		expect(row?.status).toBe('Failed: row 3 is over the 9,60,000 bytes one request may carry');
	});

	it('Done says a failed sheet stopped only the rows that name a record of it', () => {
		const note =
			'A sheet that failed stopped only the rows that name a record of it: everything else was imported.';
		expect(doneNote([run({ state: 'failed' }), run({ state: 'done' })])).toBe(note);
		expect(doneNote([run({ state: 'done' })])).toBeUndefined();
	});

	it("Done links each app's Import inbox that holds rows to fix, and Complete your data", () => {
		const counts = (toFix: number, incomplete = 0) => ({ ...COUNTS, toFix, incomplete });
		expect(
			doneLinks([
				run({ key: 'suppliers', counts: counts(1), held: ['suppliers'] }),
				run({ key: 'products', counts: counts(2), held: ['products'] }),
				run({ key: 'batches', counts: counts(1, 4), held: ['batches'] }),
				run({ key: 'customers', counts: counts(0) })
			])
		).toEqual([
			{ href: '/purchase/import-inbox', label: 'Open the Purchase Import inbox' },
			{ href: '/inventory/import-inbox', label: 'Open the Stock Import inbox' },
			{ href: '/home/complete-your-data', label: 'Complete your data' }
		]);
		// an Open bills sheet's supplier rows are Purchase's, its customer rows Payments'
		expect(
			doneLinks([
				run({
					key: 'open_bills',
					counts: counts(2),
					held: ['opening_receivables', 'opening_payables']
				})
			]).map((l) => l.label)
		).toEqual(['Open the Payments Import inbox', 'Open the Purchase Import inbox']);
		expect(doneLinks([run({ counts: COUNTS })])).toEqual([]);
	});

	it('names the result after the workbook', () => {
		expect(resultFileName('Company data.xlsx')).toBe('Company data-result.xlsx');
	});
});

describe('bookGstValues (the GST % cells Review warns on)', () => {
	const products = (extra: Partial<BookSheet> = {}) =>
		sheet({
			key: 'products',
			name: 'Products',
			rows: [
				{ number: 2, cells: {}, row: { source_key: 'P1', gst_percent: '12' }, warnings: [] },
				{ number: 3, cells: {}, row: { source_key: 'P2' }, warnings: [] }
			],
			...extra
		});

	it('reads the GST column of the sheets Import sends; a sheet with none, or not sent, gives none', () => {
		expect(bookGstValues([sheet(), products()])).toEqual(['12']);
		expect(bookGstValues([products({ denied: true })])).toEqual([]);
		expect(bookGstValues([products({ refused: 'no Name column' })])).toEqual([]);
	});
});

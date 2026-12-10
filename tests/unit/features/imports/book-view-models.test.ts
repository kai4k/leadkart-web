/**
 * What the whole-workbook import says (`book/view-models.ts`): why a workbook is refused, what each sheet will do on
 * Review, where each sheet stands while it runs and after, and where Done sends the person next.
 */
import { describe, expect, it } from 'vitest';
import type { BookSheet } from '#lib/features/imports/book/book.ts';
import type { SheetRun } from '#lib/features/imports/book/book-run.svelte.ts';
import {
	BOOK_READ_COPY,
	bookNotes,
	doneLinks,
	refusalText,
	resultFileName,
	reviewSheets,
	runSheets
} from '#lib/features/imports/book/view-models.ts';

const sheet = (extra: Partial<BookSheet> = {}): BookSheet => ({
	key: 'suppliers',
	name: 'Suppliers',
	headers: ['Source key', 'Name'],
	rows: [
		{ number: 2, cells: {}, row: { source_key: 'S1' }, warnings: ['Suppliers!C2: x'] },
		{ number: 3, cells: {}, row: { source_key: 'S2' }, warnings: [] }
	],
	warnings: ['Suppliers: column "Old" is not a v1 column: ignored'],
	denied: false,
	...extra
});

const COUNTS = { created: 0, incomplete: 0, alreadyThere: 0, toFix: 0 };
const run = (extra: Partial<SheetRun>): SheetRun => ({
	key: 'suppliers',
	name: 'Suppliers',
	sheet: sheet(),
	state: 'waiting',
	sent: { chunks: 0, of: 1 },
	failure: undefined,
	stoppedBy: undefined,
	outcomes: [],
	counts: COUNTS,
	...extra
});

describe('book view-models', () => {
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
			sheet({ key: 'customer_accounts', name: 'Customers', rows: [], warnings: [] })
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
			{ key: 'customer_accounts', name: 'Customers', rows: 0, warnings: 0, action: 'No rows' }
		]);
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
			'Checking: 1 of 3 chunks',
			'Importing: 0 of 3 chunks',
			'Imported',
			'Failed: described the chunk',
			'Not imported: Suppliers was not imported',
			"Not imported: you can't import suppliers",
			'Waiting'
		]);
		expect(rows[2]).toMatchObject({ created: 5, incomplete: 1, alreadyThere: 2, toFix: 3 });
	});

	it("Done links each app's Import inbox that holds rows to fix, and Complete your data", () => {
		const counts = (toFix: number, incomplete = 0) => ({ ...COUNTS, toFix, incomplete });
		expect(
			doneLinks([
				run({ key: 'suppliers', counts: counts(1) }),
				run({ key: 'products', counts: counts(2) }),
				run({ key: 'batches', counts: counts(1, 4) }),
				run({ key: 'customer_accounts', counts: counts(0) })
			])
		).toEqual([
			{ href: '/purchase/import-inbox', label: 'Open the Purchase Import inbox' },
			{ href: '/inventory/import-inbox', label: 'Open the Stock Import inbox' },
			{ href: '/home/complete-your-data', label: 'Complete your data' }
		]);
		expect(doneLinks([run({ counts: COUNTS })])).toEqual([]);
	});

	it('names the result after the workbook', () => {
		expect(resultFileName('Company data.xlsx')).toBe('Company data-result.xlsx');
	});
});

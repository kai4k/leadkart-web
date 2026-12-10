/**
 * The v1 rules of a whole workbook (`book/book.ts`), as the CLI reads one (`cmd/import-workbook/workbook/read.go`):
 * version 1 only; v1 sheets in link order, any other sheet ignored with a note; each sheet by its exact headers (a
 * required column missing or a known column twice refuses the sheet; an unknown column, or one twice, warns); Excel's
 * formatting undone and nothing more, with a warning where a value may have been lost; a sheet the person may not
 * import is not imported.
 */
import { describe, expect, it } from 'vitest';
import { BOOK_SHEETS, readBook } from '#lib/features/imports/book/book.ts';
import type { RawBook, RawSheet } from '#lib/features/imports/book/raw.ts';

const README = { 'Workbook version': '1', 'Source system': 'MARG' };
const all = () => true;

const sheet = (name: string, headers: string[], rows: RawSheet['rows'] = []): RawSheet => ({
	name,
	headers,
	rows,
	merges: []
});

const bookOf = (sheets: RawSheet[], extra: Partial<RawBook> = {}): RawBook => ({
	sheetNames: ['Read me', ...sheets.map((s) => s.name)],
	readMe: README,
	sheets,
	...extra
});

describe('readBook', () => {
	it('asks the worker for the v1 sheets, in link order', () => {
		expect(BOOK_SHEETS).toEqual(['Suppliers', 'Products', 'Batches', 'Customers', 'Open bills']);
	});

	it.each([
		[{ readMe: undefined }, { refused: 'no_read_me' }],
		[{ readMe: { 'Source system': 'MARG' } }, { refused: 'no_version' }],
		[{ readMe: { 'Workbook version': '' } }, { refused: 'no_version' }],
		[{ readMe: { 'Workbook version': '2' } }, { refused: { version: '2' } }],
		[{ readMe: { 'Workbook version': 'one' } }, { refused: { version: 'one' } }]
	] as const)('refuses a workbook that is not v1: %j', (extra, refusal) => {
		expect(readBook(bookOf([], extra), all)).toEqual(refusal);
	});

	it('refuses a v1 workbook with no v1 sheet: there is nothing to review', () => {
		expect(readBook(bookOf([], { sheetNames: ['Read me', 'Lists'] }), all)).toEqual({
			refused: 'no_sheets'
		});
	});

	it('takes the v1 sheets in link order and notes every other sheet, the Read me aside', () => {
		const book = readBook(
			{
				sheetNames: ['Read me', 'Open bills', 'Lists', 'Suppliers'],
				readMe: { ...README, 'Cut-over date': '31/03/2025' },
				sheets: [
					sheet('Open bills', ['Source key'], [{ number: 2, cells: ['OB1'] }]),
					sheet('Suppliers', ['Source key', 'Name'], [{ number: 2, cells: ['S1', 'Zen'] }])
				]
			},
			all
		);
		expect('sheets' in book && book.sheets.map((s) => [s.key, s.name])).toEqual([
			['suppliers', 'Suppliers'],
			['opening_bills', 'Open bills']
		]);
		expect('warnings' in book && book.warnings).toEqual([
			'sheet "Lists" is not a v1 sheet: ignored',
			'the cut-over date "31/03/2025" is not a date (YYYY-MM-DD)'
		]);
	});

	it('maps a sheet by its exact headers: an unknown column warns, a repeated unknown one is ignored', () => {
		const book = readBook(
			bookOf([
				sheet(
					'Suppliers',
					['Source key', 'Name', 'Old code', '', 'Old code', 'Notes', 'City'],
					[{ number: 2, cells: ['S1', 'Zen', 'Z9', '', 'Z8', 'from MARG', ' Pune '] }]
				)
			]),
			all
		);
		if (!('sheets' in book)) throw new Error('refused');
		const [suppliers] = book.sheets;
		expect(suppliers).toMatchObject({
			key: 'suppliers',
			headers: ['Source key', 'Name', 'Old code', 'Notes', 'City'],
			warnings: [
				'Suppliers: column "Old code" is not a v1 column: ignored',
				'Suppliers: column "Old code" appears twice: ignored'
			],
			rows: [
				{
					number: 2,
					cells: {
						'Source key': 'S1',
						Name: 'Zen',
						'Old code': 'Z9',
						Notes: 'from MARG',
						City: 'Pune'
					},
					row: { source_key: 'S1', name: 'Zen', city: 'Pune' },
					warnings: []
				}
			]
		});
		expect(suppliers!.refused).toBeUndefined();
	});

	it('refuses a sheet whose required column is missing, or whose known column appears twice', () => {
		const book = readBook(
			bookOf([
				sheet('Suppliers', ['Source key', 'City']),
				sheet('Products', ['Source key', 'Name', 'Name', 'Notes', 'Notes']),
				// a bill number is a Bill's only: the sheet is read without it
				sheet('Open bills', ['Source key', 'Party key'])
			]),
			all
		);
		if (!('sheets' in book)) throw new Error('refused');
		expect(book.sheets.map((s) => s.refused)).toEqual([
			'the sheet has no "Name" column',
			'the column "Name" appears twice; the column "Notes" appears twice',
			undefined
		]);
		const none = readBook(bookOf([sheet('Batches', ['Name'])]), all);
		expect('sheets' in none && none.sheets[0]!.refused).toBe(
			'the sheet has no "Source key" or "Batch number" column'
		);
	});

	it("undoes a typist's formatting and warns where a value may have been lost", () => {
		const book = readBook(
			bookOf([
				sheet(
					'Suppliers',
					['Source key', 'Name', 'Kind', 'Status', 'Mobile'],
					[{ number: 4, cells: ['S1', 'Zen', 'Maker', 'active', ''], marks: { 4: 'formula' } }]
				),
				sheet(
					'Products',
					['Source key', 'Name', 'HSN', 'Sale rate (₹)', 'Own brand'],
					[
						{
							number: 2,
							cells: ['P1', 'Paracetamol', '3004', '₹1,250.50', 'TRUE'],
							marks: { 2: 'number', 3: { error: '#REF!' } }
						}
					]
				)
			]),
			all
		);
		if (!('sheets' in book)) throw new Error('refused');
		const [suppliers, products] = book.sheets;
		expect(suppliers!.rows[0]).toMatchObject({
			row: { source_key: 'S1', name: 'Zen', kind: 'Maker', status: 'active' },
			warnings: [
				'Suppliers!C4: "Maker" is not one of Manufacturer, Supplier, Packing, Other; LeadKart decides',
				'Suppliers!E4: a formula with no stored value reads as empty; importer columns hold values'
			]
		});
		expect(products!.rows[0]).toMatchObject({
			row: {
				source_key: 'P1',
				name: 'Paracetamol',
				hsn_code: '3004',
				default_sale_rate: '1250.50',
				own_brand: 'yes'
			},
			warnings: [
				'Products!C2: an Excel number: a leading zero may have been lost; type the HSN as text',
				'Products!D2: the Excel error value #REF! reads as empty'
			]
		});
	});

	it('a row with no member value is not a row, and a merge is noted', () => {
		const raw = bookOf([
			sheet(
				'Suppliers',
				['Source key', 'Name', 'Notes'],
				[
					{ number: 2, cells: ['', '', 'a note'] },
					{ number: 3, cells: ['S1', 'Zen', ''] }
				]
			)
		]);
		raw.sheets[0]!.merges = ['A3:B3'];
		const book = readBook(raw, all);
		if (!('sheets' in book)) throw new Error('refused');
		expect(book.sheets[0]!.rows.map((r) => r.number)).toEqual([3]);
		expect(book.sheets[0]!.warnings).toEqual([
			'Suppliers: cells A3:B3 are merged: only A3 holds the value, the others read as empty'
		]);
	});

	it('a sheet the person may not import is read, and not imported', () => {
		const book = readBook(
			bookOf([
				sheet('Suppliers', ['Source key', 'Name'], [{ number: 2, cells: ['S1', 'Zen'] }]),
				sheet('Customers', ['Source key', 'Name'], [{ number: 2, cells: ['C1', 'Om'] }])
			]),
			(key) => key === 'customer_accounts'
		);
		if (!('sheets' in book)) throw new Error('refused');
		expect(book.sheets.map((s) => [s.key, s.denied, s.rows.length])).toEqual([
			['suppliers', true, 1],
			['customer_accounts', false, 1]
		]);
	});
});

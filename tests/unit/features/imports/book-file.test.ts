/**
 * The whole-workbook reader and writer the worker runs (`book/book-file.ts`): a v1 workbook's Read me labels, the sheets
 * asked for with their first row as written (the v1 rules on headers are the main thread's), each row's values with
 * Excel's formatting undone and the storage a warning names; and the result workbook written back.
 */
import { describe, expect, it } from 'vitest';
import { read, utils, write, type WorkSheet } from 'xlsx';
import { parseBook, writeResult } from '#lib/features/imports/book/book-file.ts';
import { MAX_FILE_ROWS } from '#lib/features/imports/types.ts';

/** An .xlsx of `sheets` (name → rows, or a sheet built by the test), as the bytes a file input hands over. */
function xlsx(sheets: Record<string, unknown[][] | WorkSheet>): ArrayBuffer {
	const wb = utils.book_new();
	for (const [name, sheet] of Object.entries(sheets))
		utils.book_append_sheet(wb, Array.isArray(sheet) ? utils.aoa_to_sheet(sheet) : sheet, name);
	return write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
}

const README = [
	['Workbook version', 1],
	['Source system', ' MARG '],
	['Financial year', '2025-26']
];

describe('parseBook', () => {
	it('reads the Read me labels, every sheet name and the sheets asked for, header as written', () => {
		const book = parseBook(
			xlsx({
				'Read me': README,
				Suppliers: [
					[' Source key ', 'Name', 'Name', '', 'Extra'],
					['S1', 'Zen', 'Zen 2', '', 'x'],
					[],
					['S2', 'Acme']
				],
				Lists: [['Kind'], ['Manufacturer']]
			}),
			['Suppliers', 'Products']
		);
		expect(book).toEqual({
			sheetNames: ['Read me', 'Suppliers', 'Lists'],
			readMe: { 'Workbook version': '1', 'Source system': 'MARG', 'Financial year': '2025-26' },
			sheets: [
				{
					name: 'Suppliers',
					headers: ['Source key', 'Name', 'Name', '', 'Extra'],
					rows: [
						{ number: 2, cells: ['S1', 'Zen', 'Zen 2', '', 'x'] },
						{ number: 4, cells: ['S2', 'Acme', '', '', ''] }
					],
					merges: []
				}
			]
		});
	});

	it('reads a workbook without a Read me (the rules refuse it)', () => {
		const book = parseBook(xlsx({ Suppliers: [['Source key']] }), ['Suppliers']);
		expect(book).toMatchObject({ sheetNames: ['Suppliers'], readMe: undefined });
	});

	it('the header is row 1 even when it is blank, and a sheet of nothing has no headers', () => {
		const ws = utils.aoa_to_sheet([[], ['S1', 'Zen']]);
		const book = parseBook(xlsx({ Suppliers: ws, Products: [] }), ['Suppliers', 'Products']);
		expect(book).toMatchObject({
			sheets: [
				{ name: 'Suppliers', headers: ['', ''], rows: [{ number: 2, cells: ['S1', 'Zen'] }] },
				{ name: 'Products', headers: [], rows: [] }
			]
		});
	});

	it('undoes Excel formatting and marks an error value, a formula with no value and a number', () => {
		const ws = utils.aoa_to_sheet([
			['Source key', 'HSN', 'Bill date', 'Name', 'Note'],
			['S1', 401, 46022, '#REF!', 'ok']
		]);
		ws['C2']!.z = 'dd/mm/yyyy';
		ws['D3'] = { t: 'e', v: 42, w: '#N/A' };
		ws['E3'] = { t: 'n', f: 'A1+1' } as WorkSheet[string];
		ws['A3'] = { t: 's', v: 'S2' };
		ws['!ref'] = 'A1:E3';
		ws['!merges'] = [{ s: { r: 1, c: 3 }, e: { r: 1, c: 4 } }];
		const book = parseBook(xlsx({ Batches: ws }), ['Batches']);
		expect(book).toMatchObject({
			sheets: [
				{
					merges: ['D2:E2'],
					rows: [
						{
							number: 2,
							cells: ['S1', '401', '2025-12-31', '', 'ok'],
							marks: { 1: 'number', 2: 'date', 3: { error: '#REF!' } }
						},
						{
							number: 3,
							cells: ['S2', '', '', '', ''],
							marks: { 3: { error: '#N/A' }, 4: 'formula' }
						}
					]
				}
			]
		});
	});

	it('a formula that computes to empty text reads as blank: no mark, no row', () => {
		const ws = utils.aoa_to_sheet([['Source key'], [], ['S2']]);
		ws['A2'] = { t: 's', v: '', f: 'IF(1,"","x")' };
		const book = parseBook(xlsx({ Suppliers: ws }), ['Suppliers']);
		expect(book).toMatchObject({ sheets: [{ rows: [{ number: 3, cells: ['S2'] }] }] });
	});

	it('marks a TRUE/FALSE cell, whose undo depends on its column', () => {
		const ws = utils.aoa_to_sheet([
			['Source key', 'Own brand', 'Name'],
			['P1', true, 'TRUE']
		]);
		const book = parseBook(xlsx({ Products: ws }), ['Products']);
		expect(book).toMatchObject({
			sheets: [{ rows: [{ cells: ['P1', 'TRUE', 'TRUE'], marks: { 1: 'bool' } }] }]
		});
	});

	it('refuses a file that is not an .xlsx, and an .xlsx that does not open', () => {
		const csv = new TextEncoder().encode('Source key\nS1').buffer as ArrayBuffer;
		expect(parseBook(csv, ['Suppliers'])).toBe('not_xlsx');
		const broken = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]).buffer as ArrayBuffer;
		expect(parseBook(broken, ['Suppliers'])).toBe('unreadable');
	});

	it('refuses a sheet over the row limit', () => {
		const rows = Array.from({ length: MAX_FILE_ROWS + 1 }, (_, i) => [`K${i}`]);
		expect(parseBook(xlsx({ Suppliers: [['Source key'], ...rows] }), ['Suppliers'])).toBe(
			'too_many_rows'
		);
	});
});

describe('writeResult', () => {
	it('writes each sheet row by row as an .xlsx', () => {
		const bytes = writeResult([
			{ name: 'Suppliers', rows: [['Title'], ['Source row', 'Source key'], [2, 'S1']] },
			{ name: 'Batches', rows: [['Title']] }
		]);
		const wb = read(new Uint8Array(bytes), { type: 'array' });
		expect(wb.SheetNames).toEqual(['Suppliers', 'Batches']);
		expect(utils.sheet_to_json(wb.Sheets.Suppliers!, { header: 1 })).toEqual([
			['Title'],
			['Source row', 'Source key'],
			[2, 'S1']
		]);
	});
});

/**
 * The result workbook of a whole-workbook import (`book/book-result-sheets.ts`), the CLI's (`cmd/import-workbook/run/result.go`):
 * per sheet a title row, the header (Source row, the sheet's own headers, then what LeadKart made of each row), and
 * each source row as read with its state, reasons (in the importer's words), missing fields, Go's notes, the importer's
 * warnings and the id.
 */
import { describe, expect, it } from 'vitest';
import { RESULT_COLUMNS, resultSheets } from '#lib/features/imports/book/book-result-sheets.ts';
import type { BookSheet } from '#lib/features/imports/book/book.ts';
import { BulkLandedRow } from '#lib/api/generated/contract/purchase.ts';
import type { LandedRow } from '#lib/features/imports/workbook/api.ts';
import { fake } from '../../../support/fake/vitest.ts';

const BATCHES: BookSheet = {
	key: 'batches',
	name: 'Batches',
	headers: ['Source key', 'Product key', 'Notes'],
	rows: [
		{
			number: 2,
			cells: { 'Source key': 'B1', 'Product key': 'P1', Notes: '' },
			row: {},
			warnings: []
		},
		{
			number: 4,
			cells: { 'Source key': 'B2', 'Product key': 'P9', Notes: 'old' },
			row: {},
			warnings: ['Batches!C4: the Excel error value #N/A reads as empty']
		}
	],
	warnings: [],
	forbidden: [],
	denied: false
};

const RECORD = '5d9c8a1e-2b3f-4a5b-8c6d-7e8f9a0b1c2d';

const landed = (row: Partial<LandedRow>): LandedRow =>
	// every column the result writes is set here: the test reads them all
	fake(BulkLandedRow, { reasons: [], notes: [], missing_fields: [], id: undefined, ...row });

describe('resultSheets', () => {
	it("writes each source row with what LeadKart made of it, as the CLI's result workbook does", () => {
		const [sheet] = resultSheets('company.xlsx', [
			{
				sheet: BATCHES,
				outcomes: [
					landed({
						state: 'incomplete',
						id: RECORD,
						missing_fields: [{ field: 'expiry_date', blocks: ['selling', 'invoicing'] }],
						notes: [{ field: 'mrp', code: 'invalid', original: '1,2' }]
					}),
					landed({
						state: 'to_fix',
						reasons: [
							{
								code: 'waiting_for',
								field: 'product_key',
								ref: { kind: 'products', source_key: 'P9' }
							},
							{ code: 'duplicate', record_id: RECORD },
							{ code: 'clashes_with', field: 'batch_number', record_id: RECORD }
						]
					})
				]
			}
		]);
		expect(sheet).toEqual({
			name: 'Batches',
			rows: [
				['LeadKart import of company.xlsx: what each row became'],
				['Source row', 'Source key', 'Product key', 'Notes', ...RESULT_COLUMNS],
				[
					2,
					'B1',
					'P1',
					'',
					'incomplete',
					'',
					'expiry_date (blocks selling, invoicing)',
					'mrp: invalid (was "1,2")',
					'',
					RECORD
				],
				[
					4,
					'B2',
					'P9',
					'old',
					'to fix',
					// the importer's words (`import-refusal-reasons.ts`), where the CLI writes Go's codes; like the CLI's, the file still
					// names the record a reason points at and a code the importer has no words for
					`Waiting for medicine P9. This row cannot be imported. (duplicate) (record ${RECORD}) Batch number is already used by another record. (record ${RECORD})`,
					'',
					'',
					'Batches!C4: the Excel error value #N/A reads as empty',
					''
				]
			]
		});
		expect(RESULT_COLUMNS).toEqual([
			'LeadKart state',
			'Reasons',
			'Missing fields',
			'Notes from LeadKart',
			'Importer warnings',
			'LeadKart id'
		]);
	});

	it('a sheet not sent says why on every row; a row not answered has no state', () => {
		const [refused, stopped] = resultSheets('company.xlsx', [
			{ sheet: { ...BATCHES, refused: 'the sheet has no "Batch number" column' }, outcomes: [] },
			{ sheet: BATCHES, outcomes: [], note: 'not imported: Products failed' }
		]);
		expect(refused!.rows[2]!.slice(4)).toEqual([
			'',
			'',
			'',
			'',
			'sheet refused: the sheet has no "Batch number" column',
			''
		]);
		expect(stopped!.rows[3]![8]).toBe(
			'sheet not imported: Products failed; Batches!C4: the Excel error value #N/A reads as empty'
		);
	});
});

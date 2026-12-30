/**
 * The workbook kinds' gateway (`imports/workbook/api.ts`): one chunk to a per-row bulk endpoint, every row's answer in
 * the one row shape the wizard reads.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BulkLandedRow } from '#lib/api/generated/contract/purchase.ts';
import { SchemaError } from '#lib/api/api-errors.ts';
import { landRows } from '#lib/features/imports/workbook/api.ts';
import { sendSheetChunk } from '#lib/features/imports/workbook/workbook-land.ts';
import { WORKBOOK_SHEETS } from '#lib/features/imports/workbook/workbook-sheets.ts';
import { fake } from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

const IMPORT_ID = '6b0e1c52-7f0a-4d43-9a43-0f6f1d2b8e11';

function answer(body: unknown, status = 200) {
	const fetchMock = vi.fn().mockResolvedValue(
		new Response(JSON.stringify(body), {
			status,
			headers: { 'content-type': status >= 400 ? 'application/problem+json' : 'application/json' }
		})
	);
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}
describe('workbook gateway: one chunk of a per-row kind', () => {
	const COMMAND_ID = '0f8a3c4e-5b6d-4e7f-8a9b-1c2d3e4f5a6b';
	const BODY = {
		dry_run: true,
		import_id: IMPORT_ID,
		file_name: 'suppliers.xlsx',
		last_chunk: true,
		assume_keys: { suppliers: ['S1'] },
		rows: [{ source_key: 'S1', name: 'Asha Pharma' }]
	};
	const RECORD = '5d9c8a1e-2b3f-4a5b-8c6d-7e8f9a0b1c2d';
	const THREE = {
		...BODY,
		rows: [BODY.rows[0], { source_key: 'S2', name: '' }, { source_key: 'S3', name: 'Om' }]
	};

	it("posts the body with X-Command-Id to the kind's route", async () => {
		const fetchMock = answer({
			import_id: IMPORT_ID,
			results: [fake(BulkLandedRow, { index: 0, state: 'created' })]
		});
		await sendSheetChunk(WORKBOOK_SHEETS.suppliers, BODY, COMMAND_ID);
		const [url, init] = fetchMock.mock.calls[0]!;
		expect(new URL(String(url), 'http://x').pathname).toBe('/api/v1/purchase/suppliers/bulk');
		expect(new Headers((init as RequestInit).headers).get('X-Command-Id')).toBe(COMMAND_ID);
		expect(JSON.parse(String((init as RequestInit).body))).toEqual(BODY);
	});

	it('answers every state as one row shape: reasons by field (the row itself under ""), notes, the missing fields', async () => {
		answer({
			import_id: IMPORT_ID,
			results: [
				fake(BulkLandedRow, {
					index: 0,
					state: 'incomplete',
					id: RECORD,
					missing_fields: [{ field: 'drug_licence', blocks: ['receiving_goods'] }],
					notes: [{ field: 'gstin', code: 'invalid', original: '27ABC' }],
					reasons: undefined
				}),
				fake(BulkLandedRow, {
					index: 1,
					state: 'to_fix',
					id: undefined,
					reasons: [
						{ code: 'required', field: 'name' },
						{ code: 'too_long', field: 'name' },
						{ code: 'duplicate_in_workbook', ref: { kind: 'suppliers', source_key: 'S1' } }
					],
					notes: undefined,
					missing_fields: undefined
				}),
				fake(BulkLandedRow, {
					index: 2,
					state: 'already_there',
					id: RECORD,
					reasons: undefined,
					notes: undefined,
					missing_fields: undefined
				})
			]
		});
		await expect(sendSheetChunk(WORKBOOK_SHEETS.suppliers, THREE, COMMAND_ID)).resolves.toEqual({
			refused: false,
			results: [
				{
					index: 0,
					state: 'incomplete',
					id: RECORD,
					notes: [{ field: 'gstin', code: 'invalid', original: '27ABC' }],
					missing: ['drug_licence']
				},
				{
					index: 1,
					state: 'to_fix',
					errors: { name: ['required', 'too_long'], '': ['duplicate_in_workbook'] }
				},
				{ index: 2, state: 'already_there', id: RECORD }
			]
		});
	});

	it('a per-row commit is never refused: any failure stays an error', async () => {
		answer({ type: 'about:blank', status: 409, error: 'import_conflict' }, 409);
		await expect(sendSheetChunk(WORKBOOK_SHEETS.suppliers, BODY, COMMAND_ID)).rejects.toMatchObject(
			{ code: 'import_conflict' }
		);
	});

	it('refuses an answer that is not the contract', async () => {
		answer({ import_id: IMPORT_ID, results: [{ index: 0, source_key: 'S1', state: 'maybe' }] });
		await expect(sendSheetChunk(WORKBOOK_SHEETS.suppliers, BODY, COMMAND_ID)).rejects.toThrow();
	});

	it('keeps the import the chunk names: an answer for another import is not the contract', async () => {
		answer({ import_id: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d', results: [] });
		await expect(
			sendSheetChunk(WORKBOOK_SHEETS.suppliers, BODY, COMMAND_ID)
		).rejects.toBeInstanceOf(SchemaError);
		answer({ import_id: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d', results: [] });
		await expect(landRows('/v1/purchase/suppliers/bulk', BODY, COMMAND_ID)).rejects.toBeInstanceOf(
			SchemaError
		);
	});

	it('refuses an answer that does not name every row it was sent once, by its place', async () => {
		const row = (index: number) => fake(BulkLandedRow, { index, state: 'created' });
		for (const results of [
			[row(0)],
			[row(0), row(1), row(2), row(3)],
			[row(0), row(1), row(3)],
			[row(0), row(0), row(1)]
		]) {
			answer({ import_id: IMPORT_ID, results });
			await expect(
				landRows('/v1/purchase/suppliers/bulk', THREE, COMMAND_ID),
				JSON.stringify(results.map((r) => r.index))
			).rejects.toBeInstanceOf(SchemaError);
		}
	});

	it('lands rows as Go wrote them: reasons with their refs, gaps with what they block', async () => {
		const row = fake(BulkLandedRow, {
			index: 0,
			state: 'to_fix',
			reasons: [
				{ code: 'waiting_for', field: 'product_key', ref: { kind: 'products', source_key: 'P9' } }
			],
			missing_fields: [{ field: 'expiry_date', blocks: ['selling'] }]
		});
		const fetchMock = answer({ import_id: IMPORT_ID, results: [row] });
		const rows = await landRows('/v1/inventory/batches/bulk', BODY, COMMAND_ID);
		expect(rows).toEqual([
			expect.objectContaining({ reasons: row.reasons, missing_fields: row.missing_fields })
		]);
		const [, init] = fetchMock.mock.calls[0]!;
		expect(new Headers((init as RequestInit).headers).get('X-Command-Id')).toBe(COMMAND_ID);
	});
});

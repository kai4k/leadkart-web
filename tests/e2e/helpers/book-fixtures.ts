import { write, utils } from 'xlsx';
import type { MockFixture } from './mock';
import { fake } from '../../support/fake/playwright';
import { BulkLandedRow } from '../../../src/lib/api/generated/openapi-zod';

/** A workbook of `sheets` (in this order) after its Read me, as the bytes a file input hands over. */
export function workbook(sheets: Record<string, unknown[][]>, version: unknown = 1) {
	const wb = utils.book_new();
	const readMe = [
		['Workbook version', version],
		['Source system', 'MARG']
	];
	utils.book_append_sheet(wb, utils.aoa_to_sheet(readMe), 'Read me');
	for (const [name, rows] of Object.entries(sheets))
		utils.book_append_sheet(wb, utils.aoa_to_sheet(rows), name);
	return {
		name: 'company.xlsx',
		mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
		buffer: write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer
	};
}

/** Go's answer to a chunk of `n` rows (two): all land, unless `toFix` says which is still to fix. */
export const answer = (path: string, toFix?: number, n = 2): MockFixture => ({
	method: 'POST',
	path,
	status: 200,
	headers: { 'cache-control': 'no-store' },
	echo: ['import_id'],
	body: {
		import_id: '00000000-0000-4000-8000-00000000f001',
		results: Array.from({ length: n }, (_, index) =>
			fake(BulkLandedRow, {
				index,
				source_key: `K${index}`,
				state: index === toFix ? 'to_fix' : 'created',
				...(index === toFix ? { id: undefined } : {}),
				missing_fields: [],
				reasons: index === toFix ? [{ code: 'required', field: 'name' }] : [],
				notes: []
			})
		)
	}
});

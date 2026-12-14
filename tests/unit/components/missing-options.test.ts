/**
 * A list's "Missing" filter options from a kind's gap words (review I-3): one builder for every list that filters by a
 * gap (purchase payables and suppliers, payments' opening bills, leads' customers, inventory's products and batches).
 */
import { describe, expect, it } from 'vitest';
import { missingOptions } from '#lib/components/feedback/missing-options.ts';

const WORDS = { hsn_code: { name: 'HSN' }, address: { name: 'address', article: 'an' } } as const;

describe('missingOptions', () => {
	it('each gap field is an option, said "No <field>"', () => {
		expect(missingOptions(WORDS)).toEqual([
			{ value: 'hsn_code', label: 'No HSN' },
			{ value: 'address', label: 'No address' }
		]);
	});
	it("a part's gaps carry its prefix and its own words", () => {
		expect(missingOptions({ mrp: { name: 'MRP' } }, 'batch.', 'A batch with no')).toEqual([
			{ value: 'batch.mrp', label: 'A batch with no MRP' }
		]);
	});
});

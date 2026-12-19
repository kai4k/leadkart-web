/**
 * The Medicines list's config (W3 lists, row L9): every filter is a Go query parameter, every sort is Go's, and each
 * stock view keeps its own forced narrowing on top of the chosen filters.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { MEDICINES_LIST } from '#lib/features/inventory/list-config.ts';
import { productListParams } from '#lib/features/inventory/view-models.ts';
import { EXPIRING_SOON_DAYS } from '#lib/features/inventory/views.ts';
import { U } from './factories';

type Operation = { parameters: { name?: string; schema?: unknown }[]; 'x-view-sorts'?: unknown };
const doc = parse(readFileSync('src/lib/api/generated/openapi.yaml', 'utf8')) as {
	paths: Record<string, Record<string, Operation>>;
};

describe('medicine filters that were web-only now send Go params', () => {
	it('every chosen filter and the sort', () => {
		expect(
			productListParams(
				'medicines',
				{
					category: ['Analgesic'],
					dosage_form: ['Tablet', 'Syrup'],
					manufacturer: [' Cipla '],
					schedule: [U(1)],
					gst_rate: [U(2)],
					hsn: '3004',
					out_of_stock: 'true',
					quarantined: 'true',
					own_brand: 'true',
					expiring_within_days: '30'
				},
				'',
				'name:asc'
			)
		).toEqual({
			status: 'active',
			category: ['Analgesic'],
			dosage_form: ['Tablet', 'Syrup'],
			manufacturer: ['Cipla'],
			schedule: [U(1)],
			gst_rate: [U(2)],
			hsn: '3004',
			out_of_stock: true,
			quarantined: true,
			own_brand: true,
			expiring_within_days: 30,
			sort: 'name:asc'
		});
	});

	it("a view's own narrowing wins over the filter", () => {
		expect(productListParams('expiring', { expiring_within_days: '7' })).toEqual({
			status: 'active',
			expiring_within_days: EXPIRING_SOON_DAYS
		});
	});

	it('the URL refuses what Go would answer 400 for', () => {
		const accept = MEDICINES_LIST.accept;
		expect(accept.schedule(U(1))).toBe(true);
		expect(accept.schedule('H1')).toBe(false);
		expect(accept.gst_rate('5')).toBe(false);
		expect(accept.hsn('30049099')).toBe(true);
		expect(accept.hsn('30A4')).toBe(false);
		expect(accept.manufacturer('x'.repeat(201))).toBe(false);
		expect(accept.expiring_within_days('0')).toBe(false);
		expect(accept.out_of_stock('yes')).toBe(false);
	});

	it('its key is Go’s', () => {
		expect(MEDICINES_LIST.key).toBe('inventory.products');
	});
});

describe('each stock view offers its x-view-sorts', () => {
	const op = doc.paths['/api/v1/inventory/products'].get;
	const sort = op.parameters.find((p) => p.name === 'sort')!.schema;

	it('Go narrows no view of this list, so every view offers its whole enum', () => {
		expect(op['x-view-sorts']).toBeUndefined();
		const enumOf = JSON.stringify(sort).match(/"enum":\[([^\]]+)\]/)![1];
		const offered = (MEDICINES_LIST.sort as unknown as { options: { value: string }[] }).options;
		expect(offered.map((o) => o.value).sort()).toEqual(
			(JSON.parse(`[${enumOf}]`) as string[]).sort()
		);
	});
});

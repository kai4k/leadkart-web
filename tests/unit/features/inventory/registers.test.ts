/**
 * The batch and movement registers (W3 lists, rows L10a and L10b): every filter and sort is a Go query parameter, the
 * sorts are Go's own, and a hand-edited URL value Go would refuse is read as absent.
 */
import { fake } from '../../../support/fake/vitest.ts';
import { capabilitiesSchema } from '#lib/features/auth/schemas.ts';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { BATCHES_LIST, MOVEMENTS_LIST } from '#lib/features/inventory/register-config.ts';
import {
	batchRegisterParams,
	movementRegisterParams
} from '#lib/features/inventory/register-view-models.ts';
import { stockViews } from '#lib/features/inventory/views.ts';
import { P } from '#lib/features/auth/index.ts';
import { U } from './inventory-record-factories';

type Operation = { parameters: { name?: string; schema?: unknown }[]; 'x-view-sorts'?: unknown };
const doc = parse(readFileSync('src/lib/api/generated/openapi.yaml', 'utf8')) as {
	paths: Record<string, Record<string, Operation>>;
};

describe.each([
	['/api/v1/inventory/batches', BATCHES_LIST],
	['/api/v1/inventory/movements', MOVEMENTS_LIST]
])('%s', (path, config) => {
	const op = doc.paths[path].get;

	it("has Go's list key and offers Go's whole sort enum (no x-view-sorts)", () => {
		expect(config.key).toBe((op as unknown as { 'x-list-key': string })['x-list-key']);
		expect(op['x-view-sorts']).toBeUndefined();
		const schema = op.parameters.find((p) => p.name === 'sort')!.schema;
		const enumOf = JSON.stringify(schema).match(/"enum":\[([^\]]+)\]/)![1];
		const offered = (config.sort as unknown as { options: { value: string }[] }).options;
		expect(offered.map((o) => o.value).sort()).toEqual(
			(JSON.parse(`[${enumOf}]`) as string[]).sort()
		);
	});
});

describe('the register params', () => {
	it('every batch filter, the typed batch number and the sort', () => {
		expect(
			batchRegisterParams(
				{
					product_id: U(1),
					status: 'quarantined',
					has_stock: 'true',
					expiring_within_days: '0',
					expiry_from: '2027-01-01',
					expiry_to: '2027-03-31',
					maker: ' Cipla '
				},
				' AB1 ',
				'quantity:desc'
			)
		).toEqual({
			product_id: U(1),
			status: 'quarantined',
			has_stock: true,
			expiring_within_days: 0,
			expiry_from: '2027-01-01',
			expiry_to: '2027-03-31',
			maker: 'Cipla',
			q: 'AB1',
			sort: 'quantity:desc'
		});
		expect(batchRegisterParams({})).toEqual({});
	});

	it('every movement filter and the sort', () => {
		expect(
			movementRegisterParams(
				{
					type: ['inbound', 'write_off'],
					product_id: U(1),
					batch_id: U(2),
					occurred_from: '2027-01-01',
					occurred_to: '2027-01-02'
				},
				'occurred:asc'
			)
		).toEqual({
			type: ['inbound', 'write_off'],
			product_id: U(1),
			batch_id: U(2),
			occurred_from: '2027-01-01',
			occurred_to: '2027-01-02',
			sort: 'occurred:asc'
		});
		expect(movementRegisterParams({ type: [] })).toEqual({});
	});

	it('the URL refuses what Go would answer 400 for', () => {
		expect(BATCHES_LIST.accept.status('sellable')).toBe(true);
		expect(BATCHES_LIST.accept.status('held')).toBe(false);
		expect(BATCHES_LIST.accept.product_id('12')).toBe(false);
		expect(BATCHES_LIST.accept.expiry_from('2027-02-30')).toBe(false);
		expect(BATCHES_LIST.accept.expiring_within_days('36501')).toBe(false);
		expect(BATCHES_LIST.accept.maker('x'.repeat(101))).toBe(false);
		expect(MOVEMENTS_LIST.accept.type('inbound')).toBe(true);
		expect(MOVEMENTS_LIST.accept.type('rebatch')).toBe(false);
		expect(MOVEMENTS_LIST.accept.batch_id('x')).toBe(false);
	});
});

describe('the section nav', () => {
	const caps = (...permissions: string[]) =>
		fake(capabilitiesSchema, { effective_permissions: permissions, is_super_user: false });

	it('offers the registers only to a stock reader', () => {
		const labels = (...held: string[]) => stockViews(caps(...held)).map((v) => v.label);
		expect(labels(P.inventoryCatalogRead, P.inventoryStockRead)).toEqual(
			expect.arrayContaining(['Batches', 'Movements'])
		);
		expect(labels(P.inventoryCatalogRead)).not.toContain('Batches');
	});
});

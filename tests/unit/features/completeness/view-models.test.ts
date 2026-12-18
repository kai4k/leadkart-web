/**
 * "Complete your data": Go's counts (`GET /data-completeness`) as the lines the card and the page show. Go owns the
 * order of `fields` (blocking first, then the most records), so the lines keep it; a batch field counts the PRODUCTS
 * with such a batch; every line opens the list its count is.
 */
import { describe, expect, it, vi } from 'vitest';
import {
	cardLines,
	companyLines,
	completenessLines,
	isComplete,
	toFixLines
} from '#lib/features/completeness/view-models.ts';
import { ImportRowKind } from '#lib/api/generated/contract/imports.ts';
import { fakeDataCompleteness } from '../../../support/fake/vitest.ts';

// the real route ids filled in, as SvelteKit does (the default stub hands the route id back)
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));

const NOTHING = { fields: [], company: { missing: [] }, to_fix: [] };

describe('completenessLines', () => {
	const dto = () =>
		fakeDataCompleteness({
			...NOTHING,
			fields: [
				{ kind: 'customer', field: 'phone', records: 579, blocks: ['calling'] },
				{ kind: 'product', field: 'hsn_code', records: 30, blocks: ['quoting', 'invoicing'] },
				{ kind: 'batch', field: 'expiry_date', records: 1, blocks: ['selling'] },
				{ kind: 'supplier', field: 'drug_licence', records: 3, blocks: ['receiving_goods'] },
				{ kind: 'product', field: 'dosage_form', records: 612, blocks: [] }
			]
		});

	it('writes the spec lines, in the order Go sent them', () => {
		expect(completenessLines(dto()).map((l) => `${l.text} · ${l.blocks}`)).toEqual([
			'579 customers have no mobile · blocks calls and WhatsApp',
			'30 products have no HSN · blocks quoting and invoicing them',
			'1 product has a batch with no expiry · blocks selling them',
			'3 suppliers have no drug licence · blocks receiving goods from them',
			'612 products have no dosage form · blocks nothing'
		]);
	});

	it('opens the list each count is', () => {
		expect(completenessLines(dto()).map((l) => l.href)).toEqual([
			'/leads?missing=phone',
			'/inventory/medicines?missing=hsn_code',
			'/inventory/medicines?missing=batch.expiry_date',
			'/purchase/suppliers?missing=drug_licence&active=active',
			'/inventory/medicines?missing=dosage_form'
		]);
	});

	it('says which lines stop work, so the rest are shown without alarm', () => {
		expect(completenessLines(dto()).map((l) => l.blocking)).toEqual([
			true,
			true,
			true,
			true,
			false
		]);
	});
});

// lane OW: an imported customer nobody owns yet misses its owner; it blocks nothing
it('a customer without an owner is a line of its own, opening the customers that miss one', () => {
	const [line] = completenessLines(
		fakeDataCompleteness({
			...NOTHING,
			fields: [{ kind: 'customer', field: 'owner', records: 12, blocks: [] }]
		})
	);
	expect(`${line!.text} · ${line!.blocks}`).toBe('12 customers have no owner · blocks nothing');
	expect(line!.href).toBe('/leads?missing=owner');
	expect(line!.blocking).toBe(false);
});

// lanes OA and LN (BFF 5ab, 5ac): rows that only lack data land; their gaps are lines that open the records to fill
it('the new gaps: a numberless batch, an uncounted opening stock, a stateless supplier, an opening bill without a number', () => {
	const lines = completenessLines(
		fakeDataCompleteness({
			...NOTHING,
			fields: [
				{ kind: 'supplier', field: 'state', records: 2, blocks: ['purchasing'] },
				{ kind: 'batch', field: 'batch_number', records: 3, blocks: ['selling', 'invoicing'] },
				{ kind: 'batch', field: 'opening_stock', records: 1, blocks: [] },
				{ kind: 'opening_receivable', field: 'bill_number', records: 4, blocks: [] },
				{ kind: 'opening_payable', field: 'bill_number', records: 1, blocks: [] }
			]
		})
	);
	expect(lines.map((l) => `${l.text} · ${l.blocks}`)).toEqual([
		'2 suppliers have no state · blocks buying them',
		'3 products have a batch with no batch number · blocks selling and invoicing them',
		'1 product has a batch with no counted opening stock · blocks nothing',
		'4 customer opening bills have no bill number · blocks nothing',
		'1 supplier opening bill has no bill number · blocks nothing'
	]);
	expect(lines.map((l) => [l.href, l.place])).toEqual([
		['/purchase/suppliers?missing=state&active=active', 'purchase'],
		['/inventory/medicines?missing=batch.batch_number', 'stock'],
		['/inventory/medicines?missing=batch.opening_stock', 'stock'],
		['/payments/due?missing=bill_number', 'payments'],
		['/purchase/payables?missing=bill_number', 'purchase']
	]);
});

describe('the company and the import inbox', () => {
	it('the company profile’s gaps open the section that holds the field', () => {
		const dto = fakeDataCompleteness({
			...NOTHING,
			company: {
				missing: [
					{ field: 'gstin', blocks: ['quoting', 'invoicing', 'purchasing'] },
					{ field: 'address', blocks: [] }
				]
			}
		});
		expect(companyLines(dto).map((l) => [`${l.text} · ${l.blocks}`, l.href])).toEqual([
			[
				'Your company has no GSTIN · blocks quoting, invoicing and buying',
				'/settings/tenant/statutory'
			],
			['Your company has no address · blocks nothing', '/settings/tenant/contact']
		]);
	});

	it('rows an import could not place wait in their app’s Import inbox', () => {
		const dto = fakeDataCompleteness({
			...NOTHING,
			to_fix: [
				{ kind: 'products', rows: 14 },
				{ kind: 'suppliers', rows: 1 },
				{ kind: 'opening_receivables', rows: 2 },
				{ kind: 'opening_payables', rows: 3 }
			]
		});
		expect(toFixLines(dto).map((l) => [l.text, l.href])).toEqual([
			['14 products wait in the Import inbox', '/inventory/import-inbox'],
			['1 supplier waits in the Import inbox', '/purchase/import-inbox'],
			['2 customer bills wait in the Import inbox', '/payments/import-inbox'],
			['3 supplier bills wait in the Import inbox', '/purchase/import-inbox']
		]);
	});
});

describe('the card', () => {
	it('leads with what stops work: the company’s, then the records’', () => {
		const dto = fakeDataCompleteness({
			...NOTHING,
			company: { missing: [{ field: 'pan', blocks: [] }] },
			fields: [
				{ kind: 'product', field: 'gst_rate', records: 4, blocks: ['quoting'] },
				{ kind: 'product', field: 'pack_size', records: 9, blocks: [] }
			]
		});
		expect(cardLines(dto, 2).map((l) => l.text)).toEqual([
			'4 products have no GST rate',
			'Your company has no PAN'
		]);
	});

	it('is complete when nothing is missing and nothing waits', () => {
		expect(isComplete(fakeDataCompleteness(NOTHING))).toBe(true);
		expect(
			isComplete(fakeDataCompleteness({ ...NOTHING, to_fix: [{ kind: 'batches', rows: 1 }] }))
		).toBe(false);
	});
});

describe('every import kind', () => {
	it('completeness labels every import kind', () => {
		const dto = fakeDataCompleteness({
			...NOTHING,
			to_fix: ImportRowKind.options.map((kind) => ({ kind, rows: 2 }))
		});
		const lines = toFixLines(dto);
		expect(lines).toHaveLength(ImportRowKind.options.length);
		for (const line of lines) {
			expect(line.text, line.key).toMatch(/^2 [a-z -]+ wait in the Import inbox$/);
			expect(line.href, line.key).toMatch(/\/import-inbox$/);
		}
	});
});

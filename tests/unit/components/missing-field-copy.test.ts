/**
 * The sentence an action stopped by a missing field shows (422 `missing_field`): the field, the record by its name and
 * what the person wanted to do, worded here from Go's codes, never Go's own text.
 */
import { describe, expect, it } from 'vitest';
import { describeMissing, missingItems } from '#lib/components/feedback/missing-field-copy.ts';

const ID = '00000000-0000-4000-8000-000000000001';

describe('describeMissing', () => {
	it('names the record and the action it blocks', () => {
		expect(
			describeMissing({
				kind: 'product',
				record_id: ID,
				record_name: 'NEMOCIN 500 INJ',
				field: 'hsn_code',
				action: 'invoicing'
			})
		).toBe('Add an HSN to NEMOCIN 500 INJ to invoice it');
	});

	it('a customer is "them", and calling covers WhatsApp', () => {
		expect(
			describeMissing({
				kind: 'customer',
				record_id: ID,
				record_name: 'Sharma Medicals',
				field: 'phone',
				action: 'calling'
			})
		).toBe('Add a mobile to Sharma Medicals to call or WhatsApp them');
	});

	it('a kind, a field and an action Go adds after this build keep words of their own', () => {
		expect(
			describeMissing({
				// @ts-expect-error a kind this build does not know
				kind: 'warehouse',
				record_id: ID,
				record_name: 'Bhiwandi',
				field: 'fssai_licence',
				// @ts-expect-error an action this build does not know
				action: 'stock_transfer'
			})
		).toBe('Add the fssai licence to Bhiwandi to stock transfer');
	});

	it('a batch is named by its number', () => {
		expect(
			describeMissing({
				kind: 'batch',
				record_id: ID,
				record_name: 'PCM-2211',
				field: 'expiry_date',
				action: 'selling'
			})
		).toBe('Add an expiry to batch PCM-2211 to sell it');
	});

	it('the company is the company profile, whatever its name', () => {
		expect(
			describeMissing({
				kind: 'company',
				record_id: ID,
				record_name: 'Acme Pharma Pvt Ltd',
				field: 'gstin',
				action: 'quoting'
			})
		).toBe('Add a GSTIN to the company profile to quote');
	});

	it('a record with no name is "this" record; an unknown field keeps its words', () => {
		expect(
			describeMissing({
				kind: 'supplier',
				record_id: ID,
				record_name: '',
				field: 'fssai_licence',
				action: 'receiving_goods'
			})
		).toBe('Add the fssai licence to this supplier to receive goods from them');
	});
});

describe('one record’s gaps', () => {
	it('are worded for the tray: the field, and what it blocks for that one record', () => {
		expect(
			missingItems('product', [
				{ field: 'hsn_code', blocks: ['quoting', 'invoicing'] },
				{ field: 'dosage_form', blocks: [] }
			]).map((i) => [i.field, i.reason, i.blocking])
		).toEqual([
			['HSN', 'blocks quoting and invoicing it', true],
			['dosage form', 'blocks nothing', false]
		]);
		expect(missingItems('customer', [{ field: 'phone', blocks: ['calling'] }])[0]?.reason).toBe(
			'blocks calls and WhatsApp'
		);
	});
});

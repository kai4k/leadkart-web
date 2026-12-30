/**
 * Go's bulk reasons in words (`imports/import-refusal-reasons.ts`): one sentence per code, the field's label leading it, read by the
 * wizard (per-kind pages, users), the whole workbook's result and the Import inbox. A field is named by its column, by
 * the name a sheet gives Go's own field, else "This value"; a row waiting for a parent names it.
 */
import { describe, expect, it } from 'vitest';
import {
	fieldLabel,
	landingReasonText,
	reasonCopy,
	sheetNames
} from '#lib/features/imports/import-refusal-reasons.ts';
import { WORKBOOK_SHEETS } from '#lib/features/imports/workbook/workbook-sheets.ts';

const batches = sheetNames(WORKBOOK_SHEETS.batches);
const customers = sheetNames(WORKBOOK_SHEETS.customers);

describe('reasonCopy', () => {
	it('one wording per shared code, the label leading it', () => {
		expect(reasonCopy('required', 'Name')).toBe('Name is required.');
		expect(reasonCopy('invalid', 'Name')).toBe('Name is not valid.');
		expect(reasonCopy('too_long', 'Name')).toBe('Name is too long.');
		expect(reasonCopy('invalid_characters', 'Name')).toBe(
			'Name holds a character that cannot be saved.'
		);
		expect(reasonCopy('duplicate_in_import', 'Name')).toBe(
			'Name appears more than once in the file.'
		);
		expect(reasonCopy('clashes_with', 'SKU')).toBe('SKU is already used by another record.');
		expect(reasonCopy('waiting_for', 'Product key')).toBe(
			'Product key names a record that is not imported yet.'
		);
		expect(reasonCopy('parent_dismissed', 'Product key')).toBe(
			'Product key names a record that was dismissed from the Import inbox.'
		);
		expect(reasonCopy('not_whole', 'Opening stock')).toBe('Opening stock must be a whole number.');
		expect(reasonCopy('duplicate_in_workbook', 'Source key')).toBe(
			'This source key is on an earlier row: the first row is imported.'
		);
	});

	it('a code nobody knows still reads as a sentence, never Go text', () => {
		expect(reasonCopy('what_is_this', 'Name')).toBe('This row cannot be imported.');
		// an inherited member of a plain object is not a code
		expect(reasonCopy('constructor', 'Name')).toBe('This row cannot be imported.');
	});
});

describe('fieldLabel', () => {
	it("names a field by its column, by the sheet's name for Go's own field, else This value", () => {
		expect(fieldLabel(batches, 'batch_number')).toBe('Batch number');
		expect(fieldLabel(batches, 'source_key')).toBe('Source key');
		// Go's `expiry_date` is the Expiry (YYYY-MM) column, named without its format hint
		expect(fieldLabel(batches, 'expiry_date')).toBe('Expiry');
		// a field no column carries, named by the sheet
		expect(fieldLabel(customers, 'state_code')).toBe('State');
		expect(fieldLabel(batches, 'nothing_like_it')).toBe('This value');
		expect(fieldLabel(batches, '')).toBe('This value');
	});
});

describe('landingReasonText', () => {
	it('a reason in words, its field by its column', () => {
		expect(landingReasonText({ code: 'required', field: 'batch_number' }, batches)).toBe(
			'Batch number is required.'
		);
		expect(landingReasonText({ code: 'invalid', field: 'mrp' }, batches)).toBe(
			'MRP (₹) is not valid.'
		);
	});

	it('a row waiting for a parent names it by its kind and key', () => {
		const waiting = (kind: string, key = 'K1') =>
			landingReasonText(
				{ code: 'waiting_for', field: 'product_key', ref: { kind, source_key: key } },
				batches
			);
		expect(waiting('products', 'P9')).toBe('Waiting for medicine P9.');
		expect(waiting('suppliers')).toBe('Waiting for supplier K1.');
		expect(waiting('customers')).toBe('Waiting for customer K1.');
		expect(waiting('customer_accounts')).toBe('Waiting for customer account K1.');
		expect(waiting('something_else')).toBe('Waiting for record K1.');
		expect(waiting('products', '')).toBe('Waiting for medicine with no key.');
	});
});

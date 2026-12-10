/**
 * The Import inbox's pure parts: which kinds each app's inbox holds, why a row is held (one sentence per reason
 * code), the fields a row is edited by (a keyed table over Go's bulk rows, the source key never among them), the
 * list row and the payload a retry sends.
 */
import { describe, expect, it } from 'vitest';
import {
	BulkImportBatchRow,
	BulkImportCustomerRow,
	BulkImportOpeningBillRow,
	BulkImportProductRow,
	BulkImportSupplierRow
} from '#lib/api/generated/openapi-zod.ts';
import { ROW_FIELDS } from '#lib/features/imports/inbox/row-fields.ts';
import {
	INBOX_KINDS,
	editValues,
	inboxRow,
	reasonText,
	retryPayload,
	rowFacts
} from '#lib/features/imports/inbox/view-models.ts';
import { fakeInboxRow } from '../../../support/fake/vitest.ts';

describe('INBOX_KINDS', () => {
	it("each app's inbox holds the kinds its import permission lands", () => {
		expect(INBOX_KINDS).toEqual({
			purchase: ['suppliers'],
			stock: ['products', 'batches'],
			payments: ['customer_accounts', 'opening_bills']
		});
	});
});

describe('reasonText', () => {
	it('explains each reason', () => {
		expect(reasonText({ code: 'waiting_for', ref: { kind: 'products', source_key: 'P9' } })).toBe(
			'Waiting for product P9'
		);
		expect(reasonText({ code: 'duplicate_in_workbook' })).toBe('Duplicate in the workbook');
		expect(reasonText({ code: 'clashes_with', field: 'sku' })).toBe(
			'Clashes with an existing record'
		);
		expect(reasonText({ code: 'parent_dismissed' })).toBe('Its parent was dismissed');
	});

	it('names the field by its workbook column for the kind', () => {
		expect(reasonText({ code: 'required', field: 'batch_number' }, 'batches')).toBe(
			'Batch number is missing'
		);
		expect(reasonText({ code: 'invalid', field: 'mrp' }, 'batches')).toBe('MRP (₹) is not valid');
		expect(reasonText({ code: 'not_whole', field: 'opening_stock' }, 'batches')).toBe(
			'Opening stock must be a whole number'
		);
		expect(reasonText({ code: 'too_long', field: 'source_key' }, 'suppliers')).toBe(
			'Source key is too long'
		);
	});

	it('says every parent kind by its own name', () => {
		const waiting = (kind: string) =>
			reasonText({ code: 'waiting_for', ref: { kind, source_key: 'K1' } });
		expect(waiting('suppliers')).toBe('Waiting for supplier K1');
		expect(waiting('customer_accounts')).toBe('Waiting for customer K1');
	});

	it('a code it does not know still names the field, never Go text', () => {
		expect(reasonText({ code: 'gst_rate_not_active', field: 'gst_percent' }, 'products')).toBe(
			'GST % cannot be used: gst rate not active'
		);
	});
});

describe('ROW_FIELDS', () => {
	it('never offers the source key or the kind for editing', () => {
		for (const fields of Object.values(ROW_FIELDS))
			expect(fields.map((f) => f.member)).not.toContain('source_key');
	});

	it.each([
		['suppliers', BulkImportSupplierRow],
		['products', BulkImportProductRow],
		['batches', BulkImportBatchRow],
		['customer_accounts', BulkImportCustomerRow],
		['opening_bills', BulkImportOpeningBillRow]
	] as const)('%s: every other member of the bulk row is editable', (kind, schema) => {
		const members = Object.keys(schema.shape).filter((m) => m !== 'source_key');
		expect(ROW_FIELDS[kind].map((f) => f.member).sort()).toEqual(members.sort());
	});
});

describe('inboxRow', () => {
	it('an open row is named by its record and says why it waits', () => {
		const row = inboxRow(
			fakeInboxRow({
				kind: 'products',
				source_key: 'P9',
				status: 'open',
				payload: { name: 'Paracetamol 500' },
				reasons: [{ code: 'clashes_with', field: 'sku' }]
			})
		);
		expect(row.title).toBe('Paracetamol 500');
		expect(row.sub).toBe('SKU: Clashes with an existing record');
		expect(row.meta).toContain('Product P9');
		expect(row.stateLabel).toBe('To fix');
	});

	it('a row waiting for its parent says Waiting', () => {
		const row = inboxRow(
			fakeInboxRow({
				kind: 'batches',
				source_key: 'B1',
				status: 'open',
				payload: { batch_number: 'NX01' },
				waiting_for: { kind: 'products', source_key: 'P9' },
				reasons: [
					{ code: 'waiting_for', field: 'product_key', ref: { kind: 'products', source_key: 'P9' } }
				]
			})
		);
		expect(row.title).toBe('NX01');
		expect(row.sub).toBe('Waiting for product P9');
		expect(row.stateLabel).toBe('Waiting');
	});

	it('resolved and dismissed rows say how they ended', () => {
		expect(
			inboxRow(fakeInboxRow({ status: 'resolved', resolved_state: 'incomplete' })).stateLabel
		).toBe('Resolved');
		const dismissed = inboxRow(fakeInboxRow({ status: 'dismissed', dismiss_reason: 'Not ours' }));
		expect(dismissed.stateLabel).toBe('Dismissed');
		expect(dismissed.sub).toBe('Dismissed: Not ours');
	});
});

describe('editing a row', () => {
	const row = fakeInboxRow({
		id: '00000000-0000-4000-8000-0000000000e1',
		kind: 'products',
		source_key: 'P9',
		payload: { source_key: 'P9', name: 'Paracetamol 500', sku: 'PCM-1' }
	});

	it('the form starts from the payload, every field a string', () => {
		const values = editValues(row);
		expect(values.sku).toBe('PCM-1');
		expect(values.hsn_code).toBe('');
		expect(Object.keys(values)).not.toContain('source_key');
	});

	it('a retry sends the whole row with its own key', () => {
		expect(retryPayload(row, { ...editValues(row), sku: 'PCM-2' })).toMatchObject({
			source_key: 'P9',
			name: 'Paracetamol 500',
			sku: 'PCM-2'
		});
	});

	it('the facts list the filled cells by their column', () => {
		expect(rowFacts(row)).toEqual(
			expect.arrayContaining([
				{ label: 'Source key', value: 'P9', mono: true },
				{ label: 'SKU', value: 'PCM-1' }
			])
		);
	});
});

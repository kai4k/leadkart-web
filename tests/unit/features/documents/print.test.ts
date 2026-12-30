import { describe, expect, it } from 'vitest';
import { PrintDocument, PrintInvoice } from '#lib/api/generated/contract/documents.ts';
import { fake } from '../../../support/fake/vitest.ts';
import { printView } from '#lib/features/documents/print.ts';
import { printOrder } from '../../../support/print-order.ts';

const view = (over: object = {}) => printView(PrintDocument.parse({ ...printOrder, ...over }));

describe('the printed sheet', () => {
	it('shows Go’s figures, and leaves out what is empty', () => {
		const sheet = view();
		expect(sheet.banner).toBeUndefined();
		expect(sheet.facts.map((f) => f.label)).toEqual(['Number', 'Date']);
		expect(sheet.tables[0]?.rows[0]).toContain('Syrup 100 ml');
		expect(JSON.stringify(sheet.totals)).toContain('1,120.00');
		expect(sheet.notes).toEqual([
			'Please quote PO-0001 on your delivery challan and your invoice.'
		]);
	});

	it('strikes a cancelled document', () => {
		expect(view({ cancelled: true }).banner).toBe('Cancelled');
		expect(view({ cancelled: false }).banner).toBeUndefined();
		// Go sends the flag on every kind, so no kind may drop it
		const invoice = PrintDocument.parse(
			fake(PrintInvoice, { meta: { kind: 'invoice' }, cancelled: true })
		);
		expect(printView(invoice).banner).toBe('Cancelled');
	});
});

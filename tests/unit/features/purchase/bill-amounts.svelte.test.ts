/**
 * The bill form's figures on screen: money from an earlier entry never reads as current, a refusal says Go's reason,
 * any other failure offers to ask again, and rows Go leaves out are named. The real component and query; only the
 * gateway is a stand-in.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { ApiError, NetworkError } from '#lib/api/api-errors.ts';
import type * as Queries from '#lib/features/purchase/queries.ts';

const h = vi.hoisted(() => ({ previewBill: vi.fn(), client: undefined as unknown }));
vi.mock('#lib/features/purchase/api.ts', async (importOriginal) => ({
	...(await importOriginal<object>()),
	previewBill: h.previewBill
}));
vi.mock('#lib/features/purchase/queries.ts', async (importOriginal) => {
	const actual = await importOriginal<typeof Queries>();
	return {
		...actual,
		billPreviewQuery: (getBody: Parameters<typeof actual.billPreviewQuery>[0]) =>
			actual.billPreviewQuery(getBody, () => h.client as QueryClient)
	};
});

import BillAmounts from '#lib/features/purchase/components/BillAmounts.svelte';
import { fakePurchaseBillLine, fakePurchaseBillPreview } from '../../../support/fake/vitest.ts';
import { button, fieldByLabel, lineRows } from './purchase-queries-stand-in.ts';

const GRN = '00000000-0000-4000-8000-0000000000a1';
const LINE_TEXT = 'Taxable value ₹1,234.00 · IGST ₹222.12';

const answer = (over: object = {}) =>
	fakePurchaseBillPreview({
		lines: [
			fakePurchaseBillLine({
				grn_id: GRN,
				grn_line_no: 1,
				taxable_paise: 123400,
				discount_paise: 0,
				cgst_paise: 0,
				sgst_paise: 0,
				igst_paise: 22212
			})
		],
		taxable_paise: 123400,
		discount_paise: 0,
		cgst_paise: 0,
		sgst_paise: 0,
		igst_paise: 22212,
		charges_exempt_paise: 0,
		tcs_paise: 0,
		round_off_paise: -12,
		total_paise: 145600,
		computed_total_paise: 145612,
		invoice_total_tolerance_paise: 100,
		...over
	});

const line = (qty: number) => ({
	grn_id: GRN,
	grn_line_no: 1,
	label: 'Paracip 500',
	qty,
	rate_rupees: 12.34,
	trade_discount_pct: 0,
	scheme_discount_rupees: 0,
	cash_discount_pct: 0
});

let values = $state({} as Record<string, unknown> & { lines: unknown[]; charges: unknown[] });

beforeEach(() => {
	vi.useFakeTimers();
	h.client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	h.previewBill.mockReset().mockResolvedValue(answer());
	values = {
		supplier_id: 's',
		invoice_no: '',
		bill_date: '2026-12-20',
		itc_eligible: true,
		invoice_total_rupees: 0,
		lines: [line(100)],
		charges: [],
		tcs_rupees: 0
	};
});
let mounted: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (mounted) unmount(mounted);
	document.body.innerHTML = '';
	vi.useRealTimers();
});

async function wait(ms = 500) {
	await vi.advanceTimersByTimeAsync(ms);
	flushSync();
	await vi.advanceTimersByTimeAsync(1);
	flushSync();
}
async function open() {
	// the fields sit in the sheet's form
	const target = document.body.appendChild(document.createElement('form'));
	mounted = mount(BillAmounts, { target, props: { values: values as never, errors: {} } });
	flushSync();
	await wait();
}
const block = () =>
	document.querySelector('[data-testid="bill-preview"]')?.textContent!.replace(/\s+/g, ' ') ?? '';
const lineText = () => lineRows('bill-lines')[0]!.textContent!.replace(/\s+/g, ' ');
const refusal = (status: number, body: object) =>
	ApiError.fromResponse(new Response(null, { status }), body as never);

/** A new quantity, committed, with Go's next answer as given. */
async function change(qty: number, ms = 500) {
	(values.lines[0] as { qty: number }).qty = qty;
	flushSync();
	await wait(ms);
}

describe('BillAmounts', () => {
	it('a current answer is not marked out of date, on the line or in the totals', async () => {
		await open();
		expect(block()).toContain('1,456.00');
		expect(document.body.textContent).not.toContain('Out of date');
		expect(lineText()).toContain(LINE_TEXT);
		expect(document.querySelector(`[title="${LINE_TEXT}"]`)).not.toBeNull();
	});

	it('marks the line figures with the totals while the next answer is awaited', async () => {
		await open();
		await change(2, 10);
		expect(block()).toContain('Out of date');
		expect(lineText()).toContain(`Out of date: ${LINE_TEXT}`);
	});

	it('marks both while a number is typed but not committed', async () => {
		await open();
		const qty = fieldByLabel(lineRows('bill-lines')[0]!, 'Quantity billed');
		qty.value = '7';
		qty.dispatchEvent(new Event('input', { bubbles: true }));
		await wait(10);
		expect(block()).toContain('Out of date');
		expect(lineText()).toContain('Out of date');
		qty.dispatchEvent(new FocusEvent('blur'));
		await wait();
		expect(document.body.textContent).not.toContain('Out of date');
	});

	// a real Tab, Enter or stepper click marks the field after the form's listeners have run: the mark itself is watched
	it('follows the unreadable mark itself, with no event beside it', async () => {
		await open();
		const qty = fieldByLabel(lineRows('bill-lines')[0]!, 'Quantity billed');
		qty.setAttribute('data-unreadable', 'true');
		await wait(10);
		expect(block()).toContain('Out of date');
		expect(lineText()).toContain('Out of date');
		qty.removeAttribute('data-unreadable');
		await wait(10);
		expect(document.body.textContent).not.toContain('Out of date');
	});

	it('marks what is shown while the same figures are read again', async () => {
		await open();
		h.previewBill.mockReturnValue(new Promise(() => {}));
		void (h.client as QueryClient).invalidateQueries();
		await wait(10);
		expect(block()).toContain('Out of date');
	});

	it('offers to ask again when Go misses a field of a record, which is set elsewhere', async () => {
		h.previewBill.mockRejectedValue(
			refusal(422, {
				error: 'missing_field',
				missing: { kind: 'company', record_id: 'c', field: 'gstin', action: 'purchasing' }
			})
		);
		await open();
		expect(block()).toContain('These figures cannot be totalled yet.');
		h.previewBill.mockResolvedValue(answer());
		button(document.body, 'Try again')!.click();
		await wait();
		expect(block()).toContain('1,456.00');
	});

	it("says Go's reason when it refuses the figures, on the TCS field too, with no retry", async () => {
		await open();
		h.previewBill.mockRejectedValue(
			refusal(422, { error: 'validation_failed', errors: { tcs_paise: ['tcs_too_high'] } })
		);
		await change(2);
		expect(block()).toContain('Out of date: what is entered now cannot be totalled.');
		expect(block()).toContain('1%');
		expect(document.querySelector('[name="tcs_rupees"]')!.getAttribute('aria-invalid')).toBe(
			'true'
		);
		expect(lineText()).toContain('Out of date');
		expect(button(document.body, 'Try again')).toBeFalsy();
	});

	it('refused before any total: says why', async () => {
		h.previewBill.mockRejectedValue(refusal(422, { error: 'invalid_bill' }));
		await open();
		expect(block()).toContain('These figures cannot be totalled yet.');
		expect(block()).toContain('Some details of this bill are not valid.');
	});

	it('a failure that is not a refusal does not blame the entry, and can be asked again', async () => {
		h.previewBill.mockRejectedValue(new NetworkError(new Error('offline')));
		await open();
		expect(block()).toContain('The totals could not be fetched.');
		expect(block()).not.toContain('cannot be totalled');
		h.previewBill.mockResolvedValue(answer());
		button(document.body, 'Try again')!.click();
		await wait();
		expect(block()).toContain('1,456.00');
		expect(block()).not.toContain('could not be fetched');
	});

	it('a failure after a total marks what stays as out of date', async () => {
		await open();
		h.previewBill.mockRejectedValue(refusal(409, { error: 'receipt_not_received' }));
		await change(2);
		expect(block()).toContain('Out of date: the new totals could not be fetched.');
		expect(block()).toContain('has not been received yet');
		expect(block()).not.toContain('cannot be totalled');
		expect(lineText()).toContain('Out of date');
		expect(button(document.body, 'Try again')).toBeTruthy();
	});

	it('says how far the printed total may be when it is apart', async () => {
		h.previewBill.mockResolvedValue(answer({ invoice_total_within_tolerance: false }));
		await open();
		expect(block()).toContain(
			'The lines and GST come to ₹1,456.12. The total printed on the invoice must be within ₹1.00 of that.'
		);
	});

	it('names the rows Go leaves out of the totals', async () => {
		values.lines = [line(100), { ...line(0), grn_line_no: 2 }];
		values.charges = [
			{ kind: 'freight', label: '', amount_rupees: 0, gst_rate_slab: '' },
			{ kind: 'other', label: ' ', amount_rupees: 5, gst_rate_slab: '' }
		];
		await open();
		expect(block()).toContain(
			'Not in these totals: 1 line with no quantity, 2 charges with no amount or, for Other, no label.'
		);
	});
});

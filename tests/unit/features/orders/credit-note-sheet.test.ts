/**
 * The credit note sheet's lines are the form's `lines` field (the shared line-editor shape, as the purchase documents
 * and the quotation's items): a refusal of the list, Go's or the form's own, is said under the lines and never falls
 * to the form's banner; a line Go names is also said on that line.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { ValidationError } from '#lib/api/errors.ts';

const h = vi.hoisted(() => ({ reject: null as unknown, sent: [] as unknown[] }));
const queries = vi.hoisted(() => ({
	mintCreditNoteMutation: () => ({
		isPending: false,
		isError: false,
		error: null,
		mutate: () => {},
		mutateAsync: (v: unknown) => {
			h.sent.push(v);
			return h.reject ? Promise.reject(h.reject) : Promise.resolve(null);
		},
		reset: () => {}
	})
}));
vi.mock('#lib/features/orders/queries.ts', () => queries);
vi.mock('#lib/features/orders/queries', () => queries);

import CreditNoteSheet from '#lib/features/orders/components/CreditNoteSheet.svelte';
import { fakeInvoice, fakeOrderLine } from '../../../support/fake/vitest.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
let component: ReturnType<typeof mount> | undefined;
beforeAll(() => {
	Element.prototype.scrollIntoView ??= vi.fn();
});
beforeEach(() => {
	h.reject = null;
	h.sent = [];
	// one line: 10 packs at ₹125, ₹1,250 to credit
	const invoice = fakeInvoice({
		id: U(30),
		order_id: U(10),
		items: [fakeOrderLine({ description: 'Amoxil 500', quantity: 10, unit_sale_paise: 12_500 })]
	});
	component = mount(CreditNoteSheet as never, {
		target: document.body.appendChild(document.createElement('div')),
		props: { orderId: U(10), invoice, notes: [], open: true, onOpenChange: () => {} }
	});
	flushSync();
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

const settle = async () => {
	await new Promise((r) => setTimeout(r, 60));
	flushSync();
};
const submit = async () => {
	document.querySelector<HTMLFormElement>('#credit-note-form')!.requestSubmit();
	await settle();
};
const lines = () => document.querySelector<HTMLFieldSetElement>('fieldset[name="lines"]');
const typeInto = (el: HTMLInputElement | HTMLTextAreaElement, value: string) => {
	el.value = value;
	el.dispatchEvent(new Event('input', { bubbles: true }));
	el.dispatchEvent(new FocusEvent('blur'));
	flushSync();
};
const labelled = (text: string) => {
	const label = [...document.querySelectorAll('label')].find((l) =>
		(l.textContent ?? '').trim().startsWith(text)
	);
	return document.getElementById(label!.htmlFor) as HTMLInputElement;
};
function addLineAndReason(value: string) {
	const add = labelled('Add a line of the invoice') as unknown as HTMLSelectElement;
	add.value = '0';
	add.dispatchEvent(new Event('change', { bubbles: true }));
	flushSync();
	typeInto(labelled('Value credited, before GST'), value);
	typeInto(
		document.querySelector<HTMLTextAreaElement>('textarea[name="reason"]')!,
		'Rate corrected'
	);
}

describe('the credit note lines', () => {
	it("are the form's lines field", () => {
		expect(lines()).not.toBeNull();
	});

	it('a note with no line is refused under the lines, before anything is sent, and not in the banner', async () => {
		typeInto(document.querySelector<HTMLTextAreaElement>('textarea[name="reason"]')!, 'Returned');
		await submit();
		expect(h.sent).toEqual([]);
		expect(lines()?.querySelector('[role="alert"]')).not.toBeNull();
		expect(document.querySelector('[data-form-error]')).toBeNull();
	});

	it("Go's refusal of a line is said under the lines and on that line, not in the banner", async () => {
		h.reject = new ValidationError(
			{ 'lines[0].taxable_value_paise': 'credit_note_exceeds_invoice' },
			422
		);
		addLineAndReason('900');
		await submit();
		expect(h.sent).toHaveLength(1);
		expect(lines()?.querySelector('[role="alert"]')?.textContent).toContain(
			'more than the line still stands for'
		);
		expect(labelled('Value credited, before GST').getAttribute('aria-invalid')).toBe('true');
		expect(document.querySelector('[data-form-error]')).toBeNull();
	});
});

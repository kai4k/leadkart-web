/**
 * The credit note sheet's lines are the form's `lines` field (the shared line-editor shape, as the purchase documents
 * and the quotation's items): a refusal of the list, Go's or the form's own, is said with the lines and never falls to
 * the form's banner; a line Go names is said on that line, once (FWR-I1). Lines are offered only once the invoice AND
 * the notes already issued are read: what a line still stands for is never guessed (FWR-I3).
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount, type ComponentProps } from 'svelte';
import { ValidationError } from '#lib/api/api-errors.ts';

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
import { CreditNoteLineDto } from '#lib/api/generated/openapi-zod.ts';
import { fake, fakeCreditNote, fakeInvoice, fakeOrderLine } from '../../../support/fake/vitest.ts';
import { until } from '../../helpers/wait.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
type Q<T> = {
	isPending: boolean;
	isError: boolean;
	error: unknown;
	data: T | undefined;
	refetch: () => void;
};
const ready = <T>(data: T | undefined): Q<T> => ({
	isPending: false,
	isError: false,
	error: null,
	data,
	refetch: vi.fn()
});
const pending = <T>(): Q<T> => ({ ...ready<T>(undefined), isPending: true });
const failed = <T>(): Q<T> => ({
	...ready<T>(undefined),
	isError: true,
	error: new Error('offline')
});

let component: ReturnType<typeof mount> | undefined;
// one line: 10 packs at ₹125, ₹1,250 to credit
const invoice = () =>
	fakeInvoice({
		id: U(30),
		order_id: U(10),
		items: [
			fakeOrderLine({
				description: 'Amoxil 500',
				quantity: 10,
				unit_sale_paise: 12_500,
				batches: []
			})
		]
	});
type Sheet = ComponentProps<typeof CreditNoteSheet>;
function render(
	inv: Q<Sheet['invoice']['data']> = ready(invoice()),
	notes: Q<Sheet['notes']['data']> = ready([])
) {
	component = mount(CreditNoteSheet, {
		target: document.body.appendChild(document.createElement('div')),
		props: { orderId: U(10), invoice: inv, notes, open: true, onOpenChange: () => {} }
	});
	flushSync();
}
beforeAll(() => {
	Element.prototype.scrollIntoView ??= vi.fn();
});
beforeEach(() => {
	h.reject = null;
	h.sent = [];
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
});

/** Submits the note and waits until `outcome` holds, never for a fixed time. */
const submit = async (outcome: () => void) => {
	document.querySelector<HTMLFormElement>('#credit-note-form')!.requestSubmit();
	await until(outcome);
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
	return label ? (document.getElementById(label.htmlFor) as HTMLInputElement) : null;
};
const adder = () => labelled('Add a line of the invoice') as unknown as HTMLSelectElement | null;
function addLine(value = '0') {
	const select = adder()!;
	select.value = value;
	select.dispatchEvent(new Event('change', { bubbles: true }));
	flushSync();
	[...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Add')!.click();
	flushSync();
}
function addLineAndReason(value: string) {
	addLine();
	typeInto(labelled('Value credited, before GST')!, value);
	typeInto(
		document.querySelector<HTMLTextAreaElement>('textarea[name="reason"]')!,
		'Rate corrected'
	);
}

describe('the credit note lines', () => {
	it("are the form's lines field", () => {
		render();
		expect(lines()).not.toBeNull();
	});

	it('a note with no line is refused under the lines, before anything is sent, and not in the banner', async () => {
		render();
		typeInto(document.querySelector<HTMLTextAreaElement>('textarea[name="reason"]')!, 'Returned');
		await submit(() => expect(lines()?.querySelector('[role="alert"]')).not.toBeNull());
		expect(h.sent).toEqual([]);
		expect(document.querySelector('[data-form-error]')).toBeNull();
	});

	it("Go's refusal of a line is said on that line, once, and not in the banner", async () => {
		h.reject = new ValidationError(
			{ 'lines[0].taxable_value_paise': 'credit_note_exceeds_invoice' },
			422
		);
		render();
		addLineAndReason('900');
		await submit(() =>
			expect(labelled('Value credited, before GST')!.getAttribute('aria-invalid')).toBe('true')
		);
		expect(h.sent).toHaveLength(1);
		const said = lines()?.textContent ?? '';
		expect(said.split('more than the line still stands for').length).toBe(2);
		expect(lines()?.querySelector('[role="alert"]')).toBeNull();
		expect(document.querySelector('[data-form-error]')).toBeNull();
	});

	it('choosing an invoice line adds nothing until Add is pressed (FWR-I4)', () => {
		render();
		const select = adder()!;
		select.value = '0';
		select.dispatchEvent(new Event('change', { bubbles: true }));
		flushSync();
		expect(document.querySelectorAll('[data-testid="credit-lines-row"]')).toHaveLength(0);
	});
});

describe('what a line still stands for is known before a line is offered (FWR-I3)', () => {
	it('while the notes already issued load, no line is offered and nothing is said left to credit', () => {
		render(ready(invoice()), pending());
		expect(adder()).toBeNull();
		expect(document.body.textContent).not.toContain('left to credit');
		expect(document.querySelector('[role="status"]')).not.toBeNull();
	});

	it('a failed read of the notes says so with a retry, never the full value', () => {
		const notes = failed<Sheet['notes']['data']>();
		render(ready(invoice()), notes);
		expect(adder()).toBeNull();
		const retry = [...document.querySelectorAll('button')].find((b) =>
			/Try again/.test(b.textContent ?? '')
		);
		retry!.click();
		expect(notes.refetch).toHaveBeenCalled();
	});

	it('a failed read of the invoice says so with a retry, not that it is loading', () => {
		render(failed(), ready([]));
		expect(document.body.textContent).not.toMatch(/invoice is loading/i);
		expect(
			[...document.querySelectorAll('button')].some((b) => /Try again/.test(b.textContent ?? ''))
		).toBe(true);
	});

	it('an order with no invoice says so', () => {
		render(ready(null), ready([]));
		expect(document.body.textContent).toContain('This order has no invoice to credit.');
		expect(adder()).toBeNull();
	});

	it('once both are read, a line offers what is left after the notes issued', () => {
		const issued = fakeCreditNote({
			order_id: U(10),
			invoice_id: U(30),
			lines: [fake(CreditNoteLineDto, { line: 0, taxable_value_paise: 25_000 })]
		});
		render(ready(invoice()), ready([issued]));
		addLine();
		expect(document.querySelector('[data-testid="credit-lines-row"]')?.textContent).toContain(
			'₹1,000.00 left to credit'
		);
	});
});

describe('returned goods are valued by their units, never by a typed value', () => {
	const B = U(40);
	const shipped = () =>
		fakeInvoice({
			id: U(30),
			order_id: U(10),
			items: [
				fakeOrderLine({
					description: 'Amoxil 500',
					quantity: 10,
					unit_sale_paise: 12_500,
					batches: [
						{
							batch_id: B,
							batch_number: 'AB12',
							manufacturer_name: 'Zenith Remedies Pvt Ltd, Baddi',
							expiry_month: '2027-10',
							mrp_paise: 15_000,
							quantity: 10
						}
					]
				})
			]
		});
	const offered = () => [...adder()!.options].map((o) => o.value).filter(Boolean);

	it('a return row asks for packs, sends no value, and the line takes no typed value beside it', async () => {
		render(ready(shipped()));
		addLine(`0:${B}`);
		expect(labelled('Value credited, before GST')).toBeNull();
		expect(offered()).toEqual([`0:${B}`]);
		typeInto(labelled('Packs returned')!, '2');
		typeInto(document.querySelector<HTMLTextAreaElement>('textarea[name="reason"]')!, 'Returned');
		await submit(() => expect(h.sent).toHaveLength(1));
		expect(h.sent[0]).toMatchObject({
			id: U(10),
			req: {
				reason: 'Returned',
				lines: [{ line: 0, returns: [{ batch_id: B, qty: 2, condition: 'saleable' }] }]
			}
		});
	});

	it('a line with a typed value offers no return beside it', () => {
		render(ready(shipped()));
		addLine('0');
		expect(adder() === null ? [] : offered()).toEqual([]);
	});
});

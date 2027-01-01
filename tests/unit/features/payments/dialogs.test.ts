/**
 * The small forms of the Payments app (a reminder, a new due date, clearing a slip, the cheque steps that need
 * something typed): what each sends to Go when it is submitted, what it leaves out when blank, what it refuses
 * before sending, and where a refusal Go answers with a code lands.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const h = vi.hoisted(() => ({
	lead: [] as Array<() => string>,
	dues: [] as unknown[],
	duesFailed: false
}));
const mut = vi.hoisted(() => () => ({
	mutateAsync: vi.fn().mockResolvedValue(null),
	mutate: vi.fn(),
	reset: vi.fn(),
	isPending: false,
	error: null
}));
const m = vi.hoisted(() => ({
	remind: undefined as unknown as ReturnType<typeof mut>,
	due: undefined as unknown as ReturnType<typeof mut>,
	clearSlip: undefined as unknown as ReturnType<typeof mut>,
	bounce: undefined as unknown as ReturnType<typeof mut>,
	handBack: undefined as unknown as ReturnType<typeof mut>,
	notice: undefined as unknown as ReturnType<typeof mut>,
	complaint: undefined as unknown as ReturnType<typeof mut>
}));
const queries = vi.hoisted(() => ({
	logReminderMutation: () => m.remind,
	changeDueDateMutation: () => m.due,
	clearSlipMutation: () => m.clearSlip,
	bounceChequeMutation: () => m.bounce,
	returnChequeMutation: () => m.handBack,
	noticeChequeMutation: () => m.notice,
	complaintChequeMutation: () => m.complaint,
	customerDuesQuery: (getLead: () => string) => {
		h.lead.push(getLead);
		return {
			get data() {
				return h.duesFailed ? undefined : h.dues;
			},
			get isError() {
				return h.duesFailed;
			},
			get error() {
				return h.duesFailed ? new Error('offline') : null;
			},
			refetch: vi.fn()
		};
	}
}));
vi.mock('#lib/features/payments/queries.ts', () => queries);
vi.mock('#lib/features/payments/queries', () => queries);
vi.mock('#lib/components/form/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	DatePicker: (await import('../../stubs/DatePickerStub.svelte')).default
}));

import { ApiError } from '#lib/api/api-errors.ts';
import ChequeStepDialog from '#lib/features/payments/components/ChequeStepDialog.svelte';
import DueDateDialog from '#lib/features/payments/components/DueDateDialog.svelte';
import ReminderDialog from '#lib/features/payments/components/ReminderDialog.svelte';
import SlipClearDialog from '#lib/features/payments/components/SlipClearDialog.svelte';
import { DepositSlipChequeDto } from '#lib/api/generated/openapi-zod.ts';
import { fake, fakeCheque, fakeDepositSlip, fakeReceivable } from '../../../support/fake/vitest.ts';
import { checkboxNamed } from '../../helpers/checkbox.ts';

const ID = '00000000-0000-4000-8000-0000000000c1';
const ORDER = '00000000-0000-4000-8000-0000000000e1';
const [C1, C2, C3] = [1, 2, 3].map((n) => `00000000-0000-4000-8000-0000000000f${n}`);

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	for (const k of Object.keys(m) as Array<keyof typeof m>) m[k] = mut();
	h.lead = [];
	h.dues = [];
	h.duesFailed = false;
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

const el = <T extends Element>(sel: string) => document.querySelector<T>(sel)!;
function type(sel: string, value: string) {
	const input = el<HTMLInputElement | HTMLTextAreaElement>(sel);
	input.value = value;
	input.dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
}
/** A NumberInput commits on blur. */
function typeNumber(name: string, value: string) {
	const input = el<HTMLInputElement>(`input[name="${name}"]`);
	input.focus();
	input.value = value;
	input.dispatchEvent(new Event('input', { bubbles: true }));
	input.blur();
	flushSync();
}
const submit = (formId: string) => {
	el<HTMLFormElement>(`#${formId}`).requestSubmit();
	flushSync();
};

describe('log a reminder', () => {
	const open = () => {
		component = mount(ReminderDialog, {
			target,
			props: { invoiceId: ID, open: true, onOpenChange: vi.fn() }
		});
		flushSync();
	};

	it('sends the channel and the note, for the invoice it was opened on', async () => {
		open();
		type('textarea[name="note"]', 'Rang the accounts desk');
		submit('reminder-form');
		await vi.waitFor(() => expect(m.remind.mutateAsync).toHaveBeenCalledTimes(1));
		expect(m.remind.mutateAsync).toHaveBeenCalledWith({
			id: ID,
			req: { channel: 'whatsapp', note: 'Rang the accounts desk' }
		});
	});

	it('a blank note is left out, not sent as an empty string', async () => {
		open();
		submit('reminder-form');
		await vi.waitFor(() => expect(m.remind.mutateAsync).toHaveBeenCalledTimes(1));
		expect(m.remind.mutateAsync).toHaveBeenCalledWith({
			id: ID,
			req: { channel: 'whatsapp', note: undefined }
		});
	});
});

describe('change the due date', () => {
	const open = () => {
		component = mount(DueDateDialog, {
			target,
			props: { invoiceId: ID, dueOn: '2026-12-10', open: true, onOpenChange: vi.fn() }
		});
		flushSync();
	};

	it('opens on the date it is due now and sends the new day with the reason', async () => {
		open();
		expect(el<HTMLInputElement>('input[aria-label="New due date"]').value).toBe('2026-12-10');
		type('input[aria-label="New due date"]', '2026-12-24');
		type('textarea[name="reason"]', 'Customer is travelling');
		submit('due-date-form');
		await vi.waitFor(() => expect(m.due.mutateAsync).toHaveBeenCalledTimes(1));
		expect(m.due.mutateAsync).toHaveBeenCalledWith({
			id: ID,
			req: { due_on: '2026-12-24', reason: 'Customer is travelling' }
		});
	});

	it('refuses a move without a reason, before anything is sent', async () => {
		open();
		submit('due-date-form');
		await vi.waitFor(() =>
			expect(document.body.querySelector('[role="alert"], [id$="-error"]')).not.toBeNull()
		);
		expect(m.due.mutateAsync).not.toHaveBeenCalled();
	});
});

describe('clear a deposited slip', () => {
	const slip = () =>
		fakeDepositSlip({
			id: ID,
			cheques: [
				fake(DepositSlipChequeDto, {
					cheque_id: C1,
					state: 'deposited',
					number: '000001',
					drawer_name: 'Sharma'
				}),
				fake(DepositSlipChequeDto, {
					cheque_id: C2,
					state: 'deposited',
					number: '000002',
					drawer_name: 'Gupta'
				}),
				fake(DepositSlipChequeDto, {
					cheque_id: C3,
					state: 'cleared',
					number: '000003',
					drawer_name: 'Rao'
				})
			]
		});
	const open = () => {
		component = mount(SlipClearDialog, {
			target,
			props: { slip: slip(), open: true, onOpenChange: vi.fn() }
		});
		flushSync();
	};

	it('lists only the cheques still in clearing', () => {
		open();
		const text = el('[data-testid="slip-clear-except"]').textContent ?? '';
		expect(text).toContain('Sharma · 000001');
		expect(text).toContain('Gupta · 000002');
		expect(text).not.toContain('Rao');
	});

	it('clears them all when none is ticked: no exceptions are sent', async () => {
		open();
		submit('slip-clear-form');
		await vi.waitFor(() => expect(m.clearSlip.mutateAsync).toHaveBeenCalledTimes(1));
		expect(m.clearSlip.mutateAsync).toHaveBeenCalledWith({
			commandId: expect.any(String),
			id: ID,
			req: undefined
		});
	});

	it('a ticked cheque is left in clearing, and ticking it off again puts it back', async () => {
		open();
		const box = (n: string) => checkboxNamed(`${n === '000001' ? 'Sharma' : 'Gupta'} · ${n}`);
		box('000002').click();
		box('000001').click();
		flushSync();
		box('000001').click();
		flushSync();
		submit('slip-clear-form');
		await vi.waitFor(() => expect(m.clearSlip.mutateAsync).toHaveBeenCalledTimes(1));
		expect(m.clearSlip.mutateAsync).toHaveBeenCalledWith({
			commandId: expect.any(String),
			id: ID,
			req: { except_cheque_ids: [C2] }
		});
	});
});

describe('the cheque steps that need something typed', () => {
	const open = (
		kind: 'bounce' | 'return' | 'notice' | 'complaint' | null,
		cheque = fakeCheque({ id: ID, allocations: [] })
	) => {
		const onClose = vi.fn();
		component = mount(ChequeStepDialog, { target, props: { cheque, kind, onClose } });
		flushSync();
		return onClose;
	};

	describe('the bounce', () => {
		it('sends the memo as the bank gave it: reason, charge in paise, and blank for what the person left to the company', async () => {
			open('bounce');
			typeNumber('bank_charge_rupees', '50.5');
			submit('cheque-bounce-form');
			await vi.waitFor(() => expect(m.bounce.mutateAsync).toHaveBeenCalledTimes(1));
			expect(m.bounce.mutateAsync).toHaveBeenCalledWith({
				commandId: expect.any(String),
				id: ID,
				req: {
					reason: 'insufficient_funds',
					memo_received_on: undefined,
					bank_charge_paise: 5_050,
					customer_charge_paise: undefined,
					charged_order_id: undefined
				}
			});
		});

		it('an explicit 0 customer charge waives it (it is not the same as blank)', async () => {
			open('bounce');
			typeNumber('customer_charge_rupees', '0');
			type('input[aria-label="Memo received on (blank is today)"]', '2026-12-02');
			submit('cheque-bounce-form');
			await vi.waitFor(() => expect(m.bounce.mutateAsync).toHaveBeenCalledTimes(1));
			expect(m.bounce.mutateAsync).toHaveBeenCalledWith({
				commandId: expect.any(String),
				id: ID,
				req: expect.objectContaining({ customer_charge_paise: 0, memo_received_on: '2026-12-02' })
			});
		});

		it('a cheque that pays orders offers those orders for the charge and reads no dues', () => {
			open(
				'bounce',
				fakeCheque({
					id: ID,
					allocations: [
						{ order_id: ORDER, amount_paise: 1_000, order_number: 'SO-1', invoice_number: 'INV-7' }
					] as never
				})
			);
			expect(h.lead.at(-1)!()).toBe('');
			expect(document.body.textContent).toContain(
				'Re-allocating the cheque later never moves the charge.'
			);
		});

		it('a cheque that pays nothing reads the customer dues and asks for an order or a waiver', () => {
			const cheque = fakeCheque({ id: ID, allocations: [] });
			h.dues = [fakeReceivable({ order_id: ORDER, invoice_number: 'INV-9' })];
			open('bounce', cheque);
			expect(h.lead.at(-1)!()).toBe(cheque.customer_lead_id);
			expect(document.body.textContent).toContain('This cheque pays no order');
		});

		it('a failed read of the customer dues is said, not shown as no order to pick', () => {
			h.duesFailed = true;
			open('bounce');
			expect(document.body.textContent).toContain("Couldn't load this customer's open invoices");
		});

		it('says the charge needs an order on that field when Go refuses with its code', async () => {
			m.bounce.mutateAsync.mockRejectedValue(
				new ApiError(422, undefined, 'bounce_charge_needs_order')
			);
			open('bounce');
			submit('cheque-bounce-form');
			await vi.waitFor(() => expect(m.bounce.mutateAsync).toHaveBeenCalledTimes(1));
			await vi.waitFor(() =>
				expect(document.body.textContent).toContain('Pick the order that owes the bounce charge')
			);
		});
	});

	it('hands the cheque back with the reason', async () => {
		open('return');
		submit('cheque-return-form');
		await vi.waitFor(() =>
			expect(document.body.querySelector('[id$="-error"], [role="alert"]')).not.toBeNull()
		);
		expect(m.handBack.mutateAsync).not.toHaveBeenCalled();
		type('textarea[name="reason"]', 'Customer paid in cash');
		submit('cheque-return-form');
		await vi.waitFor(() => expect(m.handBack.mutateAsync).toHaveBeenCalledTimes(1));
		expect(m.handBack.mutateAsync).toHaveBeenCalledWith({
			commandId: expect.any(String),
			id: ID,
			req: { reason: 'Customer paid in cash' }
		});
	});

	it('the demand notice needs the day it was sent; the day it was served is optional', async () => {
		open('notice');
		submit('cheque-notice-form');
		await vi.waitFor(() => expect(document.body.querySelector('[role="alert"]')).not.toBeNull());
		expect(m.notice.mutateAsync).not.toHaveBeenCalled();
		type('input[aria-label="Sent on"]', '2026-12-01');
		submit('cheque-notice-form');
		await vi.waitFor(() => expect(m.notice.mutateAsync).toHaveBeenCalledTimes(1));
		expect(m.notice.mutateAsync).toHaveBeenCalledWith({
			id: ID,
			req: { sent_on: '2026-12-01', served_on: undefined }
		});
	});

	it('the notice says a refused date on the sent-on field, and sends the served day when it is known', async () => {
		m.notice.mutateAsync.mockRejectedValue(new ApiError(422, undefined, 'invalid_date'));
		open('notice');
		type('input[aria-label="Sent on"]', '2026-12-01');
		type('input[aria-label="Served on (when known)"]', '2026-12-05');
		submit('cheque-notice-form');
		await vi.waitFor(() => expect(m.notice.mutateAsync).toHaveBeenCalledTimes(1));
		expect(m.notice.mutateAsync).toHaveBeenCalledWith({
			id: ID,
			req: { sent_on: '2026-12-01', served_on: '2026-12-05' }
		});
		await vi.waitFor(() => expect(document.body.textContent).toContain('That date is not allowed'));
	});

	it('the complaint takes the filing day, or none for today', async () => {
		open('complaint');
		submit('cheque-complaint-form');
		await vi.waitFor(() => expect(m.complaint.mutateAsync).toHaveBeenCalledTimes(1));
		expect(m.complaint.mutateAsync).toHaveBeenLastCalledWith({
			id: ID,
			req: { filed_on: undefined }
		});
	});

	it('shows no form while no step is open', () => {
		open(null);
		expect(document.querySelector('form')).toBeNull();
	});
});

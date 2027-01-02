import { describe, expect, it } from 'vitest';
import {
	fakeCheque,
	fakeCustomerAccountRow,
	fakeChequeLegal,
	fakeOpeningReceivable,
	fakeReceivable,
	fakeReceiptRow
} from '../../../support/fake/vitest.ts';
import {
	chequeListParams,
	chequeRow,
	chequeSteps,
	chequeTiming,
	customerLink,
	customerRow,
	dueDistance,
	dueRow,
	receiptListParams,
	receiptRow,
	openingFacts,
	openingStatusView,
	dueStatusView,
	inChequesNote,
	isChequeView,
	legalSteps,
	receivableListParams,
	paymentReminderText
} from '#lib/features/payments/view-models.ts';
import { PAYMENT_VIEWS } from '#lib/features/payments/views.ts';

describe('dueStatusView: only overdue is red', () => {
	it.each([
		['overdue', 'danger', 'Overdue'],
		['due_today', 'warning', 'Due today'],
		['due_soon', 'warning', 'Due soon'],
		['not_due', 'neutral', 'Not due'],
		['paid', 'success', 'Paid']
	] as const)('%s', (status, variant, label) => {
		expect(dueStatusView(status)).toEqual({ variant, label });
	});
});

describe('the due rows', () => {
	it('says how late an overdue invoice is, and when a not-yet-due one falls due', () => {
		expect(dueDistance({ status: 'overdue', days_past_due: 1, due_on: '2026-12-09' })).toBe(
			'1 day late'
		);
		expect(dueDistance({ status: 'overdue', days_past_due: 12, due_on: '2026-11-28' })).toBe(
			'12 days late'
		);
		expect(dueDistance({ status: 'due_today', days_past_due: 0, due_on: '2026-12-10' })).toBe(
			'due today'
		);
		expect(dueDistance({ status: 'not_due', days_past_due: 0, due_on: '2026-12-31' })).toMatch(
			/31/
		);
	});

	it('a row is the customer, the invoice number, the distance and what is owed', () => {
		const r = fakeReceivable({
			customer_name: 'Sharma Medicos',
			invoice_number: 'INV/2026-27/00041',
			status: 'overdue',
			days_past_due: 3,
			outstanding_paise: 75_800,
			customer_credit_to_apply_paise: 0
		});
		expect(dueRow(r)).toMatchObject({
			id: r.document_id,
			title: 'Sharma Medicos',
			sub: 'INV/2026-27/00041',
			meta: '3 days late',
			amount_paise: 75_800,
			status: { variant: 'danger' }
		});
	});

	it('notes what is promised by cheque, and nothing when no cheque waits', () => {
		expect(inChequesNote({ in_cheques_paise: 0 })).toBe('');
		expect(inChequesNote({ in_cheques_paise: 400_000 })).toMatch(/promised by cheque/);
	});

	it('words the reminder by whether the invoice is late: "was due" only when it is overdue (RCV-M26)', () => {
		const r = fakeReceivable({ customer_phone_e164: '+919800000001', due_on: '2026-12-01' });
		const text = (status: 'overdue' | 'due_soon' | 'due_today') =>
			paymentReminderText({ ...r, status });
		expect(text('overdue')).toContain('was due on');
		expect(text('due_soon')).toContain('is due on');
		expect(text('due_today')).toContain('is due on');
	});
});

describe('the lists', () => {
	it('only a real id narrows to a customer', () => {
		expect(customerLink('00000000-0000-4000-8000-000000000001')).toBe(
			'00000000-0000-4000-8000-000000000001'
		);
		expect(customerLink('nope')).toBeUndefined();
		expect(customerLink(null)).toBeUndefined();
	});

	it('the due list takes a known status and a customer search of three characters or more', () => {
		expect(receivableListParams({ status: 'overdue' }, undefined, 'sha')).toEqual({
			status: 'overdue',
			bucket: undefined,
			missing: undefined,
			customer_lead_id: undefined,
			customer: 'sha'
		});
		expect(receivableListParams({ status: 'nonsense' }, undefined, 'sh')).toMatchObject({
			status: undefined,
			customer: undefined
		});
	});

	// lane OA (BFF 5ab): "Complete your data" opens the opening bills without a number (Go 400s any other value)
	it('the due list takes the gap Go filters by, and nothing else', () => {
		expect(receivableListParams({ missing: 'bill_number' }, undefined, '').missing).toBe(
			'bill_number'
		);
		expect(receivableListParams({ missing: 'phone' }, undefined, '').missing).toBeUndefined();
	});

	it('the due list takes one of Go ageing buckets and nothing else', () => {
		expect(receivableListParams({ bucket: '31-60' }, undefined, '').bucket).toBe('31-60');
		expect(receivableListParams({ bucket: '90+' }, undefined, '').bucket).toBe('90+');
		expect(receivableListParams({ bucket: '7-9' }, undefined, '').bucket).toBeUndefined();
	});

	it('handed-back cheques have a section of their own', () => {
		expect(chequeListParams('returned', undefined, '').view).toBe('returned');
		expect(PAYMENT_VIEWS.map((v) => v.view)).toContain('returned');
	});

	it('a cheque list is Go view of the same name, hyphens to underscores; Due is no cheque list', () => {
		expect(chequeListParams('to-deposit', undefined, '').view).toBe('to_deposit');
		expect(chequeListParams('in-clearing', undefined, '').view).toBe('in_clearing');
		expect(chequeListParams('post-dated', undefined, '').view).toBe('post_dated');
		expect(isChequeView('due')).toBe(false);
		expect(isChequeView('bounced')).toBe(true);
	});
});

describe('cheques', () => {
	it('shows when a post-dated cheque can be deposited and when an in-hand one goes stale', () => {
		expect(
			chequeTiming(fakeCheque({ state: 'in_hand', days_to_date: 12, days_to_stale: 100 }))
		).toBe('dated in 12 days');
		expect(
			chequeTiming(fakeCheque({ state: 'in_hand', days_to_date: -80, days_to_stale: 9 }))
		).toBe('stale in 9 days');
		expect(
			chequeTiming(fakeCheque({ state: 'in_hand', days_to_date: -5, days_to_stale: 80 }))
		).toBe('');
		expect(
			chequeTiming(fakeCheque({ state: 'in_hand', days_to_date: -100, days_to_stale: -10 }))
		).toBe('stale');
		expect(
			chequeTiming(fakeCheque({ state: 'cleared', days_to_date: -5, days_to_stale: -10 }))
		).toBe('');
	});

	it('a row names the drawer, the bank and number, and the state', () => {
		const row = chequeRow(
			fakeCheque({
				drawer_name: 'Sharma Medicos',
				drawee_bank: 'HDFC Bank',
				number: '004521',
				state: 'bounced',
				amount_paise: 50_000
			})
		);
		expect(row).toMatchObject({
			title: 'Sharma Medicos',
			sub: 'HDFC Bank · 004521',
			amount_paise: 50_000,
			status: { variant: 'danger' }
		});
	});

	it('offers each step only in the state that allows it', () => {
		const steps = (over: Parameters<typeof fakeCheque>[0]) =>
			chequeSteps(fakeCheque({ legal: null, days_to_date: -1, days_to_stale: 50, ...over }));
		expect(steps({ state: 'in_hand' })).toMatchObject({
			deposit: true,
			clear: false,
			bounce: false,
			handBack: true
		});
		expect(steps({ state: 'in_hand', days_to_date: 3 }).deposit).toBe(false); // post-dated: not yet
		expect(steps({ state: 'in_hand', days_to_stale: -1 }).deposit).toBe(false); // stale
		expect(steps({ state: 'deposited' })).toMatchObject({
			deposit: false,
			clear: true,
			bounce: true,
			handBack: false
		});
		expect(steps({ state: 'bounced' })).toMatchObject({ represent: true, clear: false });
		// a late return memo can arrive after clearance: the one step a cleared cheque still has
		expect(steps({ state: 'cleared' })).toEqual({
			deposit: false,
			clear: false,
			bounce: true,
			undo: 'clearance',
			represent: false,
			handBack: false,
			notice: false,
			settle: false,
			complaint: false
		});
	});

	it('the Section 138 clock turns red only five days before a deadline or later', () => {
		const legal = (days_left: number | null, of: 'notice' | 'payment' | 'complaint' | '') =>
			fakeChequeLegal({
				stage: 'notice_pending',
				notice_due_by: '2027-01-11',
				payment_due_by: null,
				complaint_by: null,
				next_deadline_of: of,
				days_left
			});
		expect(legalSteps(legal(20, 'notice'))[0]).toMatchObject({ state: 'running', urgent: false });
		expect(legalSteps(legal(5, 'notice'))[0]).toMatchObject({ urgent: true });
		expect(legalSteps(legal(-2, 'notice'))[0]).toMatchObject({ urgent: true });
		expect(legalSteps(legal(3, 'notice'))[1]).toMatchObject({ state: 'ahead', urgent: false });
	});

	it('a lapsed clock shows the dates that passed as done and the last one as the missed deadline (RCV-M26)', () => {
		const steps = legalSteps(
			fakeChequeLegal({
				stage: 'lapsed',
				notice_due_by: '2027-01-11',
				payment_due_by: '2027-01-26',
				complaint_by: null,
				next_deadline_of: '',
				days_left: null
			})
		);
		expect(steps.map((s) => s.state)).toEqual(['done', 'done', 'ahead']);
		expect(steps.map((s) => s.urgent)).toEqual([false, true, false]);
	});
});

describe('an opening receivable (owed before LeadKart, imported)', () => {
	const value = (facts: ReturnType<typeof openingFacts>, label: string) =>
		facts.find((f) => f.label === label)?.value;

	it('says what it is and what is owed; a missing bill amount or phone is kept, drawn as missing', () => {
		const facts = openingFacts(
			fakeOpeningReceivable({
				kind: 'difference',
				bill_amount_paise: null,
				customer_phone_e164: undefined,
				open_paise: 90_000,
				applied_in_paise: 5_000,
				applied_out_paise: 2_000,
				outstanding_paise: 65_000
			})
		);
		expect(value(facts, 'What it is')).toBe('Ledger difference from the old books');
		expect(value(facts, 'Owed')).toBe('₹650.00');
		expect(value(facts, 'Credit applied')).toBe('₹50.00');
		expect(value(facts, 'Applied to bills')).toBe('₹20.00');
		expect(facts.find((f) => f.label === 'Bill amount')).toBeDefined();
		expect(value(facts, 'Bill amount')).toBeNull();
		expect(value(facts, 'Mobile')).toBeNull();
	});

	// lane OA (BFF 5aa): a receipt the old books never set against a bill is a credit on the account, never due
	it('an on-account receipt is a credit: "On account", never due, never a bill', () => {
		const r = fakeOpeningReceivable({
			kind: 'on_account',
			status: 'on_account',
			number: '',
			bill_amount_paise: null,
			open_paise: -12_000,
			outstanding_paise: 0
		});
		const facts = openingFacts(r);
		expect(value(facts, 'What it is')).toBe('On-account receipt');
		expect(value(facts, 'Opening')).toBe('Credit of ₹120.00');
		expect(value(facts, 'Owed')).toBe('Nothing');
		expect(facts.find((f) => f.label === 'Bill amount')).toBeUndefined();
		expect(facts.find((f) => f.label === 'Terms')).toBeUndefined();
		expect(openingStatusView(r.status)).toEqual({ label: 'On account', variant: 'neutral' });
		expect(openingStatusView('overdue')).toEqual(dueStatusView('overdue'));
	});

	it('a negative opening is a credit the customer holds, never a debt', () => {
		const facts = openingFacts(
			fakeOpeningReceivable({ kind: 'bill', open_paise: -5_000, outstanding_paise: -5_000 })
		);
		expect(value(facts, 'Opening')).toBe('Credit of ₹50.00');
		expect(value(facts, 'Owed')).toBe('Nothing');
	});
});

describe('a customer in credit', () => {
	it('is "In credit ₹X", never "Owes -₹X", and owes nothing in the amount column', () => {
		const row = customerRow(
			fakeCustomerAccountRow({ outstanding_paise: -20_000, overdue_paise: 0, hold: 'auto' })
		);
		expect(row.sub).toBe('In credit ₹200.00');
		expect(row.status).toEqual({ label: 'In credit', variant: 'neutral' });
		expect(row.amount_paise).toBe(0);
	});
});

describe('the due row of a customer who holds credit', () => {
	it('says the credit is not applied only while the bill is overdue', () => {
		const late = fakeReceivable({
			invoice_number: 'INV-9',
			status: 'overdue',
			customer_credit_to_apply_paise: 30_000
		});
		expect(dueRow(late).sub).toBe('INV-9 · ₹300.00 credit not applied');
		const early = fakeReceivable({
			invoice_number: 'INV-9',
			status: 'not_due',
			customer_credit_to_apply_paise: 30_000
		});
		expect(dueRow(early).sub).toBe('INV-9');
	});
});

describe('the receipts list', () => {
	it('sends only the filters that are set, the link it is narrowed by, and the search that is long enough', () => {
		expect(
			receiptListParams({ status: ['cancelled'] }, { customerLeadId: 'lead-1' }, 'r', 'amount:asc')
		).toMatchObject({
			sort: 'amount:asc',
			status: ['cancelled'],
			customer_lead_id: 'lead-1',
			method: undefined,
			q: undefined
		});
		expect(receiptListParams({}, {}, 'Rajesh', 'date:desc').q).toBe('Rajesh');
	});

	it('a row names the receipt, the customer and the order it is for', () => {
		const row = receiptRow(
			fakeReceiptRow({
				number: 'RCT-1',
				customer_name: 'Gupta',
				order_number: 'ORD-5',
				reference: '',
				cancelled_at: undefined
			}),
			{ label: 'Applied', variant: 'success' }
		);
		expect(row.title).toBe('RCT-1 · Gupta');
		expect(row.status.label).toBe('Applied');
		expect(row.sub).toContain('for ORD-5');
		expect(row.struck).toBe(false);
	});
});

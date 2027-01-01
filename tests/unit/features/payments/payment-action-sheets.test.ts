/**
 * The sheets of the Payments app: logging a cheque (one, or a post-dated set), changing what a logged cheque pays,
 * and making or changing a deposit slip. What each reads while it is open, what it refuses before sending, and the
 * exact request it sends.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const h = vi.hoisted(() => ({
	leads: [] as Array<() => string>,
	dues: undefined as unknown[] | undefined,
	tokens: undefined as unknown[] | undefined,
	others: undefined as unknown[] | undefined,
	toDeposit: undefined as unknown,
	readError: null as unknown,
	accounts: [] as unknown[],
	accountsOk: true
}));
const mut = vi.hoisted(() => () => ({
	mutateAsync: vi.fn().mockResolvedValue(null),
	mutate: vi.fn(),
	reset: vi.fn(),
	isPending: false,
	error: null
}));
const m = vi.hoisted(() => ({
	record: undefined as unknown as ReturnType<typeof mut>,
	series: undefined as unknown as ReturnType<typeof mut>,
	allocate: undefined as unknown as ReturnType<typeof mut>,
	create: undefined as unknown as ReturnType<typeof mut>,
	setCheques: undefined as unknown as ReturnType<typeof mut>
}));
const list = vi.hoisted(() => (key: 'dues' | 'tokens' | 'others') => (getLead: () => string) => {
	h.leads.push(getLead);
	return {
		get data() {
			return h[key];
		},
		get isPending() {
			return h[key] === undefined && h.readError === null && getLead() !== '';
		},
		get isError() {
			return h.readError !== null;
		},
		get error() {
			return h.readError;
		}
	};
});
const queries = vi.hoisted(() => ({
	recordChequeMutation: () => m.record,
	recordChequeSeriesMutation: () => m.series,
	setChequeAllocationsMutation: () => m.allocate,
	createDepositSlipMutation: () => m.create,
	setSlipChequesMutation: () => m.setCheques,
	customerDuesQuery: list('dues'),
	tokenOrdersQuery: list('tokens'),
	customerChequesQuery: list('others'),
	chequesToDepositQuery: () => ({
		get data() {
			return h.toDeposit;
		},
		get isPending() {
			return h.toDeposit === undefined;
		}
	})
}));
vi.mock('#lib/features/payments/queries.ts', () => queries);
vi.mock('#lib/features/payments/queries', () => queries);
vi.mock('#lib/features/company-settings/index.ts', () => ({
	bankAccountsQuery: () => ({
		get data() {
			return h.accounts;
		},
		get isSuccess() {
			return h.accountsOk;
		}
	})
}));
vi.mock('#lib/features/leads/index.ts', () => ({
	createLeadPicker: () => ({
		options: [],
		setQuery: () => {},
		loading: false,
		emptyState: undefined,
		failed: false
	})
}));
vi.mock('#lib/components/form/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	DatePicker: (await import('../../stubs/DatePickerStub.svelte')).default,
	Combobox: (await import('../../stubs/ComboboxStub.svelte')).default
}));

import { ApiError, NetworkError } from '#lib/api/api-errors.ts';
import ChequeAllocateSheet from '#lib/features/payments/components/ChequeAllocateSheet.svelte';
import RecordChequeSheet from '#lib/features/payments/components/RecordChequeSheet.svelte';
import SlipChequesSheet from '#lib/features/payments/components/SlipChequesSheet.svelte';
import SlipSheet from '#lib/features/payments/components/SlipSheet.svelte';
import { ChequeAllocationDto, DepositSlipChequeDto } from '#lib/api/generated/openapi-zod.ts';
import { checkboxNamed } from '../../helpers/checkbox.ts';
import {
	fake,
	fakeBankAccount,
	fakeCheque,
	fakeDepositSlip,
	fakeOrder,
	fakeReceivable
} from '../../../support/fake/vitest.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const CUSTOMER = U(100);
const INV1 = U(201);
const INV2 = U(202);
const CHEQUE = U(300);

const due = (order_id: string, number: string, outstanding: number, inCheques = 0) =>
	fakeReceivable({
		order_id,
		invoice_number: number,
		outstanding_paise: outstanding,
		in_cheques_paise: inCheques
	});

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
beforeEach(() => {
	for (const k of Object.keys(m) as Array<keyof typeof m>) m[k] = mut();
	h.leads = [];
	h.dues = [];
	h.tokens = [];
	h.others = [];
	h.toDeposit = { items: [], more: false };
	h.accounts = [];
	h.accountsOk = true;
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

const el = <T extends Element>(sel: string) => document.querySelector<T>(sel)!;
const text = () => document.body.textContent ?? '';
function type(sel: string, value: string) {
	const input = el<HTMLInputElement | HTMLTextAreaElement>(sel);
	input.value = value;
	input.dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
}
function typeNumber(sel: string, value: string) {
	const input = el<HTMLInputElement>(sel);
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
const slipTotal = () => el('[data-testid="slip-total"]').textContent!.replace(/\s+/g, ' ').trim();
const lineInput = (order: string) => `input[name="allocation-${order}"]`;

describe('log a cheque', () => {
	const prefill = {
		customer_lead_id: CUSTOMER,
		customer_name: 'Sharma Medicos',
		order_id: INV2,
		amount_paise: 100_000
	};
	const open = (withPrefill = true) => {
		component = mount(RecordChequeSheet, {
			target,
			props: { open: true, onOpenChange: vi.fn(), prefill: withPrefill ? prefill : null }
		});
		flushSync();
	};
	const fillCheque = () => {
		type('input[name="number"]', '004521');
		type('input[aria-label="Cheque date"]', '2026-12-10');
		type('input[name="drawee_bank"]', 'HDFC Bank');
		type('input[name="drawer_name"]', 'Sharma Medicos');
	};

	beforeEach(() => {
		h.dues = [due(INV1, 'INV-1', 60_000), due(INV2, 'INV-2', 80_000)];
	});

	it('opened for an invoice: the amount is the prefill and its invoice is paid first', () => {
		open();
		expect(el<HTMLInputElement>('input[name="amount_rupees"]').value).toBe('1000');
		expect(h.leads.at(-1)!()).toBe(CUSTOMER);
		const lines = [
			...document.querySelectorAll<HTMLInputElement>(
				'[data-testid="allocations"] input:not([type=hidden])'
			)
		];
		expect(lines.map((i) => i.name)).toEqual([`allocation-${INV2}`, `allocation-${INV1}`]);
		// first in first out from the named invoice: 80,000 of INV-2 and what is left on INV-1
		expect(lines.map((i) => i.value)).toEqual(['800', '200']);
		expect(el('[data-testid="allocation-total"]').textContent).toContain('allocated');
	});

	it('sends one cheque with the amount in paise and the lines it pays', async () => {
		open();
		fillCheque();
		submit('record-cheque-form');
		await vi.waitFor(() => expect(m.record.mutateAsync).toHaveBeenCalledTimes(1));
		expect(m.record.mutateAsync).toHaveBeenCalledWith({
			commandId: expect.any(String),
			req: {
				customer_lead_id: CUSTOMER,
				drawee_bank: 'HDFC Bank',
				drawee_ifsc: undefined,
				drawer_name: 'Sharma Medicos',
				received_on: undefined,
				notes: undefined,
				number: '004521',
				amount_paise: 100_000,
				cheque_date: '2026-12-10',
				allocations: [
					{ order_id: INV2, amount_paise: 80_000 },
					{ order_id: INV1, amount_paise: 20_000 }
				]
			}
		});
		expect(m.series.mutateAsync).not.toHaveBeenCalled();
	});

	it('what the person typed on a line is what is sent; an emptied line drops out', async () => {
		open();
		fillCheque();
		typeNumber(lineInput(INV1), '0');
		submit('record-cheque-form');
		await vi.waitFor(() => expect(m.record.mutateAsync).toHaveBeenCalledTimes(1));
		const req = m.record.mutateAsync.mock.calls[0]![0].req;
		expect(req.allocations).toEqual([{ order_id: INV2, amount_paise: 80_000 }]);
	});

	it('refuses lines that add up to more than the cheque, on the amount, before sending', async () => {
		open();
		fillCheque();
		typeNumber(lineInput(INV1), '600');
		await vi.waitFor(() => expect(text()).toContain('The lines add up to more than the cheque.'));
		submit('record-cheque-form');
		await vi.waitFor(() =>
			expect(el('[name="amount_rupees"]').getAttribute('aria-invalid')).toBe('true')
		);
		expect(m.record.mutateAsync).not.toHaveBeenCalled();
	});

	it('refuses a cheque with no number, bank or drawer before sending', async () => {
		open();
		submit('record-cheque-form');
		await vi.waitFor(() =>
			expect(el('input[name="number"]').getAttribute('aria-invalid')).toBe('true')
		);
		expect(m.record.mutateAsync).not.toHaveBeenCalled();
	});

	it('says a duplicate cheque number on the number field when Go refuses with its code', async () => {
		m.record.mutateAsync.mockRejectedValue(new ApiError(409, undefined, 'cheque_duplicate'));
		open();
		fillCheque();
		submit('record-cheque-form');
		await vi.waitFor(() => expect(m.record.mutateAsync).toHaveBeenCalledTimes(1));
		await vi.waitFor(() =>
			expect(el('input[name="number"]').getAttribute('aria-invalid')).toBe('true')
		);
	});

	describe('a post-dated set', () => {
		it('previews one cheque a month, numbered on, and sends them whole and unallocated', async () => {
			open();
			fillCheque();
			typeNumber('input[name="count"]', '3');
			const rows = [...document.querySelectorAll('[data-testid="series-cheque"]')].map(
				(r) => r.textContent
			);
			expect(rows).toHaveLength(3);
			expect(rows[0]).toContain('004521');
			expect(rows[2]).toContain('004523');
			// a set carries no allocation lines: they are made from each cheque's own page
			expect(document.querySelector('[data-testid="allocations"]')).toBeNull();
			submit('record-cheque-form');
			await vi.waitFor(() => expect(m.series.mutateAsync).toHaveBeenCalledTimes(1));
			expect(m.record.mutateAsync).not.toHaveBeenCalled();
			const { req } = m.series.mutateAsync.mock.calls[0]![0];
			expect(req.customer_lead_id).toBe(CUSTOMER);
			expect(req.cheques).toEqual([
				{ number: '004521', cheque_date: '2026-12-10', amount_paise: 100_000 },
				{ number: '004522', cheque_date: '2027-01-10', amount_paise: 100_000 },
				{ number: '004523', cheque_date: '2027-02-10', amount_paise: 100_000 }
			]);
		});

		it('says so when the numbers would run past 999999, and sends nothing', async () => {
			open();
			fillCheque();
			type('input[name="number"]', '999999');
			typeNumber('input[name="count"]', '2');
			submit('record-cheque-form');
			await vi.waitFor(() =>
				expect(el('input[name="count"]').getAttribute('aria-invalid')).toBe('true')
			);
			expect(m.series.mutateAsync).not.toHaveBeenCalled();
		});

		it('asks for the first cheque before it shows a set', () => {
			open();
			typeNumber('input[name="count"]', '2');
			expect(text()).toContain("Type the first cheque's number and date to see the set.");
		});
	});

	it('picking another customer reads that customer and clears the lines of the last one', () => {
		open(false);
		expect(document.querySelector('[data-testid="allocations"]')).toBeNull();
		type('input[aria-label="Customer"]', U(101));
		expect(h.leads.at(-1)!()).toBe(U(101));
		expect(document.querySelector('[data-testid="allocations"]')).not.toBeNull();
	});

	it('says it is still reading what the customer owes', () => {
		h.dues = undefined;
		open();
		expect(text()).toContain('Reading what this customer owes...');
	});

	it('what other cheques already promise is not asked of this one again', () => {
		h.dues = [due(INV1, 'INV-1', 60_000, 25_000)];
		open();
		expect(el<HTMLInputElement>(lineInput(INV1)).value).toBe('350');
	});

	it('token orders appear as lines too', () => {
		h.dues = [];
		h.tokens = [fakeOrder({ id: U(401), number_display: 'SO-0412', grand_total_paise: 50_000 })];
		open();
		const label = document.querySelector('[data-testid="allocations"]')!.textContent;
		expect(label).toContain('Advance for SO-0412');
	});

	it('says nothing is owed when there is nothing to pay, and the cheque is kept unallocated', () => {
		h.dues = [];
		open();
		expect(text()).toContain('Nothing is owed and no order waits for its advance.');
	});
});

describe('change what a cheque pays', () => {
	const alloc = (order_id: string, amount_paise: number, invoice_number: string) =>
		fake(ChequeAllocationDto, {
			order_id,
			amount_paise,
			order_number: `SO-${order_id.slice(-3)}`,
			invoice_number
		});
	const cheque = (over: Parameters<typeof fakeCheque>[0] = {}) =>
		fakeCheque({
			id: CHEQUE,
			customer_lead_id: CUSTOMER,
			state: 'in_hand',
			amount_paise: 100_000,
			unallocated_paise: 0,
			allocations: [alloc(INV1, 100_000, 'INV-1')],
			...over
		});
	const open = (c = cheque()) => {
		component = mount(ChequeAllocateSheet, {
			target,
			props: { cheque: c, open: true, onOpenChange: vi.fn() }
		});
		flushSync();
	};
	beforeEach(() => {
		h.dues = [due(INV1, 'INV-1', 100_000, 100_000), due(INV2, 'INV-2', 70_000)];
		h.others = [];
	});

	it('reads the customer while the sheet is open', () => {
		open();
		expect(h.leads.at(-1)!()).toBe(CUSTOMER);
	});

	it('opens on what the cheque already pays, and its own promise does not count against its invoice', () => {
		open();
		expect(el<HTMLInputElement>(lineInput(INV1)).value).toBe('1000');
		expect(el<HTMLInputElement>(lineInput(INV2)).value).toBe('');
	});

	it('moves the money between invoices and sends every line that has an amount', async () => {
		open();
		typeNumber(lineInput(INV1), '300');
		typeNumber(lineInput(INV2), '700');
		submit('cheque-allocate-form');
		await vi.waitFor(() => expect(m.allocate.mutateAsync).toHaveBeenCalledTimes(1));
		expect(m.allocate.mutateAsync).toHaveBeenCalledWith({
			id: CHEQUE,
			req: {
				allocations: [
					{ order_id: INV1, amount_paise: 30_000 },
					{ order_id: INV2, amount_paise: 70_000 }
				]
			}
		});
	});

	it('refuses lines past the cheque amount, on the first line with an amount', async () => {
		open();
		typeNumber(lineInput(INV2), '700');
		await vi.waitFor(() => expect(text()).toContain('The lines add up to more than the cheque.'));
		submit('cheque-allocate-form');
		await vi.waitFor(() => expect(el(lineInput(INV1)).getAttribute('aria-invalid')).toBe('true'));
		expect(m.allocate.mutateAsync).not.toHaveBeenCalled();
	});

	describe('after clearance', () => {
		const cleared = () =>
			cheque({
				state: 'cleared',
				unallocated_paise: 40_000,
				allocations: [alloc(INV1, 60_000, 'INV-1')]
			});

		it('shows what was paid as fixed, and offers only the other orders for the rest', () => {
			open(cleared());
			expect(el('[data-testid="allocations-paid"]').textContent).toContain('Invoice INV-1: ₹600');
			expect(document.querySelector(lineInput(INV1))).toBeNull();
			expect(document.querySelector(lineInput(INV2))).not.toBeNull();
			expect(el('[data-testid="allocation-total"]').textContent).toContain('of ₹400');
		});

		it('sends the lines Go already has exactly as they are, then the new ones', async () => {
			open(cleared());
			typeNumber(lineInput(INV2), '400');
			submit('cheque-allocate-form');
			await vi.waitFor(() => expect(m.allocate.mutateAsync).toHaveBeenCalledTimes(1));
			expect(m.allocate.mutateAsync).toHaveBeenCalledWith({
				id: CHEQUE,
				req: {
					allocations: [
						{ order_id: INV1, amount_paise: 60_000 },
						{ order_id: INV2, amount_paise: 40_000 }
					]
				}
			});
		});

		it('says so when no other order waits for money', () => {
			h.dues = [due(INV1, 'INV-1', 100_000, 100_000)];
			open(cleared());
			expect(text()).toContain(
				'No other order is waiting for money. The rest stays on the cheque.'
			);
		});
	});
});

describe('make a deposit slip', () => {
	const toDeposit = () => ({
		items: [
			fakeCheque({
				id: U(501),
				number: '000001',
				drawer_name: 'Sharma',
				amount_paise: 50_000,
				days_to_stale: 40
			}),
			fakeCheque({
				id: U(502),
				number: '000002',
				drawer_name: 'Gupta',
				amount_paise: 25_000,
				days_to_stale: 40
			})
		],
		more: false
	});
	const open = () => {
		component = mount(SlipSheet, { target, props: { open: true, onOpenChange: vi.fn() } });
		flushSync();
	};
	const tick = (n: string, who: string) => {
		checkboxNamed(`${who} · ${n}`).click();
		flushSync();
	};

	beforeEach(() => {
		h.accounts = [fakeBankAccount({ id: U(601), name: 'HDFC Current', active: true })];
		h.toDeposit = toDeposit();
	});

	it('lists the cheques ready to go, with a running total of the ones picked', () => {
		open();
		expect(el('[data-testid="slip-cheques"]').textContent).toContain('Sharma · 000001');
		expect(document.querySelector('[data-testid="slip-total"]')).toBeNull();
		tick('000001', 'Sharma');
		tick('000002', 'Gupta');
		expect(slipTotal()).toBe('2 cheques · ₹750.00');
		tick('000002', 'Gupta');
		expect(slipTotal()).toBe('1 cheque · ₹500.00');
	});

	it('the one active account is chosen already; the slip goes with the cheques picked', async () => {
		open();
		tick('000002', 'Gupta');
		submit('deposit-slip-form');
		await vi.waitFor(() => expect(m.create.mutateAsync).toHaveBeenCalledTimes(1));
		expect(m.create.mutateAsync).toHaveBeenCalledWith({
			req: { bank_account_id: U(601), cheque_ids: [U(502)] }
		});
	});

	it('a slip is never made empty', async () => {
		open();
		submit('deposit-slip-form');
		await vi.waitFor(() => expect(text()).toContain('Tick at least one cheque.'));
		expect(m.create.mutateAsync).not.toHaveBeenCalled();
	});

	it('warns when the company has no active bank account', () => {
		h.accounts = [fakeBankAccount({ id: U(601), active: false })];
		open();
		expect(text()).toContain('No active bank account.');
	});

	it('says when there are more due cheques than the page shows', () => {
		h.toDeposit = { ...toDeposit(), more: true };
		open();
		expect(document.querySelector('[data-testid="slip-more"]')).not.toBeNull();
	});

	it('says when no cheque is ready, and when it is still reading', () => {
		h.toDeposit = { items: [], more: false };
		open();
		expect(text()).toContain('No cheque is ready to deposit.');
		unmount(component!);
		component = undefined;
		document.body.innerHTML = '';
		target = document.body.appendChild(document.createElement('div'));
		h.toDeposit = undefined;
		open();
		expect(text()).toContain('Reading the cheques...');
	});
});

describe('change the cheques of a draft slip', () => {
	const own = () => [
		fake(DepositSlipChequeDto, {
			cheque_id: U(701),
			number: '000010',
			drawer_name: 'Rao',
			amount_paise: 10_000
		}),
		fake(DepositSlipChequeDto, {
			cheque_id: U(702),
			number: '000011',
			drawer_name: 'Iyer',
			amount_paise: 20_000
		})
	];
	const slip = () => fakeDepositSlip({ id: U(800), state: 'draft', cheques: own() });
	const open = () => {
		component = mount(SlipChequesSheet, {
			target,
			props: { slip: slip(), open: true, onOpenChange: vi.fn() }
		});
		flushSync();
	};

	beforeEach(() => {
		h.toDeposit = {
			items: [
				fakeCheque({
					id: U(703),
					number: '000012',
					drawer_name: 'Das',
					amount_paise: 5_000,
					days_to_stale: 20
				})
			],
			more: false
		};
	});

	it("opens with the slip's own cheques ticked, before the others on offer", () => {
		open();
		const labels = [...document.querySelectorAll('[data-testid="slip-cheques"] label')].map(
			(l) => l.textContent ?? ''
		);
		expect(labels[0]).toContain('Rao');
		expect(labels[1]).toContain('Iyer');
		expect(labels[2]).toContain('Das');
		expect(slipTotal()).toBe('2 cheques · ₹300.00');
	});

	it('saves the cheques as they are ticked now', async () => {
		open();
		checkboxNamed('Rao · 000010').click();
		checkboxNamed('Das · 000012').click();
		flushSync();
		submit('slip-cheques-form');
		await vi.waitFor(() => expect(m.setCheques.mutateAsync).toHaveBeenCalledTimes(1));
		expect(m.setCheques.mutateAsync).toHaveBeenCalledWith({
			id: U(800),
			req: { cheque_ids: [U(702), U(703)] }
		});
	});

	it('never leaves the slip empty', async () => {
		open();
		checkboxNamed('Rao · 000010').click();
		checkboxNamed('Iyer · 000011').click();
		flushSync();
		submit('slip-cheques-form');
		await vi.waitFor(() => expect(text()).toContain('Tick at least one cheque.'));
		expect(m.setCheques.mutateAsync).not.toHaveBeenCalled();
	});
});

describe('a failed read of what the customer owes', () => {
	beforeEach(() => {
		h.dues = undefined;
		h.readError = new NetworkError(new Error('offline'));
	});
	afterEach(() => {
		h.readError = null;
	});

	it('is said, never shown as nothing owed', () => {
		component = mount(RecordChequeSheet, {
			target,
			props: {
				open: true,
				onOpenChange: vi.fn(),
				prefill: {
					customer_lead_id: CUSTOMER,
					customer_name: 'Sharma Medicos',
					order_id: INV2,
					amount_paise: 100_000
				}
			}
		});
		flushSync();
		expect(text()).toContain("Couldn't load what this customer owes");
		expect(text()).not.toContain('Nothing is owed');
	});

	it('logging one cheque for the customer sends nothing', async () => {
		component = mount(RecordChequeSheet, {
			target,
			props: {
				open: true,
				onOpenChange: vi.fn(),
				prefill: { customer_lead_id: CUSTOMER, customer_name: 'Sharma Medicos' }
			}
		});
		flushSync();
		type('input[name="number"]', '004521');
		type('input[aria-label="Cheque date"]', '2026-12-10');
		type('input[name="drawee_bank"]', 'HDFC Bank');
		type('input[name="drawer_name"]', 'Sharma Medicos');
		typeNumber('input[name="amount_rupees"]', '1000');
		submit('record-cheque-form');
		await vi.waitFor(() =>
			expect(text()).toContain('Wait until what the customer owes has loaded.')
		);
		expect(m.record.mutateAsync).not.toHaveBeenCalled();
	});

	it('changing what a cheque pays sends nothing', async () => {
		component = mount(ChequeAllocateSheet, {
			target,
			props: {
				cheque: fakeCheque({ id: CHEQUE, customer_lead_id: CUSTOMER, state: 'in_hand' }),
				open: true,
				onOpenChange: vi.fn()
			}
		});
		flushSync();
		submit('cheque-allocate-form');
		await vi.waitFor(() =>
			expect(text()).toContain('Wait until what the customer owes has loaded.')
		);
		expect(m.allocate.mutateAsync).not.toHaveBeenCalled();
	});
});

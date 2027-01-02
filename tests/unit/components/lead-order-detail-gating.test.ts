/**
 * The lead and the order show the actions the caller's permissions allow (Go's route gates) and the ones the
 * record's state allows: a person who may only read sees none; a converted lead has no "Log call" but can still
 * change hands (Go allows /assign in every stage); an order offers ONE next step per state (the advance before the
 * confirm only while one is due, ADR 0074 / Go `advance_not_met`).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';

const held = vi.hoisted(() => ({ set: new Set<string>() }));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	session: {
		canAny: (...p: string[]) => p.some((x) => held.set.has(x)),
		can: (x: string) => held.set.has(x),
		principal: { membershipId: 'me' }
	}
}));

const mutation = vi.hoisted(() => () => ({
	isPending: false,
	isError: false,
	mutate: () => {},
	mutateAsync: async () => {},
	reset: () => {}
}));
const query = vi.hoisted(() => (data: unknown) => () => ({
	isPending: false,
	isError: false,
	error: null,
	data,
	refetch: () => {}
}));
const emptyList = vi.hoisted(
	() => () =>
		fakeInfiniteList({
			items: [],
			state: 'empty',
			hasNextPage: false,
			isFetchingNextPage: false,
			truncated: false,
			query: { error: null }
		})
);
const state = vi.hoisted(() => ({
	lead: {} as Record<string, unknown>,
	order: {} as Record<string, unknown>,
	stagePending: false,
	stageSent: 0
}));

vi.mock('#lib/features/leads/settings/queries.ts', () => ({
	leadSettingsQuery: () => ({ data: undefined })
}));
vi.mock('#lib/features/leads/queries.ts', () => ({
	leadDetailQuery: () => query(state.lead)(),
	leadList: emptyList,
	leadContactsQuery: () => query([])(),
	leadLicencesQuery: () => query([])(),
	leadDuplicatesQuery: () => query(undefined)(),
	changeStageMutation: () => ({
		...mutation(),
		isPending: state.stagePending,
		mutate: () => void state.stageSent++
	}),
	changeTemperatureMutation: mutation,
	convertLeadMutation: mutation,
	loseLeadMutation: mutation,
	reopenLeadMutation: mutation,
	reminderMutation: mutation,
	logCallMutation: mutation,
	reassignLeadMutation: mutation,
	createReminderMutation: mutation,
	createLeadMutation: mutation,
	updateLeadMutation: mutation,
	saveLeadContactMutation: mutation,
	deactivateLeadContactMutation: mutation,
	replaceLeadLicencesMutation: mutation,
	mergeLeadMutation: mutation,
	undoConversionMutation: mutation
}));
vi.mock('#lib/features/orders/queries.ts', () => ({
	orderQuery: () => query(state.order)(),
	paymentsQuery: () => query([])(),
	invoiceQuery: () => query(null)(),
	creditNotesQuery: () => query([])(),
	writeOffsQuery: () => query([])(),
	postWriteOffMutation: mutation,
	confirmOrderMutation: mutation,
	completeOrderMutation: mutation,
	generateInvoiceMutation: mutation,
	cancelOrderMutation: mutation,
	retryStockReleaseMutation: mutation,
	retryOrderCancellationMutation: mutation,
	packOrderMutation: mutation,
	mintCreditNoteMutation: mutation
}));
vi.mock('#lib/features/users/index.ts', () => ({
	memberNamesQuery: () => query(new Map())(),
	attributionName: (_m: Map<string, unknown>, id: string) => id,
	createMemberPicker: () => ({
		options: [],
		loading: false,
		failed: false,
		emptyState: '',
		setQuery: () => {}
	})
}));
vi.mock('#lib/features/leads/index.ts', () => ({
	createLeadPicker: () => ({
		options: [],
		loading: false,
		failed: false,
		emptyState: '',
		setQuery: () => {}
	})
}));

import LeadDetail from '#lib/features/leads/components/LeadDetail.svelte';
vi.mock('#lib/features/credit/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	recordReceiptMutation: mutation,
	retryReceiptMutation: () => mutation,
	receiptsList: () => ({ items: [], state: 'empty' })
}));

import OrderDetail from '#lib/features/orders/components/OrderDetail.svelte';
import { P } from '#lib/features/auth/permissions.ts';
import { fakeLead, fakeOrder, fakeOrderLine } from '../../support/fake/vitest.ts';
import { fakeInfiniteList } from '../../support/infinite-list-fake.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

beforeEach(() => {
	held.set = new Set();
	state.stagePending = false;
	state.stageSent = 0;
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
});

const buttons = () =>
	[...target.querySelectorAll('button')].map((b) => b.textContent?.trim() ?? '');
const has = (re: RegExp) => buttons().some((b) => re.test(b));

describe('the lead', () => {
	const lead = (stage: ReturnType<typeof fakeLead>['stage'], over: Record<string, unknown> = {}) =>
		fakeLead({ id: U(1), stage, contact_name: 'Mahesh Agarwal', ...over });
	const render = (l: Record<string, unknown>) => {
		state.lead = l;
		component = mount(LeadDetail, { target, props: { id: U(1) } });
		flushSync();
	};

	it('a reader sees the lead and none of its actions', () => {
		held.set = new Set([P.crmLeadsRead]);
		render(lead('contacted'));
		expect(target.textContent).toContain('Mahesh Agarwal');
		expect(has(/Log call|Mark lost|Edit|Reassign|Assign/)).toBe(false);
	});

	it('manage gives Log call, Mark lost and Edit; assign alone gives Reassign', () => {
		held.set = new Set([P.crmLeadsManage]);
		render(lead('contacted', { assignee_membership_id: U(7) }));
		expect(has(/^Log call$/)).toBe(true);
		expect(has(/Mark lost/)).toBe(true);
		expect(has(/^Edit$/)).toBe(true);
		expect(has(/Reassign/)).toBe(false);
		unmount(component!);
		held.set = new Set([P.crmLeadsAssign]);
		render(lead('contacted', { assignee_membership_id: U(7) }));
		expect(has(/Reassign/)).toBe(true);
		expect(has(/Log call|Mark lost/)).toBe(false);
	});

	it('a converted lead has no call or lose action, but can still change hands', () => {
		held.set = new Set([P.crmLeadsManage, P.crmLeadsAssign]);
		render(lead('converted', { assignee_membership_id: U(7) }));
		expect(has(/^Log call$|Mark lost/)).toBe(false);
		expect(has(/Reassign/)).toBe(true);
	});

	it('the stones take no second press while a stage change is in flight (RW2-M6)', () => {
		held.set = new Set([P.crmLeadsManage]);
		// the stones stay buttons (focus stays put); a press while the first change is in flight sends nothing
		const pressInterested = () =>
			[...target.querySelectorAll<HTMLButtonElement>('[aria-label="Lead stage"] button')]
				.find((b) => b.textContent?.includes('Interested'))!
				.click();
		state.stagePending = true;
		render(lead('contacted'));
		pressInterested();
		expect(state.stageSent).toBe(0);
		unmount(component!);
		state.stagePending = false;
		render(lead('contacted'));
		pressInterested();
		expect(state.stageSent).toBe(1);
	});

	it('a customer an import left without a mobile cannot be called: Log call is off and says why', () => {
		held.set = new Set([P.crmLeadsManage]);
		render(lead('contacted', { phone_e164: null }));
		const call = [...target.querySelectorAll<HTMLButtonElement>('button')].find(
			(b) => b.textContent?.trim() === 'Log call'
		)!;
		expect(call.disabled).toBe(true);
		const why = document.getElementById(call.getAttribute('aria-describedby') ?? '');
		expect(why?.textContent).toContain('Add a mobile to call or WhatsApp');
		// the mobile is drawn as missing, never blank
		expect(target.textContent).toContain('—');
	});

	it('a lead with gaps shows them and what they block (loaded with the pane, off the route chunk)', async () => {
		held.set = new Set([P.crmLeadsRead]);
		render(lead('converted', { missing_fields: [{ field: 'pincode', blocks: ['dispatch'] }] }));
		await vi.waitFor(() =>
			expect(target.querySelector('[data-testid="missing-fields"]')?.textContent).toContain(
				'PIN code'
			)
		);
	});

	it('a prospect’s gaps are a quiet note; a customer’s that stop work need attention', async () => {
		held.set = new Set([P.crmLeadsRead]);
		const gaps = [
			{ field: 'address', blocks: ['dispatch'] },
			{ field: 'state_code', blocks: ['quoting', 'invoicing'] }
		];
		const tray = () => target.querySelector<HTMLElement>('[data-testid="missing-fields"]');
		render(lead('new', { missing_fields: gaps }));
		await vi.waitFor(() => expect(tray()?.dataset.tone).toBe('info'));
		unmount(component!);
		render(lead('converted', { missing_fields: gaps }));
		await vi.waitFor(() => expect(tray()?.dataset.tone).toBe('warning'));
	});

	it('an unassigned lead says so and offers Assign', () => {
		held.set = new Set([P.crmLeadsAssign]);
		render(lead('new'));
		expect(target.textContent).toContain('Unassigned');
		expect(has(/^Assign$/)).toBe(true);
	});
});

describe('the order', () => {
	const order = (st: ReturnType<typeof fakeOrder>['state'], advanceDue = false) =>
		fakeOrder({
			id: U(10),
			state: st,
			advance: {
				mode: advanceDue ? 'fixed' : 'none',
				required_paise: advanceDue ? 50_000 : 0,
				paid_paise: 0,
				met: !advanceDue,
				waived: false
			},
			items: [fakeOrderLine({ quantity: 10, unit_sale_paise: 12_500, gst_rate_bps: 1800 })]
		});
	const render = (st: Parameters<typeof order>[0], advanceDue?: boolean) => {
		state.order = order(st, advanceDue);
		component = mount(OrderDetail, { target, props: { id: U(10) } });
		flushSync();
	};

	it('a reader sees the order and no action', () => {
		held.set = new Set([P.ordersOrdersRead]);
		render('confirmed');
		expect(has(/Pack order|Cancel order/)).toBe(false);
	});

	it('offers one next step per state, for the right permission', () => {
		held.set = new Set([P.ordersOrdersManage, P.ordersPaymentsRecord]);
		for (const [st, label, advanceDue] of [
			['quotation_approved', /Record advance/, true],
			['quotation_approved', /Confirm order/, false],
			['token_paid', /Confirm order/, false],
			['confirmed', /Pack order/, false],
			['packed', /Generate invoice/, false],
			['delivered', /Complete order/, false]
		] as const) {
			render(st, advanceDue);
			expect(has(label), st).toBe(true);
			unmount(component!);
			component = undefined;
		}
	});

	it('the advance needs payments.record; the rest needs orders.manage', () => {
		held.set = new Set([P.ordersOrdersManage]);
		render('quotation_approved', true);
		expect(has(/Record advance/)).toBe(false);
		unmount(component!);
		held.set = new Set([P.ordersPaymentsRecord]);
		render('confirmed');
		expect(has(/Pack order/)).toBe(false);
	});

	it('an invoiced order leaves dispatch to the Dispatch app, and a finished one cannot be cancelled', () => {
		held.set = new Set([P.ordersOrdersManage, P.ordersPaymentsRecord]);
		render('invoiced');
		expect(has(/Pack|Confirm|Complete|Generate|Record advance/)).toBe(false);
		expect(has(/Cancel order/)).toBe(true);
		unmount(component!);
		render('complete');
		expect(has(/Cancel order/)).toBe(false);
	});
});

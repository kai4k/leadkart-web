/**
 * What the Purchase component tests share: a stand-in for `queries.ts` whose reads answer from `world.data` and whose
 * writes record what they were sent in `world.sent` (and answer from `world.answers`, or fail with `world.rejects`), a
 * permission set for the session, and `mountIn` which mounts a component and returns its root. The queries module is
 * replaced, never the components: every component under test is the real one.
 */
import { type Component, flushSync, mount, unmount } from 'svelte';
import { openBillOfPayable } from '#lib/features/credit/api.ts';
import { fakeCreatedNumber } from '../../../support/fake/vitest.ts';

export const world = {
	held: new Set<string>(),
	membership: 'me',
	data: {} as Record<string, unknown>,
	errors: {} as Record<string, unknown>,
	sent: [] as Array<[string, unknown]>,
	/** the command id each money write carried, by write name, in order */
	commandIds: {} as Record<string, string[]>,
	answers: {} as Record<string, unknown>,
	rejects: {} as Record<string, unknown>,
	pending: false,
	/** the query of each section's list as its page last asked for it, by section */
	asked: {} as Record<string, () => unknown>
};

export function resetWorld(): void {
	world.held = new Set();
	world.membership = 'me';
	world.data = {};
	world.errors = {};
	world.sent = [];
	world.commandIds = {};
	world.answers = {};
	world.rejects = {};
	world.pending = false;
	world.asked = {};
}

/** The sent steps of one kind, in order. */
export const sentTo = (name: string): unknown[] =>
	world.sent.filter(([n]) => n === name).map(([, v]) => v);

const read = (key: string) => () => ({
	get data() {
		return world.data[key];
	},
	get isPending() {
		return world.data[key] === undefined && world.errors[key] === undefined;
	},
	get isError() {
		return world.errors[key] !== undefined;
	},
	get error() {
		return world.errors[key] ?? null;
	},
	isFetching: false,
	refetch: () => Promise.resolve()
});

const list = (key: string) => () => {
	const items = () => (world.data[key] as unknown[] | undefined) ?? [];
	return {
		get meta() {
			return world.data.meta;
		},
		get items() {
			return items();
		},
		get state() {
			return world.errors[key] ? 'error' : items().length === 0 ? 'empty' : 'ready';
		},
		hasNextPage: false,
		isFetchingNextPage: false,
		truncated: false,
		get query() {
			return { error: world.errors[key] ?? null, isPending: false, isError: false };
		},
		sentinelRef: null,
		rootRef: null,
		loadMore: () => {}
	};
};

/** A guarded write carries `commandId` beside what it sends: the id is kept apart, a lone `req` / `body` unwrapped. */
function record(name: string, v: unknown): void {
	if (typeof v !== 'object' || v === null || !('commandId' in v)) {
		world.sent.push([name, v]);
		return;
	}
	const { commandId, ...rest } = v as Record<string, unknown>;
	(world.commandIds[name] ??= []).push(String(commandId));
	const keys = Object.keys(rest);
	world.sent.push([name, keys.join() === 'req' || keys.join() === 'body' ? rest[keys[0]!] : rest]);
}

const write = (name: string) => () => ({
	get isPending() {
		return world.pending;
	},
	get isError() {
		return world.errors[name] !== undefined;
	},
	get error() {
		return world.errors[name] ?? null;
	},
	mutate: (v: unknown, o?: { onSuccess?: (answer: unknown) => void }) => {
		record(name, v);
		if (name in world.answers) o?.onSuccess?.(world.answers[name]);
	},
	mutateAsync: (v: unknown) => {
		record(name, v);
		if (world.rejects[name] !== undefined) return Promise.reject(world.rejects[name]);
		// an answer set to null is Go's 204 (the caller may write, not read)
		return Promise.resolve(
			name in world.answers
				? world.answers[name]
				: fakeCreatedNumber({ id: 'new-id', number: 'NEW-1' }, { lenient: true })
		);
	},
	reset: () => {}
});

/** The module `vi.mock('#lib/features/purchase/queries'…)` answers with. */
export function queriesStub(actual: { purchaseKeys: unknown }) {
	return {
		purchaseKeys: actual.purchaseKeys,
		SECTION_EXPORTS: {},
		supplierQuery: () => read('supplier')(),
		materialQuery: () => read('material')(),
		orderQuery: () => read('order')(),
		receiptQuery: () => read('receipt')(),
		billQuery: () => read('bill')(),
		paymentQuery: () => read('payment')(),
		debitNoteQuery: () => read('debitNote')(),
		challanQuery: () => read('challan')(),
		openingPayableQuery: () => read('openingPayable')(),
		reorderQuery: () => read('reorder')(),
		supplierLedger: list('ledger'),
		materialMovements: list('movements'),
		sectionRows: new Proxy(
			{},
			{
				get: (_t, section) => (getFilters?: () => unknown) => {
					if (getFilters) world.asked[String(section)] = getFilters;
					return list('rows')();
				}
			}
		),
		ageingQuery: read('ageing'),
		balancesQuery: read('balances'),
		itc04Query: read('itc04'),
		exportQuery: () => read('export')(),
		askItc04Mutation: () => write('askItc04')(),
		supplierOptionsQuery: read('supplierOptions'),
		materialOptionsQuery: read('materialOptions'),
		awaitingOrdersQuery: read('awaitingOrders'),
		unbilledReceiptsQuery: read('unbilledReceipts'),
		billsOfSupplierQuery: read('billsOfSupplier'),
		billPreviewQuery: read('billPreview'),
		payablesOfSupplierQuery: read('payablesOfSupplier'),
		...Object.fromEntries(
			[
				'createSupplier',
				'updateSupplier',
				'setSupplierActive',
				'createMaterial',
				'updateMaterial',
				'setMaterialActive',
				'adjustMaterial',
				'createOrder',
				'editOrder',
				'placeOrder',
				'cancelOrder',
				'cancelPayment',
				'cancelBill',
				'shortCloseOrder',
				'postReceipt',
				'retryReceipt',
				'cancelReceipt',
				'retryReceiptCancel',
				'retryDebitNote',
				'postBill',
				'reviseBill',
				'acceptVariance',
				'recordPayment',
				'issueDebitNote',
				'recordCreditNote',
				'sendChallan',
				'receiveChallan',
				'fillOpeningPayableBillNumber',
				'cancelOpeningPayable',
				'abandonReceipt',
				'abandonDebitNote',
				'cancelDebitNote',
				'cancelChallan',
				'cancelChallanReceipt'
			].map((n) => [`${n}Mutation`, write(n)])
		)
	};
}

/** The catalogue's product picker, answering with `world.data.products` (any text typed finds them all). */
export function productPickerStub() {
	const products = () =>
		(world.data.products as Array<{ id: string; name: string }> | undefined) ?? [];
	return {
		setQuery: () => {},
		get options() {
			return products().map((p) => ({ value: p.id, label: p.name }));
		},
		get hits() {
			return products();
		},
		loading: false,
		failed: false,
		emptyState: 'No product matches'
	};
}

let mounted: ReturnType<typeof mount> | undefined;
export function mountIn(
	component: Component<never, object, string>,
	props: Record<string, unknown> = {}
): HTMLElement {
	const target = document.body.appendChild(document.createElement('div'));
	mounted = mount(component as Component<Record<string, unknown>>, { target, props });
	flushSync();
	return target;
}
export function cleanup(): void {
	if (mounted) unmount(mounted);
	mounted = undefined;
	document.body.innerHTML = '';
}
/** Type into the named field as a person does: the text lands, then the field is left (a number field commits on blur). */
export function fill(root: ParentNode, name: string, value: string): void {
	const el = root.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${name}"]`);
	if (!el) throw new Error(`no field named ${name}`);
	el.value = value;
	el.dispatchEvent(new Event('input', { bubbles: true }));
	el.dispatchEvent(new FocusEvent('blur'));
	flushSync();
}
/** The input a label names (a line editor's fields carry no name, only their label). */
export function fieldByLabel(root: ParentNode, text: string | RegExp): HTMLInputElement {
	const label = [...root.querySelectorAll<HTMLLabelElement>('label')].find((l) =>
		typeof text === 'string'
			? (l.textContent ?? '').trim().startsWith(text)
			: text.test(l.textContent ?? '')
	);
	const el = label?.htmlFor ? document.getElementById(label.htmlFor) : null;
	if (!el) throw new Error(`no field labelled ${String(text)}`);
	return el as HTMLInputElement;
}
/** Type into a field already found, then leave it. */
export function typeInto(el: HTMLInputElement | HTMLTextAreaElement, value: string): void {
	el.value = value;
	el.dispatchEvent(new Event('input', { bubbles: true }));
	el.dispatchEvent(new FocusEvent('blur'));
	flushSync();
}
/** The line trays of an editor given its `testId`. */
export const lineRows = (testId: string): HTMLElement[] => [
	...document.querySelectorAll<HTMLElement>(`[data-testid="${testId}-row"]`)
];
/** Choose the option with this value in whichever select offers it (a select without a name). */
export function chooseOffered(value: string): void {
	const el = [...document.querySelectorAll<HTMLSelectElement>('select')].find((s) =>
		[...s.options].some((o) => o.value === value)
	);
	if (!el) throw new Error(`no select offers ${value}`);
	el.value = value;
	el.dispatchEvent(new Event('change', { bubbles: true }));
	el.dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
}
/** Add a line of the other document (`LineAdder`): choose it, then press its Add. */
export function addOffered(value: string): void {
	chooseOffered(value);
	const select = [...document.querySelectorAll<HTMLSelectElement>('select')].find(
		(s) => s.value === value
	)!;
	const add = [
		...(select.closest('[data-slot="line-adder"]')?.querySelectorAll('button') ?? [])
	].find((b) => b.textContent?.trim() === 'Add');
	if (!add) throw new Error(`no Add beside the select offering ${value}`);
	add.click();
	flushSync();
}
/** Choose an option of the named select. */
export function choose(root: ParentNode, name: string, value: string): void {
	const el = root.querySelector<HTMLSelectElement>(`select[name="${name}"]`);
	if (!el) throw new Error(`no select named ${name}`);
	el.value = value;
	el.dispatchEvent(new Event('change', { bubbles: true }));
	el.dispatchEvent(new Event('input', { bubbles: true }));
	flushSync();
}
/** Types digits into whatever is focused (each digit is a keydown on the active date segment, as a keyboard does). */
export function typeDigits(digits: string): void {
	for (const key of digits) {
		(document.activeElement as HTMLElement).dispatchEvent(
			new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
		);
		flushSync();
	}
}
/** Enter a day / month / year (`DDMMYYYY`) into one date field group, as typed. */
export function enterDate(group: Element, ddmmyyyy: string): void {
	const first = group.querySelector<HTMLElement>('[data-segment]:not([data-segment="literal"])');
	if (!first) throw new Error('no date segments');
	first.focus();
	typeDigits(ddmmyyyy);
}
/** The date field groups of a picker or range picker, in order. */
export const dateGroups = (root: ParentNode = document): HTMLElement[] => [
	...root.querySelectorAll<HTMLElement>(
		'[data-slot="date-field-input"], [data-slot="date-range-field-input"]'
	)
];
export const byText = (root: ParentNode, selector: string, text: string | RegExp) =>
	[...root.querySelectorAll<HTMLElement>(selector)].find((e) =>
		typeof text === 'string' ? e.textContent?.trim() === text : text.test(e.textContent ?? '')
	);
export const button = (root: ParentNode, text: string | RegExp) =>
	byText(root, 'button', text) as HTMLButtonElement | undefined;

/**
 * The credit feature's `openBillsQuery` for the supplier side: answers from `world.data.owingBills` (payables rows, as Go
 * lists them) as the open bills the gateway reads out of them (`credit/api.ts`), loading while none are set.
 */
export function openBillsStub() {
	const rows = () => world.data.owingBills as Parameters<typeof openBillOfPayable>[0][] | undefined;
	return () => ({
		get data() {
			return rows()?.map(openBillOfPayable);
		},
		get isPending() {
			return rows() === undefined && world.errors.owingBills === undefined;
		},
		get isError() {
			return world.errors.owingBills !== undefined;
		},
		get error() {
			return world.errors.owingBills ?? null;
		},
		isFetching: false,
		refetch: () => Promise.resolve()
	});
}

/**
 * The credit feature's `queries.ts` as a stand-in: the open bills answer from `world.data.owingBills`, the credits of a
 * party from `world.data.partyCredits`, the applications of a record from `world.data.applications`; the writes record what
 * they were sent (`applyCredit`, `reverseApplication`, `recordReceipt`) and fail with `world.rejects[name]`.
 */
export function creditQueriesStub() {
	return {
		openBillsQuery: openBillsStub(),
		partyCreditsQuery: () => read('partyCredits')(),
		applicationsList: () => list('applications')(),
		applyCreditMutation: () => write('applyCredit')(),
		reverseApplicationMutation: () => write('reverseApplication')(),
		recordReceiptMutation: () => write('recordReceipt')(),
		refundAdvanceMutation: () => write('refundAdvance')(),
		refundOrderMutation: () => write('refundOrder')(),
		undoRefundMutation: () => write('undoRefund')()
	};
}
/** What the members' names read: nobody known. */
export const membersStub = () => ({
	attributionName: (_names: unknown, id: string | undefined) =>
		id ? `Member ${id.slice(-2)}` : '?',
	memberNamesQuery: () => ({ data: new Map() })
});

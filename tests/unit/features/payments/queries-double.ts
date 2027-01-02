/**
 * The Payments query hooks as a test double for the components: every read answers what the test put in `state`,
 * every write is a mutation whose `mutate` / `mutateAsync` the test can assert. Loaded by `vi.mock` through a dynamic
 * import, so a test file stays one `vi.mock` call instead of a hand-made module.
 */
import { vi } from 'vitest';

export interface DoubleState {
	receivable: unknown;
	opening: unknown;
	cheque: unknown;
	slip: unknown;
	readError: unknown;
	dues: unknown[] | undefined;
	tokens: unknown[] | undefined;
	others: unknown[] | undefined;
	toDeposit: unknown;
	/** the rows of each list the app asks for, and the params it asked with */
	rows: Record<'receivables' | 'cheques' | 'slips' | 'customers' | 'receipts', unknown[]>;
	asked: Array<{ list: string; params?: unknown; enabled: boolean }>;
}

const fresh = (): DoubleState => ({
	receivable: undefined,
	opening: undefined,
	cheque: undefined,
	slip: undefined,
	readError: null,
	dues: [],
	tokens: [],
	others: [],
	toDeposit: { items: [], more: false },
	rows: { receivables: [], cheques: [], slips: [], customers: [], receipts: [] },
	asked: []
});
export const state: DoubleState = fresh();

export const resetState = () => Object.assign(state, fresh());

export const mutation = () => ({
	mutateAsync: vi.fn().mockResolvedValue(null),
	mutate: vi.fn(),
	reset: vi.fn(),
	isPending: false,
	error: null as unknown
});
type Mutation = ReturnType<typeof mutation>;
const names = [
	'logReminder',
	'changeDueDate',
	'recordCheque',
	'recordChequeSeries',
	'depositCheque',
	'clearCheque',
	'representCheque',
	'settleCheque',
	'undoChequeStep',
	'bounceCheque',
	'returnCheque',
	'setChequeAllocations',
	'complaintCheque',
	'noticeCheque',
	'createDepositSlip',
	'setSlipCheques',
	'depositSlip',
	'clearSlip',
	'fillOpeningBillNumber',
	'cancelOpeningReceivable'
] as const;
export const muts = {} as Record<(typeof names)[number], Mutation>;
export const resetMutations = () => {
	for (const n of names) muts[n] = mutation();
};
resetMutations();

const read = (key: 'receivable' | 'opening' | 'cheque' | 'slip') => () => ({
	get isPending() {
		return state[key] === undefined && state.readError === null;
	},
	get isError() {
		return state.readError !== null;
	},
	get error() {
		return state.readError;
	},
	get data() {
		return state[key];
	},
	refetch: vi.fn()
});
const ofCustomer = (key: 'dues' | 'tokens' | 'others') => (getLead: () => string) => ({
	get data() {
		return state[key];
	},
	get isPending() {
		return state[key] === undefined && getLead() !== '';
	}
});
const listOf =
	(name: 'receivables' | 'cheques' | 'slips' | 'customers' | 'receipts') =>
	(getParams?: () => unknown, enabled: () => boolean = () => true) => {
		state.asked.push({
			list: name,
			params: typeof getParams === 'function' ? getParams() : undefined,
			enabled: enabled()
		});
		return {
			get items() {
				return state.rows[name];
			},
			get state() {
				return state.rows[name].length === 0 ? 'empty' : 'ready';
			},
			query: { isPending: false, isError: false, error: null },
			meta: undefined,
			hasNextPage: false,
			isFetching: false,
			isFetchingNextPage: false,
			truncated: false,
			sentinelRef: null,
			rootRef: null,
			error: null,
			loadMore: () => {}
		};
	};

export const queriesDouble = {
	receivableQuery: read('receivable'),
	openingReceivableQuery: read('opening'),
	chequeQuery: read('cheque'),
	depositSlipQuery: read('slip'),
	customerDuesQuery: ofCustomer('dues'),
	tokenOrdersQuery: ofCustomer('tokens'),
	customerChequesQuery: ofCustomer('others'),
	chequesToDepositQuery: () => ({
		get data() {
			return state.toDeposit;
		},
		get isPending() {
			return state.toDeposit === undefined;
		}
	}),
	receivablesList: listOf('receivables'),
	chequesList: listOf('cheques'),
	depositSlipsList: listOf('slips'),
	/** the Orders hook the Customers section reads (`orders/index.ts`), answered from the same state */
	/** the Credit hook the Receipts section reads (`credit/index.ts`), answered from the same state */
	receiptsList: (getParams?: () => unknown, enabled: () => boolean = () => true) =>
		listOf('receipts')(getParams, enabled),
	customerAccountsList: (enabled: () => boolean = () => true) =>
		listOf('customers')(undefined, enabled),
	logReminderMutation: () => muts.logReminder,
	changeDueDateMutation: () => muts.changeDueDate,
	recordChequeMutation: () => muts.recordCheque,
	recordChequeSeriesMutation: () => muts.recordChequeSeries,
	depositChequeMutation: () => muts.depositCheque,
	clearChequeMutation: () => muts.clearCheque,
	representChequeMutation: () => muts.representCheque,
	settleChequeMutation: () => muts.settleCheque,
	undoChequeStepMutation: () => muts.undoChequeStep,
	bounceChequeMutation: () => muts.bounceCheque,
	returnChequeMutation: () => muts.returnCheque,
	setChequeAllocationsMutation: () => muts.setChequeAllocations,
	complaintChequeMutation: () => muts.complaintCheque,
	noticeChequeMutation: () => muts.noticeCheque,
	createDepositSlipMutation: () => muts.createDepositSlip,
	setSlipChequesMutation: () => muts.setSlipCheques,
	depositSlipMutation: () => muts.depositSlip,
	clearSlipMutation: () => muts.clearSlip,
	fillOpeningBillNumberMutation: () => muts.fillOpeningBillNumber,
	cancelOpeningReceivableMutation: () => muts.cancelOpeningReceivable
};

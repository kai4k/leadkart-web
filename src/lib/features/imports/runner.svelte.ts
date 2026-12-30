/**
 * Approve: the ready rows (not left out, not flagged; for a per-row kind the rows to fix too, which Go holds in the Import
 * inbox) committed request after request (`planCommit`: a kind that lands rows as several imports, a workbook sheet, cuts
 * them as the whole-workbook run does), each through one resource mutation. Each request has its own command id, kept
 * until it has an answer: a retry after a lost answer resends the same request with the same id, and Go replays what it
 * already did (nothing is created twice). An import's last request carries `last_chunk`; a row two imports took has
 * their verdicts joined (`joinVerdicts`), and the kinds that held a row to fix are `held`: Done links their inboxes,
 * which are read again every second for ten while Go fills them.
 *
 * A refused chunk (a strict kind: a row fails; nothing of the chunk was written) gives its rows their verdicts and stops
 * the run, as does any failure that is Go's answer (409 `import_conflict`, a refusal of the caller, an answer that is
 * not the contract: the same request and id would replay it, so no retry is offered). Any other failure (network,
 * timeout, 5xx, 429) leaves the chunk unanswered: Go may have committed it, so the run is `offline` and only
 * `retry()` (the same request, the same id) goes on. From `stopped` only
 * `recheckAndContinue()` does: it dry-runs every row not created yet and goes back to Review, where Approve (from
 * `idle` only, and never while the checker runs) sends the rest under the same import. A reset of the draft while a
 * chunk is out ends the run.
 *
 * The lists the kind fills are re-read once: after the last chunk, or when the run stops (the chunks before it were
 * imported). The answer is per-row verdicts, not a resource, so nothing is written into the cache.
 */
import { useQueryClient, type QueryKey } from '@tanstack/svelte-query';
import { SvelteMap } from 'svelte/reactivity';
import { isApiError, isTransientError } from '#lib/api/api-errors.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots, sharedKeys } from '#lib/api/query-keys.ts';
import type { Checker } from './checker.svelte.ts';
import type { ImportDraft } from './draft.svelte.ts';
import { pollHeldRows } from './inbox/queries.ts';
import {
	commitTaken,
	joinVerdicts,
	planCommit,
	requestBody,
	verdictsOf,
	type ImportSource
} from './import-request-bodies.ts';
import { landedIndices } from './import-rows.ts';
import type { BulkImportBody, ImportKindKey, PlannedRequest, RowVerdict } from './types.ts';

type RunnerState = 'idle' | 'sending' | 'stopped' | 'offline' | 'done';

export interface Runner {
	/** From `idle`, while the checker is not busy: commits every ready row. */
	approve(): Promise<void>;
	/** From `offline`: sends the chunk whose answer was lost again, with its command id, and goes on. */
	retry(): Promise<void>;
	/** From `stopped`: re-checks every row not landed and goes back to Review. */
	recheckAndContinue(): Promise<void>;
	readonly state: RunnerState;
	/** Chunks committed, of the chunks this run sends. */
	readonly sent: { chunks: number; of: number };
	/** What stopped the run or took it offline; undefined after a refused chunk (its rows say why). */
	readonly failure: unknown;
	/** While `stopped`: the rows of the chunk that stopped it (sent, and not imported); none otherwise. */
	readonly refused: readonly number[];
	/** The kinds that held a row to fix in an Import inbox, this run (a sheet lands as several kinds). */
	readonly held: readonly ImportKindKey[];
}

/** What an import of each kind changes in the cache: the kind's lists. A kind joins when it imports. */
const LISTS: Partial<Record<ImportKindKey, () => QueryKey[]>> = {
	users: () => [sharedKeys.memberLists(), sharedKeys.memberNames(), sharedKeys.memberSearches()],
	platform_contacts: () => [queryRoots.supply],
	suppliers: () => [queryRoots.purchase],
	products: () => [queryRoots.inventory],
	batches: () => [queryRoots.inventory],
	// a customer is a CRM record with its credit account (Payments); the Customers sheet lands both
	customers: () => [queryRoots.crmLeads, queryRoots.orders, queryRoots.payments, queryRoots.home],
	customer_accounts: () => [
		queryRoots.crmLeads,
		queryRoots.orders,
		queryRoots.payments,
		queryRoots.home
	],
	// a customer's open bill is a receivable (Payments, Home), a supplier's a payable (Purchase): the Open bills sheet lands both
	opening_receivables: () => [queryRoots.payments, queryRoots.purchase, queryRoots.home],
	opening_payables: () => [queryRoots.payments, queryRoots.purchase, queryRoots.home]
};

/** Re-read after a run that wrote something: the kind's lists and the import log. */
export const listsOf = (kind: ImportKindKey): QueryKey[] => [
	...(LISTS[kind]?.() ?? []),
	queryRoots.imports
];

/**
 * Go answered the chunk (a refusal, or an answer that is not the contract, which a retry with the same id would only
 * replay): the run stops. Any other failure leaves the chunk unanswered.
 */
export const answeredBy = (error: unknown): boolean =>
	isApiError(error) && !isTransientError(error);

interface ChunkVars<Row> {
	body: BulkImportBody<Row>;
	commandId: string;
}

export function createRunner<Row>(draft: ImportDraft<Row>, checker: Checker): Runner {
	const qc = useQueryClient();
	let state = $state<RunnerState>('idle');
	let chunks = $state(0);
	let of = $state(0);
	let failure = $state.raw<unknown>();
	let refused = $state.raw<readonly number[]>([]);
	// the run's import and chunks, and the request waiting for an answer
	let source: ImportSource<Row> | undefined;
	let plan: PlannedRequest<Row>[] = [];
	let held = $state.raw<readonly ImportKindKey[]>([]);
	// what each row's requests made of it so far, joined (a row two kinds took is in two requests)
	const landed = new SvelteMap<number, RowVerdict>();
	let pending: ChunkVars<Row> | undefined;
	// the next approve continues a stopped run: the answers so far stay
	let carry: string | undefined;

	const commit = createResourceMutation({
		fn: ({ body, commandId }: ChunkVars<Row>) => draft.kind.send(body, commandId),
		invalidate: ({ body }, answer) =>
			answer.refused || body.last_chunk ? listsOf(body.leg ?? draft.kind.key) : [],
		invalidateOnError: ({ body }, error) =>
			answeredBy(error) ? listsOf(body.leg ?? draft.kind.key) : [],
		successToast: '',
		inlineErrors: true,
		gcTime: 0
	});

	/**
	 * A row is landed only when every import that holds it has answered: on a stop, a row the requests from `from` on
	 * still hold (its other kind never answered) goes back to unchecked, so continuing sends it again.
	 */
	function takeBackUnfinished(from: number): void {
		const open = plan.slice(from).flatMap((request) => request.rows.map((row) => row.index));
		draft.unland(open);
	}

	/** Back to `idle` with no run. */
	function clearRun(keepAnswers = false): void {
		source = undefined;
		plan = [];
		carry = keepAnswers ? draft.importId : undefined;
		if (!keepAnswers) {
			held = [];
			landed.clear();
		}
		pending = undefined;
		chunks = 0;
		of = 0;
		failure = undefined;
		refused = [];
		state = 'idle';
	}

	async function run(): Promise<void> {
		state = 'sending';
		failure = undefined;
		refused = [];
		for (let request = plan[chunks]; request && source; request = plan[chunks]) {
			const { rows } = request;
			// the rows landed so far, by this run's earlier chunks too, were sent before this request
			pending ??= {
				body: requestBody(source, rows, landedIndices(draft.rows), {
					dryRun: false,
					last: request.last,
					leg: request.leg,
					// what its rows took on the dry run that the earlier commits took (lane DR)
					taken: commitTaken(draft.rows, rows)
				}),
				commandId: crypto.randomUUID()
			};
			let answer;
			try {
				answer = await commit.mutateAsync(pending);
			} catch (error) {
				if (draft.importId !== source.importId) return clearRun();
				failure = error;
				if (!answeredBy(error)) {
					state = 'offline';
					return;
				}
				pending = undefined;
				refused = rows.map((row) => row.index);
				takeBackUnfinished(chunks);
				state = 'stopped';
				return;
			}
			// the draft was reset (or another file loaded) while the chunk was out: the answer has no rows to land in
			if (draft.importId !== source.importId) return clearRun();
			pending = undefined;
			const verdicts = verdictsOf(rows, answer.results, !answer.refused);
			for (const [index, verdict] of answer.refused ? [] : verdicts) {
				const before = landed.get(index);
				const joined = before ? joinVerdicts(before, verdict) : verdict;
				landed.set(index, joined);
				verdicts.set(index, joined);
				const owner = request.leg ?? draft.kind.key;
				if (verdict.state === 'held' && !held.includes(owner)) held = [...held, owner];
			}
			draft.setVerdicts(verdicts);
			if (!answer.refused) draft.markAnswered([...verdicts.keys()], request.leg ?? draft.kind.key);
			if (answer.refused) {
				refused = rows.map((row) => row.index);
				takeBackUnfinished(chunks);
				state = 'stopped';
				return;
			}
			chunks++;
		}
		state = 'done';
		// Go fills the inbox a moment after the answer: Done's link opens a list that has the rows
		if (held.length > 0) void pollHeldRows(qc);
	}

	return {
		get state() {
			return state;
		},
		get sent() {
			return { chunks, of };
		},
		get failure() {
			return failure;
		},
		get refused() {
			return refused;
		},
		get held() {
			return held;
		},

		async approve() {
			if (state !== 'idle' || checker.busy) return;
			// a per-row kind sends its rows to fix too: Go holds them in the Import inbox
			const sends = draft.kind.perRow ? ['ready', 'fix'] : ['ready'];
			const ready = draft.rows.filter(
				(row) => !row.excluded && !draft.flagged.has(row.index) && sends.includes(row.verdict.state)
			);
			if (ready.length === 0) return;
			source = {
				kind: draft.kind,
				importId: draft.importId,
				fileName: draft.fileName,
				rows: draft.rows
			};
			plan = planCommit(source, ready);
			// a continue after a stop keeps what the kinds that answered said of their rows: Done merges it with the rest
			if (carry !== draft.importId) {
				held = [];
				landed.clear();
			}
			carry = undefined;
			pending = undefined;
			chunks = 0;
			of = plan.length;
			if (draft.step === 'review') draft.next();
			await run();
		},

		async retry() {
			if (state === 'offline') await run();
		},

		async recheckAndContinue() {
			if (state !== 'stopped') return;
			clearRun(true);
			if (draft.step === 'done') draft.back();
			await checker.checkAll();
		}
	};
}

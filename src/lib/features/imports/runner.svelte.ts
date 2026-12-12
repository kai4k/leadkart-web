/**
 * Approve: the ready rows (not left out, not flagged; for a per-row kind the rows to fix too, which Go holds in the Import
 * inbox) committed in the kind's order, chunk after chunk
 * (`planRequests`), each through one resource mutation. Each chunk has its own command id, kept until that chunk has an
 * answer: a retry after a lost answer resends the same request with the same id, and Go replays what it already did
 * (nothing is created twice). The last chunk carries `last_chunk`.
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
import type { QueryKey } from '@tanstack/svelte-query';
import { isApiError, isTransientError } from '#lib/api/errors.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots, sharedKeys } from '#lib/api/query-keys.ts';
import type { Checker } from './checker.svelte.ts';
import type { ImportDraft } from './draft.svelte.ts';
import { planRequests, requestBody, verdictsOf, type ImportSource } from './requests.ts';
import { landedIndices } from './rows.ts';
import type { BulkImportBody, DraftRow, ImportKindKey } from './types.ts';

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
}

/** What an import of each kind changes in the cache: the kind's lists. A kind joins when it imports. */
const LISTS: Partial<Record<ImportKindKey, () => QueryKey[]>> = {
	users: () => [sharedKeys.memberLists(), sharedKeys.memberNames(), sharedKeys.memberSearches()],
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
	let state = $state<RunnerState>('idle');
	let chunks = $state(0);
	let of = $state(0);
	let failure = $state.raw<unknown>();
	let refused = $state.raw<readonly number[]>([]);
	// the run's import and chunks, and the request waiting for an answer
	let source: ImportSource<Row> | undefined;
	let plan: DraftRow<Row>[][] = [];
	let pending: ChunkVars<Row> | undefined;

	const commit = createResourceMutation({
		fn: ({ body, commandId }: ChunkVars<Row>) => draft.kind.send(body, commandId),
		invalidate: ({ body }, answer) =>
			answer.refused || body.last_chunk ? listsOf(draft.kind.key) : [],
		invalidateOnError: (_vars, error) => (answeredBy(error) ? listsOf(draft.kind.key) : []),
		successToast: '',
		inlineErrors: true,
		gcTime: 0
	});

	/** Back to `idle` with no run. */
	function clearRun(): void {
		source = undefined;
		plan = [];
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
		for (let rows = plan[chunks]; rows && source; rows = plan[chunks]) {
			// the rows landed so far, by this run's earlier chunks too, were sent before this request
			pending ??= {
				body: requestBody(source, rows, landedIndices(draft.rows), {
					dryRun: false,
					last: chunks === plan.length - 1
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
				state = 'stopped';
				return;
			}
			// the draft was reset (or another file loaded) while the chunk was out: the answer has no rows to land in
			if (draft.importId !== source.importId) return clearRun();
			pending = undefined;
			draft.setVerdicts(verdictsOf(rows, answer.results, !answer.refused));
			if (answer.refused) {
				refused = rows.map((row) => row.index);
				state = 'stopped';
				return;
			}
			chunks++;
		}
		state = 'done';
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
			plan = planRequests(source, ready);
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
			clearRun();
			if (draft.step === 'done') draft.back();
			await checker.checkAll();
		}
	};
}

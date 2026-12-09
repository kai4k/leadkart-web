/**
 * Approve: the ready rows (not left out) committed in the kind's order, chunk after chunk (`planRequests`), each
 * through one resource mutation. Each chunk has its own command id, kept until that chunk has an answer: a retry after
 * a lost answer resends the same request with the same id, and Go replays what it already did (nothing is created
 * twice). The last chunk carries `last_chunk`.
 *
 * A refused chunk (a row fails; nothing of the chunk was written) gives its rows their verdicts and stops the run, as
 * does any failure that is an answer (409 `import_conflict`, a refusal of the caller). A failure that may pass on its
 * own (network, timeout, 5xx, 429) leaves it `offline` until `retry()`. `recheckAndContinue()` dry-runs every row not
 * created yet and goes back to Review, where Approve sends the rest under the same import.
 *
 * The lists the kind fills are re-read once: after the last chunk, or when the run stops (the chunks before it were
 * imported). The answer is per-row verdicts, not a resource, so nothing is written into the cache.
 */
import type { QueryKey } from '@tanstack/svelte-query';
import { isTransientError } from '#lib/api/errors.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots, sharedKeys } from '#lib/api/query-keys.ts';
import type { Checker } from './checker.svelte.ts';
import type { ImportDraft } from './draft.svelte.ts';
import { planRequests, requestBody, verdictsOf } from './requests.ts';
import { createdIndices } from './rows.ts';
import type { BulkImportBody, DraftRow, ImportKindKey } from './types.ts';

type RunnerState = 'idle' | 'sending' | 'stopped' | 'offline' | 'done';

export interface Runner {
	approve(): Promise<void>;
	/** Sends the chunk whose answer was lost again, with its command id, and goes on. */
	retry(): Promise<void>;
	recheckAndContinue(): Promise<void>;
	readonly state: RunnerState;
	/** Chunks committed, of the chunks this run sends. */
	readonly sent: { chunks: number; of: number };
	/** What stopped the run or took it offline; undefined after a refused chunk (its rows say why). */
	readonly failure: unknown;
}

/** What an import of each kind changes in the cache: the kind's lists. A kind joins when it imports. */
const LISTS: Partial<Record<ImportKindKey, () => QueryKey[]>> = {
	users: () => [sharedKeys.memberLists(), sharedKeys.memberNames(), sharedKeys.memberSearches()]
};

/** Re-read after a run that wrote something: the kind's lists and the import log. */
const listsOf = (kind: ImportKindKey): QueryKey[] => [
	...(LISTS[kind]?.() ?? []),
	queryRoots.imports
];

interface ChunkVars<Row> {
	body: BulkImportBody<Row>;
	commandId: string;
}

export function createRunner<Row>(draft: ImportDraft<Row>, checker: Checker): Runner {
	let state = $state<RunnerState>('idle');
	let chunks = $state(0);
	let of = $state(0);
	let failure = $state.raw<unknown>();
	// the run's chunks, the rows committed before the next one, and the request waiting for an answer
	let plan: DraftRow<Row>[][] = [];
	let earlier: Set<number> = createdIndices([]);
	let pending: ChunkVars<Row> | undefined;

	const commit = createResourceMutation({
		fn: ({ body, commandId }: ChunkVars<Row>) => draft.kind.send(body, commandId),
		invalidate: ({ body }, answer) =>
			answer.refused || body.last_chunk ? listsOf(draft.kind.key) : [],
		invalidateOnError: (_vars, error) => (isTransientError(error) ? [] : listsOf(draft.kind.key)),
		successToast: '',
		inlineErrors: true,
		gcTime: 0
	});

	async function run(): Promise<void> {
		state = 'sending';
		failure = undefined;
		for (let rows = plan[chunks]; rows; rows = plan[chunks]) {
			pending ??= {
				body: requestBody(draft, rows, earlier, {
					dryRun: false,
					last: chunks === plan.length - 1
				}),
				commandId: crypto.randomUUID()
			};
			let answer;
			try {
				answer = await commit.mutateAsync(pending);
			} catch (error) {
				failure = error;
				if (isTransientError(error)) {
					state = 'offline';
					return;
				}
				pending = undefined;
				state = 'stopped';
				return;
			}
			pending = undefined;
			draft.setVerdicts(verdictsOf(rows, answer.results, !answer.refused));
			if (answer.refused) {
				state = 'stopped';
				return;
			}
			for (const row of rows) earlier.add(row.index);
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

		async approve() {
			if (state === 'sending' || state === 'offline') return;
			const ready = draft.rows.filter((row) => !row.excluded && row.verdict.state === 'ready');
			if (ready.length === 0) return;
			plan = planRequests(draft, ready);
			earlier = createdIndices(draft.rows);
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
			if (state === 'sending') return;
			plan = [];
			pending = undefined;
			chunks = 0;
			of = 0;
			failure = undefined;
			state = 'idle';
			if (draft.step === 'done') draft.back();
			await checker.checkAll();
		}
	};
}

/**
 * The ONE bulk-transfer orchestration, for leads and tasks alike (Go: `common/bulktransfer`, ADR 0076). A transfer
 * moves named records (up to 500 ids per call) or "everything of member A" (Go moves a batch and says how many
 * `remaining`). Both answer `{ batch_id, assigned, skipped, remaining }`. A feature's gateway supplies the call;
 * this file only repeats and adds up. No DOM, no cache, no fetch.
 */

/** Go takes at most this many ids in one bulk call. */
export const MAX_BULK_IDS = 500;

/** More batches than this (25,000 records) means something is wrong, not slow. */
const MAX_BATCHES = 50;

export interface BulkTransferResult<Skip> {
	batch_id: string;
	/** Records moved. Records already with the target count too (Go: `assigned`). */
	assigned: number;
	skipped: Skip[];
	remaining: number;
}

/** Selected ids in the batches Go takes in one call. */
export function idChunks(ids: readonly string[]): string[][] {
	const chunks: string[][] = [];
	for (let i = 0; i < ids.length; i += MAX_BULK_IDS) chunks.push(ids.slice(i, i + MAX_BULK_IDS));
	return chunks;
}

const empty = <Skip>(): BulkTransferResult<Skip> => ({
	batch_id: '',
	assigned: 0,
	skipped: [],
	remaining: 0
});

function add<Skip>(
	total: BulkTransferResult<Skip>,
	batch: BulkTransferResult<Skip>
): BulkTransferResult<Skip> {
	return {
		batch_id: batch.batch_id,
		assigned: total.assigned + batch.assigned,
		skipped: [...total.skipped, ...batch.skipped],
		remaining: batch.remaining
	};
}

/** How many records earlier batches moved before an error was thrown (the error object itself stays untouched). */
const movedBefore = new WeakMap<object, number>();

/** Records that were already moved when `error` stopped a transfer (0 when none, or when it is not a transfer error). */
export function movedBeforeError(error: unknown): number {
	return typeof error === 'object' && error !== null ? (movedBefore.get(error) ?? 0) : 0;
}

/** For a mutation's `invalidateOnError`: re-read `keys` only when an earlier batch really moved something. */
export function invalidateIfMoved<K>(
	keys: readonly K[]
): (vars: unknown, error: Error) => readonly K[] {
	return (_vars, error) => (movedBeforeError(error) > 0 ? keys : []);
}

/** Rethrows `error`, remembering what the batches before it moved. */
function failAfter(error: unknown, total: { assigned: number }): never {
	if (typeof error === 'object' && error !== null && total.assigned > 0)
		movedBefore.set(error, total.assigned);
	throw error;
}

/**
 * Named records, one call per 500. A call that fails stops the rest and is thrown; earlier batches stay done, and
 * `movedBeforeError` says how many they moved.
 */
export async function transferNamed<Skip>(
	send: (ids: string[]) => Promise<BulkTransferResult<Skip>>,
	ids: readonly string[]
): Promise<BulkTransferResult<Skip>> {
	let total = empty<Skip>();
	for (const chunk of idChunks(ids)) {
		try {
			total = add(total, await send(chunk));
		} catch (error) {
			failAfter(error, total);
		}
	}
	return total;
}

/**
 * "Everything of member A": repeats `send` until nothing remains, a batch moves nothing (a stuck queue never loops)
 * or the batch cap. `remaining` of the answer is what still waits. A failure (a 422, an expired session) is thrown:
 * the batches that already ran stay done and the caller re-reads.
 */
export async function transferAll<Skip>(
	send: () => Promise<BulkTransferResult<Skip>>
): Promise<BulkTransferResult<Skip>> {
	let total = empty<Skip>();
	for (let i = 0; i < MAX_BATCHES; i += 1) {
		let batch: BulkTransferResult<Skip>;
		try {
			batch = await send();
		} catch (error) {
			failAfter(error, total);
		}
		total = add(total, batch);
		if (batch.remaining === 0 || batch.assigned === 0) break;
	}
	return total;
}

/**
 * Go's verdict on every row before anything is written: dry runs in the kind's order, in chunks (`planRequests`), one
 * request at a time (a recheck waits behind a running check). Every dry run carries a NEW command id: Go keys a chunk
 * on it, and a reused id would replay the verdicts of other values. A dry run writes nothing, so it calls the kind's
 * gateway directly, as the whole workbook's run does (`book/book-run.svelte.ts`); only a commit is a resource mutation.
 *
 * `recheck(index)` after an edit sends the kind's recheck set (the row and the rows its verdict depends on) with every
 * row still waiting (one whose local flag cleared). Edits made while a call runs join one queued call, and an answer
 * for values edited since it was sent is dropped: the latest edit wins. A per-row kind's dry run assumes the source keys
 * the rows before it land (`assumedKeys`), so a repeat is to fix before the commit says so; and a chunk whose row takes
 * a unique value a row before it took goes again carrying it (`dryRunAgain`, lane DR), cut so that what it carries fits,
 * the rest starting the next chunk: its second answer stands.
 */
import type { ImportDraft } from './draft.svelte.ts';
import {
	assumedKeys,
	dryRunAgain,
	planRequests,
	requestBody,
	verdictsOf
} from './import-request-bodies.ts';
import { isLanded, landedIndices, laterStale, recheckIndices } from './import-rows.ts';
import type { DraftRow } from './types.ts';

export interface Checker {
	/** Every row that can be sent and has not landed yet. */
	checkAll(): Promise<void>;
	recheck(index: number): void;
	/**
	 * Leaves row `index` out (or puts it back) and rechecks what that leaves waiting: a row put back that was never
	 * checked, or a row whose repeat was the one left out.
	 */
	exclude(index: number, on: boolean): void;
	/** Rows answered of the rows `checkAll` sends. */
	readonly progress: { done: number; total: number };
	/** Why the last dry run failed (its rows stay unchecked); cleared by the next one that lands. */
	readonly failure: unknown;
	/** A dry run is running or queued: Approve waits for it (its verdicts may still change what is ready). */
	readonly busy: boolean;
}

/**
 * `sessionError` is the page's session guard (`useSessionGuard`): a dry run is no mutation, so its failure is handed
 * to the guard here (a session that ended leaves for sign-in) before it is kept in `failure`.
 */
export function createChecker<Row>(
	draft: ImportDraft<Row>,
	sessionError: (error: unknown) => boolean = () => false
): Checker {
	let done = $state(0);
	let total = $state(0);
	let failure = $state.raw<unknown>();
	let jobs = $state(0);
	let queue: Promise<unknown> = Promise.resolve();
	// the rows a queued recheck asks for: added to until that call starts
	let waiting: number[] | undefined;
	// the values each row took at its last dry-run answer (ready): what an edit of it gives up (review O-1)
	let held: Record<number, readonly string[]> = {};
	let heldFor: string | undefined;

	const sendable = (row: DraftRow<Row> | undefined): row is DraftRow<Row> =>
		row !== undefined && !row.excluded && !isLanded(row.verdict) && !draft.flagged.has(row.index);

	/** One call after another: a job starts when the one before it settled. */
	function enqueue(job: () => Promise<void>): Promise<void> {
		jobs++;
		const run = queue
			.then(job)
			.then(
				() => {
					failure = undefined;
				},
				(error: unknown) => {
					sessionError(error);
					failure = error;
					throw error;
				}
			)
			.finally(() => {
				jobs--;
			});
		queue = run.catch(() => {});
		return run;
	}

	/**
	 * Dry-runs `rows` and writes the verdicts of every row whose values are still the ones sent. A reset (or another
	 * file) meanwhile ends it: the answer belongs to an import the draft no longer holds.
	 */
	async function dryRun(rows: DraftRow<Row>[], answered?: (count: number) => void): Promise<void> {
		const source = {
			kind: draft.kind,
			importId: draft.importId,
			fileName: draft.fileName,
			rows: draft.rows
		};
		// another file, or a reset: what the old rows held is not this import's
		if (heldFor !== source.importId) held = {};
		heldFor = source.importId;
		const chunks = planRequests(source, rows);
		const earlier = landedIndices(draft.rows);
		const utf8 = new TextEncoder();
		for (let n = 0, chunk = chunks[0]; chunk; chunk = chunks[++n]) {
			// the verdicts as they are now: the chunks before this one were answered
			const bodyOf = (part: DraftRow<Row>[], taken?: Record<string, string>) =>
				requestBody(source, part, earlier, {
					dryRun: true,
					last: n === chunks.length - 1,
					assume: assumedKeys(draft.kind, draft.rows, part),
					taken
				});
			let { results } = await draft.kind.send(bodyOf(chunk), crypto.randomUUID());
			if (draft.importId !== source.importId) return;
			const again = dryRunAgain(
				draft.rows,
				chunk,
				results,
				(rows, taken) => utf8.encode(JSON.stringify(bodyOf(chunk.slice(0, rows), taken))).length
			);
			if (again) {
				if (again.rows < chunk.length) {
					chunks.splice(n + 1, 0, chunk.slice(again.rows));
					chunk = chunk.slice(0, again.rows);
				}
				const first = results;
				({ results } = await draft.kind.send(bodyOf(chunk, again.taken), crypto.randomUUID()));
				if (draft.importId !== source.importId) return;
				// each row keeps what its first answer took: the commit carries it back, as the CLI's does
				results = results.map((result) => {
					const takes = first.find((r) => r.index === result.index)?.takes;
					return takes ? { ...result, takes } : result;
				});
			}
			const verdicts = verdictsOf(chunk, results, false);
			for (const row of chunk) {
				if (draft.rows[row.index]?.values !== row.values) verdicts.delete(row.index);
				earlier.add(row.index);
			}
			draft.setVerdicts(verdicts);
			for (const [index, verdict] of verdicts)
				held[index] = verdict.state === 'ready' ? (verdict.takes?.values ?? []) : [];
			answered?.(chunk.length);
		}
	}

	/**
	 * Dry-runs again the later rows a change of `rows` left stale (`laterStale`): `before` is what each of them took
	 * before the change.
	 */
	async function restale(rows: readonly number[], before: (index: number) => readonly string[]) {
		const stale = laterStale(draft.rows, rows, before);
		if (stale.length > 0) await dryRun(stale.map((i) => draft.rows[i]).filter(sendable));
	}

	/** `restale` on its own, queued behind any running call: a change that sends no row (a row left out or put back). */
	function settle(rows: readonly number[], before: (index: number) => readonly string[]): void {
		const importId = draft.importId;
		enqueue(async () => {
			if (draft.importId === importId) await restale(rows, before);
		}).catch(() => {
			// kept in `failure`; the rows keep their verdicts until the next check
		});
	}

	function recheck(index: number): void {
		if (waiting) {
			waiting.push(index);
			return;
		}
		const asked = [index];
		waiting = asked;
		enqueue(async () => {
			waiting = undefined;
			const indices = recheckIndices(draft.kind, draft.rows, asked);
			const importId = draft.importId;
			const before: Record<number, readonly string[]> = Object.fromEntries(
				indices.map((i) => [i, held[i] ?? []])
			);
			await dryRun(indices.map((i) => draft.rows[i]).filter(sendable));
			// a later ready row that takes what a rechecked row now takes is a repeat of it (review M-6), and a later
			// clash with a value a rechecked row gave up may be gone (review O-1): both are checked again
			if (draft.importId === importId) await restale(indices, (i) => before[i] ?? []);
		}).catch(() => {
			// kept in `failure`; the rows stay unchecked and the next edit or check sends them again
		});
	}

	return {
		get progress() {
			return { done, total };
		},
		get failure() {
			return failure;
		},
		get busy() {
			return jobs > 0;
		},

		checkAll() {
			return enqueue(async () => {
				const rows = draft.rows.filter(sendable);
				done = 0;
				total = rows.length;
				await dryRun(rows, (count) => (done += count));
			});
		},

		recheck,

		exclude(index, on) {
			// leaving a row out frees what it took; putting it back claims it again (review R2-1)
			const had = on ? (held[index] ?? []) : [];
			draft.exclude(index, on);
			if (draft.rows.some((row) => row.verdict.state === 'unchecked' && sendable(row))) {
				recheck(index);
			}
			settle([index], () => had);
		}
	};
}

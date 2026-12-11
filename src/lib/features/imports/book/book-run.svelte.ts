/**
 * A whole workbook's import, as the CLI lands one (`cmd/import-workbook/run/run.go`): every sheet's dry run first, in
 * link order, in chunks of at most 500 rows and under Go's body limit (`chunkRows`), each assuming the parent keys
 * earlier sheets' dry runs passed and its own sheet's keys earlier chunks passed (`assume_keys`); then every sheet's
 * commit, in the same order, with the same chunks and import ids. A dry run writes nothing, so it calls the gateway
 * directly, as the per-kind checker does (`checker.svelte.ts`); every commit goes through one resource mutation. Every
 * chunk keeps its command id until it has an answer: a retry after a lost answer resends the same request with the same id,
 * and Go replays what it already did (nothing is posted twice).
 *
 * Unlike the CLI, which stops the whole run at the first failure, a sheet that fails (Go answered the chunk with a
 * failure, a dry run's or a commit's, or with an answer that is not the contract, which a retry with the same id would
 * only replay) stops only the sheets whose rows name a key of it, and says which; the others go on. Any other failure
 * (network, timeout, 5xx, 429) leaves the chunk unanswered: the run is `offline` and only `retry()` goes on. A sheet that is refused, that the person may not import, or that has no
 * rows is not sent; it stops nothing (Go judges the keys its dependents name).
 */
import { createResourceMutation } from '#lib/api/mutations.ts';
import { useSessionGuard } from '#lib/api/query-client.ts';
import { answeredBy, listsOf } from '../runner.svelte.ts';
import type { BulkImportBody } from '../types.ts';
import type { LandedRow } from '../workbook/api.ts';
import type { WorkbookRow } from '../workbook/kind.ts';
import type { WorkbookKindKey } from '../workbook/sheets.ts';
import type { BookRow, BookSheet } from './book.ts';
import {
	addKey,
	assumeKeys,
	chunksOf,
	linkedKinds,
	noKeys,
	sendable,
	SOURCE_KEY
} from './links.ts';

/** One chunk to a kind's bulk endpoint: every row as Go landed it (`workbook/api.ts` `landRows`). */
export type LandChunk = (
	key: WorkbookKindKey,
	body: BulkImportBody<WorkbookRow>,
	commandId: string
) => Promise<LandedRow[]>;

/**
 * Where a sheet stands: not sent (`skipped`), waiting its turn, dry-running, dry-run, committing, landed (`done`),
 * failed (Go answered a chunk with a failure), or `stopped` (a sheet it links to failed or stopped).
 */
export type SheetRunState =
	'skipped' | 'waiting' | 'checking' | 'checked' | 'importing' | 'done' | 'failed' | 'stopped';

interface SheetCounts {
	created: number;
	incomplete: number;
	alreadyThere: number;
	toFix: number;
}

export interface SheetRun {
	readonly key: WorkbookKindKey;
	readonly name: string;
	readonly sheet: BookSheet;
	readonly state: SheetRunState;
	/** Chunks answered in the phase the sheet is in, of its chunks. */
	readonly sent: { chunks: number; of: number };
	/** What Go answered when the sheet failed. */
	readonly failure: unknown;
	/** The sheet whose failure stopped this one. */
	readonly stoppedBy: string | undefined;
	/** Each row's latest answer, by row (none: not answered; a commit's replace the dry run's). */
	readonly outcomes: readonly (LandedRow | undefined)[];
	readonly counts: SheetCounts;
}

type BookRunState = 'idle' | 'running' | 'offline' | 'done';

export interface BookRun {
	readonly state: BookRunState;
	/** Dry runs, then commits. */
	readonly phase: 'check' | 'import';
	readonly sheets: readonly SheetRun[];
	/** Chunks answered, of the chunks the run sends (a failed or stopped sheet's unsent ones dropped). */
	readonly progress: { done: number; of: number };
	/** What took the run offline. */
	readonly failure: unknown;
	/** From `idle`: every dry run, then every commit. */
	start(): Promise<void>;
	/** From `offline`: the chunk whose answer was lost again, with its command id, and on. */
	retry(): Promise<void>;
}

interface Pending {
	key: WorkbookKindKey;
	body: BulkImportBody<WorkbookRow>;
	commandId: string;
}

/** One sheet's run state: a reactive record the run updates in place. */
function createSheetRun(sheet: BookSheet, fileName: string) {
	let state = $state<SheetRunState>(sendable(sheet) ? 'waiting' : 'skipped');
	let chunks = $state(0);
	let failure = $state.raw<unknown>();
	let stoppedBy = $state<string>();
	let outcomes = $state.raw<readonly (LandedRow | undefined)[]>(sheet.rows.map(() => undefined));
	let sentInAll = $state(0);
	const importId = crypto.randomUUID();
	let plan: BookRow[][] | undefined;

	const counts = $derived.by(() => {
		const c: SheetCounts = { created: 0, incomplete: 0, alreadyThere: 0, toFix: 0 };
		for (const o of outcomes) {
			if (o?.state === 'created') c.created++;
			else if (o?.state === 'incomplete') c.incomplete++;
			else if (o?.state === 'already_there') c.alreadyThere++;
			else if (o?.state === 'to_fix') c.toFix++;
		}
		return c;
	});

	return {
		importId,
		fileName,
		/** The sheet's chunks, cut once: the commits send the dry runs' chunks. */
		plan(): BookRow[][] {
			plan ??= chunksOf(sheet, fileName);
			return plan;
		},
		/** The planned chunk count, once cut; 0 before. */
		get planned() {
			return plan?.length ?? 0;
		},
		get sentInAll() {
			return sentInAll;
		},
		setState(next: SheetRunState) {
			state = next;
			chunks = 0;
		},
		/** Go refused a chunk: a dry run's answers are not what landed, they go; a commit's earlier chunks landed, they stay. */
		fail(error: unknown, landed: boolean) {
			state = 'failed';
			failure = error;
			if (!landed) outcomes = sheet.rows.map(() => undefined);
		},
		/** Not sent on: nothing of it landed (a dry run's answers are not what landed). */
		stop(by: string) {
			state = 'stopped';
			stoppedBy = by;
			outcomes = sheet.rows.map(() => undefined);
		},
		answered(start: number, rows: readonly LandedRow[]) {
			const next = [...outcomes];
			for (const row of rows) next[start + row.index] = row;
			outcomes = next;
			chunks++;
			sentInAll++;
		},
		clearOutcomes() {
			outcomes = sheet.rows.map(() => undefined);
		},
		view: {
			key: sheet.key,
			name: sheet.name,
			sheet,
			get state() {
				return state;
			},
			get sent() {
				return { chunks, of: plan?.length ?? 0 };
			},
			get failure() {
				return failure;
			},
			get stoppedBy() {
				return stoppedBy;
			},
			get outcomes() {
				return outcomes;
			},
			get counts() {
				return counts;
			}
		} satisfies SheetRun
	};
}

/**
 * How a workbook's chunks reach Go, made where the page is set up (the commit reads the page's query client). A dry run
 * (`check`) writes nothing: the gateway, called directly, like the per-kind checker's. A commit is the one resource
 * mutation: a sheet's lists are re-read after its last commit, or when Go refused a commit (the chunks before it
 * landed). The answer is per-row states, not a resource: nothing is written into the cache.
 */
export function createBookLanding(
	land: LandChunk,
	sessionError: (error: unknown) => boolean = useSessionGuard()
) {
	return {
		// a dry run is no mutation: its failure goes to the session guard here, as a commit's does in the mutation cache
		check: (async (key, body, commandId) => {
			try {
				return await land(key, body, commandId);
			} catch (error) {
				sessionError(error);
				throw error;
			}
		}) satisfies LandChunk,
		commit: createResourceMutation({
			fn: ({ key, body, commandId }: Pending) => land(key, body, commandId),
			invalidate: ({ key, body }) => (body.last_chunk ? listsOf(key) : []),
			invalidateOnError: ({ key }, error) => (answeredBy(error) ? listsOf(key) : []),
			successToast: '',
			inlineErrors: true,
			gcTime: 0
		})
	};
}

export type BookLanding = ReturnType<typeof createBookLanding>;

export function createBookRun(
	sheets: readonly BookSheet[],
	fileName: string,
	send: BookLanding
): BookRun {
	const runs = sheets.map((sheet) => createSheetRun(sheet, fileName));
	let state = $state<BookRunState>('idle');
	let phase = $state<'check' | 'import'>('check');
	let failure = $state.raw<unknown>();
	// where the run is: the phase above, the sheet, the chunk, and the request waiting for an answer
	let at = 0;
	let chunk = 0;
	let pending: Pending | undefined;
	const passed = noKeys();

	/** The sheet that stops `sheet`: one its rows name a key of that failed or stopped. */
	const stopper = (sheet: BookSheet) => {
		const parents = linkedKinds(sheet);
		return runs.find(
			(r) => parents.has(r.view.key) && (r.view.state === 'failed' || r.view.state === 'stopped')
		);
	};

	/** Sends chunk `chunk` of `run` in the phase; false when the run went offline. */
	async function sendChunk(
		run: ReturnType<typeof createSheetRun>,
		rows: readonly BookRow[],
		last: boolean
	): Promise<boolean> {
		const dryRun = phase === 'check';
		pending ??= {
			key: run.view.key,
			commandId: crypto.randomUUID(),
			body: {
				dry_run: dryRun,
				import_id: run.importId,
				file_name: fileName,
				last_chunk: last,
				...(dryRun ? withAssumed(run.view.key, rows) : {}),
				rows: rows.map((row) => row.row)
			}
		};
		let answer: LandedRow[];
		try {
			answer = dryRun
				? await send.check(pending.key, pending.body, pending.commandId)
				: await send.commit.mutateAsync(pending);
		} catch (error) {
			if (!answeredBy(error)) {
				failure = error;
				state = 'offline';
				return false;
			}
			pending = undefined;
			run.fail(error, !dryRun);
			return true;
		}
		pending = undefined;
		const start = run
			.plan()
			.slice(0, chunk)
			.reduce((n, part) => n + part.length, 0);
		run.answered(start, answer);
		if (dryRun)
			for (const row of answer)
				if (row.state === 'created' || row.state === 'incomplete')
					addKey(passed, run.view.key, rows[row.index]?.row[SOURCE_KEY]);
		return true;
	}

	function withAssumed(key: WorkbookKindKey, rows: readonly BookRow[]) {
		const assume = assumeKeys(key, rows, passed);
		return assume ? { assume_keys: assume } : {};
	}

	async function run(): Promise<void> {
		state = 'running';
		failure = undefined;
		for (; ; phase = 'import', at = 0) {
			for (; at < runs.length; at++, chunk = 0) {
				const sheet = runs[at];
				if (!sheet) break;
				const ready = phase === 'check' ? 'waiting' : 'checked';
				if (chunk === 0 && pending === undefined) {
					if (sheet.view.state !== ready) continue;
					const by = stopper(sheet.view.sheet);
					if (by) {
						sheet.stop(by.view.name);
						continue;
					}
					sheet.setState(phase === 'check' ? 'checking' : 'importing');
					// the commit's answers are what landed: a row it does not reach has none
					if (phase === 'import') sheet.clearOutcomes();
				}
				const plan = sheet.plan();
				for (let rows = plan[chunk]; rows; rows = plan[++chunk]) {
					if (!(await sendChunk(sheet, rows, chunk === plan.length - 1))) return;
					if (sheet.view.state === 'failed') break;
				}
				if (sheet.view.state !== 'failed') sheet.setState(phase === 'check' ? 'checked' : 'done');
			}
			if (phase === 'import') break;
		}
		state = 'done';
	}

	return {
		get state() {
			return state;
		},
		get phase() {
			return phase;
		},
		sheets: runs.map((r) => r.view),
		get progress() {
			let done = 0;
			let of = 0;
			for (const r of runs) {
				if (!sendable(r.view.sheet)) continue;
				done += r.sentInAll;
				const s = r.view.state;
				of += s === 'failed' || s === 'stopped' ? r.sentInAll : 2 * r.planned;
			}
			return { done, of };
		},
		get failure() {
			return failure;
		},
		async start() {
			if (state !== 'idle') return;
			// every sheet cut at once, so the progress knows its end; a row over what one request may carry fails its sheet
			for (const r of runs) {
				if (r.view.state !== 'waiting') continue;
				try {
					r.plan();
				} catch (error) {
					r.fail(error, false);
				}
			}
			await run();
		},
		async retry() {
			if (state === 'offline') await run();
		}
	};
}

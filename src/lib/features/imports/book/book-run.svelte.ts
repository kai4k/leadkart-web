/**
 * A whole workbook's import, as the CLI lands one (`cmd/import-workbook/run/run.go`): every sheet's dry run first, in
 * link order, in chunks of at most 500 rows and under Go's body limit (`chunkRows`), each assuming the parent keys
 * earlier sheets' dry runs passed and its own sheet's keys earlier chunks passed (`assume_keys`); then every sheet's
 * commit, in the same order, with the same chunks and import ids. A dry run writes nothing, so it calls the gateway
 * directly, as the per-kind checker does (`checker.svelte.ts`); every commit goes through one resource mutation. Every
 * chunk keeps its command id until it has an answer: a retry after a lost answer resends the same request with the same id,
 * and Go replays what it already did (nothing is posted twice).
 *
 * A sheet lands as one or more kinds (`routeSheetRows`): each kind is its own import with its own import id and chunks,
 * sent one kind after the other (a customer, then its account), and a row's answer is what its kinds answered, merged
 * (`mergeLanded`: the worst state, every reason).
 *
 * A dry-run chunk whose row takes a unique value an earlier chunk of its kind took goes again carrying it, cut as the
 * CLI cuts it so that what its rows could carry back fits (`import-taken-values.ts` `sendAgain`, lane DR): its second answer stands,
 * and the rest of the chunk starts the next one. Each commit carries what its rows would take (their first dry-run
 * answer) that the kind's earlier commits took.
 *
 * Unlike the CLI, which stops the whole run at the first failure, a sheet that fails (Go answered the chunk with a
 * failure, a dry run's or a commit's, or with an answer that is not the contract, which a retry with the same id would
 * only replay) stops only the kinds whose rows name a key of it (conformance design 4.2.2: a customer's bill names its
 * account, not the suppliers), and says which; the others go on. A sheet every kind of which is stopped is `stopped`; one
 * of which only some are leaves those kinds' rows to fix, waiting for the record they name. Any other failure
 * (network, timeout, 5xx, 429) leaves the chunk unanswered: the run is `offline` and only `retry()` goes on. A sheet that is refused, that the person may not import, or that has no
 * rows is not sent; it stops nothing (Go judges the keys its dependents name). A kind the person may not import is
 * not sent either: its rows are to fix here.
 * After a commit that held rows the inbox lists and Complete your data are read again every second for ten (Go fills
 * the inbox a moment after the answer).
 */
import { useQueryClient } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { useSessionGuard } from '#lib/api/query-client.ts';
import { pollHeldRows } from '../inbox/queries.ts';
import { listsOf } from '../landed-lists.ts';
import { answeredBy } from '../runner.svelte.ts';
import { claimedBy, longestKey, sendAgain, type RowTakes } from '../import-taken-values.ts';
import type { BulkImportBody } from '../types.ts';
import type { LandedRow } from '../workbook/api.ts';
import type { WorkbookRow } from '../workbook/workbook-kind.ts';
import { addKey, assumeKeys, LINKS, noKeys, SOURCE_KEY } from '../workbook/links.ts';
import { mergeLanded, routeSheetRows } from '../workbook/workbook-route.ts';
import {
	WORKBOOK_SHEETS,
	type WorkbookKindKey,
	type WorkbookSheetKey
} from '../workbook/workbook-sheets.ts';
import type { BookSheet } from './book.ts';
import { linkedKinds, planSheet, sendable, type PlanChunk } from './links.ts';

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
	/** The import id of one kind of the sheet (made on first ask: ask only of a kind the sheet landed). */
	importIdOf(kind: WorkbookKindKey): string;
	readonly key: WorkbookSheetKey;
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
	/** The kinds of the sheet that held a row to fix in the Import inbox (a row no kind takes is not held there). */
	readonly held: readonly WorkbookKindKey[];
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

/** The rows of the sheet no kind takes, or one the person may not import: to fix here, with the reason Go would give (never sent). */
function unroutedOutcomes(sheet: BookSheet): (LandedRow | undefined)[] {
	const outcomes: (LandedRow | undefined)[] = sheet.rows.map(() => undefined);
	const { unrouted } = routeSheetRows(
		WORKBOOK_SHEETS[sheet.key],
		sheet.rows.map((row) => row.row),
		(kind) => !sheet.forbidden.includes(kind)
	);
	for (const { at, reason } of unrouted)
		outcomes[at] = {
			index: at,
			source_key: sheet.rows[at]?.row[SOURCE_KEY] ?? '',
			state: 'to_fix',
			reasons: [{ code: reason.code, field: reason.field }]
		};
	return outcomes;
}

/** One sheet's run state: a reactive record the run updates in place. */
function createSheetRun(sheet: BookSheet, fileName: string) {
	let state = $state<SheetRunState>(sendable(sheet) ? 'waiting' : 'skipped');
	let chunks = $state(0);
	let failure = $state.raw<unknown>();
	let stoppedBy = $state<string>();
	const unrouted = unroutedOutcomes(sheet);
	// each row's answers, one per kind that took it (a commit's replace the dry run's)
	let answers = $state.raw<readonly (readonly LandedRow[])[]>(sheet.rows.map(() => []));
	let held = $state.raw<readonly WorkbookKindKey[]>([]);
	let sentInAll = $state(0);
	const importIds: Partial<Record<WorkbookKindKey, string>> = {};
	let plan: PlanChunk[] | undefined;
	// per kind (the CLI's kindRun): what each row would take, by row (its first dry-run answer), and each value the
	// phase's answers so far took, with the row that took it first (a commit's replace the dry run's)
	// (bookkeeping of the run, never drawn: plain records)
	const takes: Partial<Record<WorkbookKindKey, (RowTakes | undefined)[]>> = {};
	let taken: Partial<Record<WorkbookKindKey, Record<string, string>>> = {};
	const takenBy = (kind: WorkbookKindKey) => (taken[kind] ??= {});

	const outcomes = $derived(
		sheet.rows.map((_, i) => {
			const own = unrouted[i];
			return [...(own ? [own] : []), ...(answers[i] ?? [])].reduce<LandedRow | undefined>(
				(merged, next) => (merged ? mergeLanded(merged, next) : next),
				undefined
			);
		})
	);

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

	const forget = () => {
		answers = sheet.rows.map(() => []);
		held = [];
	};

	/**
	 * A row is landed only when every import that holds it has answered: after a commit failed, a row some kind of it
	 * never answered (its customer landed, its account did not) is to fix here, not counted as imported.
	 */
	function markUnfinished() {
		const expected = sheet.rows.map(() => 0);
		const { legs } = routeSheetRows(
			WORKBOOK_SHEETS[sheet.key],
			sheet.rows.map((row) => row.row),
			(kind) => !sheet.forbidden.includes(kind)
		);
		for (const leg of legs) for (const { at } of leg.rows) expected[at] = (expected[at] ?? 0) + 1;
		answers = answers.map((own, at) =>
			own.length > 0 && own.length < (expected[at] ?? 0)
				? [
						...own,
						{
							index: at,
							source_key: sheet.rows[at]?.row[SOURCE_KEY] ?? '',
							state: 'to_fix',
							reasons: [{ code: 'not_imported', field: '' }]
						}
					]
				: own
		);
	}

	const importIdOf = (kind: WorkbookKindKey): string => (importIds[kind] ??= crypto.randomUUID());

	return {
		/** One import per kind of the sheet. */
		importIdOf,
		fileName,
		/** The sheet's requests, cut once: the commits send the dry runs' chunks. */
		plan(): PlanChunk[] {
			plan ??= planSheet(sheet, fileName);
			return plan;
		},
		/** Request `n` cut after its first `rows` rows (answers the head): the rest is the next request, the kind's last if it was. */
		cut(n: number, rows: number): PlanChunk {
			const cut = (plan ??= planSheet(sheet, fileName));
			const part = cut[n];
			if (!part) throw new RangeError(`no request ${n}`);
			const head = {
				...part,
				at: part.at.slice(0, rows),
				rows: part.rows.slice(0, rows),
				last: false
			};
			const tail = { ...part, at: part.at.slice(rows), rows: part.rows.slice(rows) };
			cut.splice(n, 1, head, tail);
			return head;
		},
		/** What `part`'s rows would take, as the first dry-run answer says. */
		wouldTake(part: PlanChunk, rows: readonly LandedRow[]) {
			const own = (takes[part.kind] ??= sheet.rows.map(() => undefined));
			for (const row of rows) {
				const at = part.at[row.index];
				if (at !== undefined)
					own[at] = row.takes?.length ? { key: row.source_key, values: row.takes } : undefined;
			}
		},
		/** What `part`'s rows would take that the phase's earlier answers took: the request's `assume_taken`. */
		takenOf(part: PlanChunk) {
			return claimedBy(
				part.at.map((at) => takes[part.kind]?.[at]),
				new Map(Object.entries(takenBy(part.kind)))
			);
		},
		/** The value `part`'s rows take, as their answer says, for the later requests: the first row keeps it. */
		keepTaken(part: PlanChunk, rows: readonly LandedRow[]) {
			const own = takenBy(part.kind);
			for (const row of rows) for (const value of row.takes ?? []) own[value] ??= row.source_key;
		},
		/** The value each kind's answers took so far: none (a commit starts over). */
		forgetTaken: () => {
			taken = {};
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
			if (!landed) forget();
			else markUnfinished();
		},
		/** Not sent on: nothing of it landed (a dry run's answers are not what landed). */
		stop(by: string) {
			state = 'stopped';
			stoppedBy = by;
			forget();
		},
		/**
		 * A request not sent because a sheet its kind links to was not imported: its rows are to fix here, waiting for the
		 * record they name (never held in the Import inbox: nothing was sent).
		 */
		waiting(chunk: PlanChunk) {
			const member = (LINKS[chunk.kind] ?? []).find((link) =>
				chunk.rows.some((r) => r[link.member])
			);
			const next = [...answers];
			chunk.at.forEach((at, i) => {
				next[at] = [
					...(next[at] ?? []),
					{
						index: i,
						source_key: chunk.rows[i]?.[SOURCE_KEY] ?? '',
						state: 'to_fix',
						reasons: [{ code: 'waiting_for', field: member?.member ?? '' }]
					}
				];
			});
			answers = next;
			chunks++;
			sentInAll++;
		},
		answered(chunk: PlanChunk, rows: readonly LandedRow[]) {
			const next = [...answers];
			for (const row of rows) {
				const at = chunk.at[row.index];
				if (at !== undefined) next[at] = [...(next[at] ?? []), row];
			}
			answers = next;
			if (rows.some((row) => row.state === 'to_fix') && !held.includes(chunk.kind))
				held = [...held, chunk.kind];
			chunks++;
			sentInAll++;
		},
		clearOutcomes: forget,
		view: {
			importIdOf,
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
			},
			get held() {
				return held;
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
	const qc = useQueryClient();
	return {
		/** After a commit that held rows: the inbox lists and Complete your data are read again while Go fills the inbox. */
		pollHeld: () => void pollHeldRows(qc),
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

	/**
	 * What a failed or stopped sheet stops of `sheet`, kind by kind: the kinds whose rows name a key of it, each with the
	 * sheet that stops it. Every kind stopped is the sheet stopped (`all`).
	 */
	const stoppers = (sheet: BookSheet) => {
		const kinds = linkedKinds(sheet);
		const found: Partial<Record<WorkbookKindKey, string>> = {};
		for (const [kind, parents] of kinds) {
			const by = runs.find(
				(r) => parents.has(r.view.key) && (r.view.state === 'failed' || r.view.state === 'stopped')
			);
			if (by) found[kind] = by.view.name;
		}
		const names = Object.values(found);
		return { found, all: kinds.size > 0 && names.length === kinds.size, by: names[0] };
	};
	// the kinds of each sheet stopped for this phase, by what stops them
	let stopped: Partial<Record<WorkbookKindKey, string>> = {};

	/** The request of `part`: what it carries back (`taken`) and, on a dry run, the keys it assumes. */
	function requestOf(
		run: ReturnType<typeof createSheetRun>,
		part: PlanChunk,
		dryRun: boolean,
		taken = dryRun ? undefined : run.takenOf(part)
	): Pending {
		const assume = dryRun ? assumeKeys(part.kind, part.rows, passed) : undefined;
		return {
			key: part.kind,
			commandId: crypto.randomUUID(),
			body: {
				dry_run: dryRun,
				import_id: run.importIdOf(part.kind),
				file_name: fileName,
				last_chunk: part.last,
				...(assume ? { assume_keys: assume } : {}),
				...(taken ? { assume_taken: taken } : {}),
				rows: [...part.rows]
			}
		};
	}

	/** Posts `request` (the pending one): Go's rows, or what the failure leaves (`offline`, or the sheet failed). */
	async function post(
		run: ReturnType<typeof createSheetRun>,
		request: Pending
	): Promise<LandedRow[] | 'offline' | 'failed'> {
		const dryRun = request.body.dry_run;
		try {
			return dryRun
				? await send.check(request.key, request.body, request.commandId)
				: await send.commit.mutateAsync(request);
		} catch (error) {
			if (!answeredBy(error)) {
				failure = error;
				state = 'offline';
				return 'offline';
			}
			pending = undefined;
			run.fail(error, !dryRun);
			return 'failed';
		}
	}

	const utf8 = new TextEncoder();

	/** Sends `planned`, request `n` of `run`'s sheet, in the phase (cut, if it must be); false when the run went offline. */
	async function sendChunk(
		run: ReturnType<typeof createSheetRun>,
		planned: PlanChunk,
		n: number
	): Promise<boolean> {
		const dryRun = phase === 'check';
		let part = planned;
		const request = (pending ??= requestOf(run, part, dryRun));
		let answer = await post(run, request);
		if (answer === 'offline') return false;
		if (answer === 'failed') return true;
		// a dry run's first answer: what its rows would take; again when one takes what an earlier chunk took (lane DR)
		if (dryRun && !request.body.assume_taken) {
			run.wouldTake(part, answer);
			const first = answer;
			const own = run.takenOf(part);
			const again = sendAgain(
				part.rows.map((_, i) => {
					const row = first.find((r) => r.index === i);
					return row?.takes?.length ? { key: row.source_key, values: row.takes } : undefined;
				}),
				(value) => own?.[value],
				(rows, every) =>
					utf8.encode(
						JSON.stringify({ ...request.body, rows: part.rows.slice(0, rows), assume_taken: every })
					).length,
				// a value goes back with the key of the earlier row that took it: costed with the longest (review M-2)
				longestKey(Object.values(own ?? {}))
			);
			if (again) {
				if (again.rows < part.rows.length) part = run.cut(n, again.rows);
				const second = (pending = requestOf(run, part, true, again.taken));
				answer = await post(run, second);
				if (answer === 'offline') return false;
				if (answer === 'failed') return true;
			}
		}
		pending = undefined;
		run.answered(part, answer);
		run.keepTaken(part, answer);
		if (dryRun)
			for (const row of answer)
				if (row.state === 'created' || row.state === 'incomplete')
					addKey(passed, part.kind, part.rows[row.index]?.[SOURCE_KEY]);
		return true;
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
					const stops = stoppers(sheet.view.sheet);
					if (stops.all) {
						sheet.stop(stops.by ?? '');
						continue;
					}
					stopped = stops.found;
					sheet.setState(phase === 'check' ? 'checking' : 'importing');
					// the commit's answers are what landed: a row it does not reach has none; what it takes too
					if (phase === 'import') {
						sheet.clearOutcomes();
						sheet.forgetTaken();
					}
				}
				const plan = sheet.plan();
				for (let part = plan[chunk]; part; part = plan[++chunk]) {
					// a kind that names a record of a sheet that was not imported waits for it; the sheet's other kinds go on
					if (stopped[part.kind]) {
						sheet.waiting(part);
						continue;
					}
					if (!(await sendChunk(sheet, part, chunk))) return;
					if (sheet.view.state === 'failed') break;
				}
				if (sheet.view.state !== 'failed') sheet.setState(phase === 'check' ? 'checked' : 'done');
			}
			if (phase === 'import') break;
		}
		state = 'done';
		if (runs.some((r) => r.view.held.length > 0)) send.pollHeld();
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

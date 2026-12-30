import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/svelte-query';
// Done's links are checked by where they go: Kit's resolve, filled
vi.mock('$app/paths', async () => ({
	resolve: (await import('../../helpers/kit-resolve.ts')).fillRoute
}));

const h = vi.hoisted(() => ({ qc: undefined as unknown as QueryClient }));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc
	)
);
vi.mock('#lib/components/ui/index.ts', () => ({
	toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
}));
vi.mock('#lib/features/imports/read-file.ts', () => ({ readSpreadsheet: vi.fn() }));
import { ConflictError } from '#lib/api/api-errors.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { readSpreadsheet } from '#lib/features/imports/read-file.ts';
import { createChecker } from '#lib/features/imports/checker.svelte.ts';
import { createImportDraft } from '#lib/features/imports/draft.svelte.ts';
import { createRunner } from '#lib/features/imports/runner.svelte.ts';
import { doneSummary } from '#lib/features/imports/view-models.ts';
import { heldLinks } from '#lib/features/imports/workbook/workbook-pages.ts';
import type { PlannedRequest } from '#lib/features/imports/types.ts';
import { takenValue } from '#lib/features/imports/import-taken-values.ts';
import { judgeKeyed, keyedTable, perRowKind, type KeyedRow } from './fake-kind.ts';

beforeEach(() => {
	vi.mocked(readSpreadsheet).mockReset();
	h.qc = new QueryClient();
});

/** A per-row import of `rows`, on Review with every row checked, and its checker and runner. */
async function checked(rows: ReadonlyArray<readonly [string, string]>) {
	const { kind, send } = perRowKind();
	vi.mocked(readSpreadsheet).mockResolvedValueOnce(keyedTable(rows));
	const draft = createImportDraft(kind);
	await draft.load(new File(['x'], 'people.xlsx'));
	const checker = createChecker(draft);
	await checker.checkAll();
	return { draft, checker, runner: createRunner(draft, checker), send };
}

const FILE: ReadonlyArray<readonly [string, string]> = [
	['k1', 'Asha'],
	['k2', 'gap Ravi'],
	['k3', 'old Meera'],
	['k4', 'bad Arjun'],
	['k5', 'Neha']
];

describe('a per-row kind', () => {
	it('reads the file as its kind says (the workbook kinds read values)', async () => {
		const { kind } = perRowKind({ cells: 'values' });
		vi.mocked(readSpreadsheet).mockResolvedValueOnce(keyedTable([['k1', 'Asha']]));
		const draft = createImportDraft(kind);
		const file = new File(['x'], 'people.xlsx');
		await draft.load(file);
		expect(readSpreadsheet).toHaveBeenCalledWith(file, expect.any(AbortSignal), 'values');
	});

	it('Review counts every row Go takes as ready; Approve sends them and the rows to fix', async () => {
		const { draft } = await checked(FILE);
		expect(draft.counts).toMatchObject({ all: 5, ready: 4, fix: 1, toSend: 5 });
		expect(draft.rows[1]!.verdict).toEqual({
			state: 'ready',
			warnings: [],
			lands: 'incomplete',
			missing: ['phone']
		});
		draft.exclude(4, true);
		expect(draft.counts).toMatchObject({ ready: 3, fix: 1, excluded: 1, toSend: 4 });
		expect(draft.canNext).toBe(true);
	});

	it('a dry run assumes the keys earlier chunks land: a repeat is to fix before anything is written', async () => {
		const rows = Array.from({ length: 600 }, (_, i) => [`k${i}`, `P${i}`] as const);
		const { draft, send } = await checked([...rows, ['k3', 'P3 again'], ['k599', 'later']]);
		const bodies = send.mock.calls.map(([body]) => body);
		expect(bodies.map((b) => b.rows.length)).toEqual([500, 102]);
		expect(bodies[0]).not.toHaveProperty('assume_keys');
		// k599 is in the same chunk as its repeat: Go sees both, nothing to assume
		expect(bodies[1]!.assume_keys).toEqual({ suppliers: ['k3'] });
		expect(draft.rows[600]!.verdict).toEqual({
			state: 'fix',
			errors: { '': ['duplicate_in_workbook'] }
		});
		expect(draft.rows[601]!.verdict.state).toBe('fix');
	});

	// lane DR (BFF 5y, the CLI's `run/taken.go`): a dry run lands nothing, so a later chunk is told what earlier ones took
	describe('the unique values rows take, across chunks', () => {
		const filler = (from: number, to: number) =>
			Array.from({ length: to - from }, (_, i) => [`k${from + i}`, `P${from + i}`] as const);

		it('a dry-run chunk whose row takes a value an earlier chunk took goes again carrying it; its second answer stands', async () => {
			const { draft, send } = await checked([
				...filler(0, 10),
				['k10', 'Asha #gst1'],
				...filler(11, 550),
				['k550', 'Ravi #gst1'],
				...filler(551, 600)
			]);
			const bodies = send.mock.calls.map(([body]) => body);
			expect(bodies.map((b) => [b.rows.length, b.taken])).toEqual([
				[500, undefined],
				[100, undefined],
				[100, { [takenValue('suppliers', 'gst1')]: 'k10' }]
			]);
			// a new command id: Go keys a chunk on it, and the same one would replay the first answer
			expect(new Set(send.mock.calls.map(([, id]) => id)).size).toBe(3);
			expect(draft.rows[550]!.verdict).toEqual({
				state: 'fix',
				errors: { gstin: ['clashes_with'] },
				takes: { key: 'k550', values: [takenValue('suppliers', 'gst1')] }
			});
			expect(draft.rows[10]!.verdict).toMatchObject({
				state: 'ready',
				takes: { key: 'k10', values: [takenValue('suppliers', 'gst1')] }
			});
		});

		// review M-6: an edit that makes a row take what a later ready row takes leaves that row stale unless it is
		// checked again, and the commit would then hold it while Review said ready
		it('a recheck that makes a row take what a later ready row takes rechecks that row too', async () => {
			const { draft, checker, send } = await checked([
				['k1', 'Asha #gst1'],
				['k2', 'Ravi'],
				['k3', 'Meera #gst2'],
				['k4', 'Neha #gst3']
			]);
			expect(draft.counts).toMatchObject({ ready: 4, fix: 0 });
			send.mockClear();

			draft.edit(1, 'name', 'Ravi #gst2');
			checker.recheck(1);

			await vi.waitFor(() => expect(draft.rows[2]!.verdict.state).toBe('fix'));
			expect(draft.rows[2]!.verdict).toMatchObject({ errors: { gstin: ['clashes_with'] } });
			expect(draft.rows[1]!.verdict).toMatchObject({
				state: 'ready',
				takes: { key: 'k2', values: [takenValue('suppliers', 'gst2')] }
			});
			// a later row that takes nothing the edited row takes is not sent again
			const sent = send.mock.calls.flatMap(([body]) => body.rows.map((r) => r.source_key));
			expect(sent).not.toContain('k4');
			expect(draft.rows[3]!.verdict.state).toBe('ready');
		});

		// review O-1: an edit that frees a value leaves the later rows that clashed with it stale unless they are checked
		// again; an edit that frees nothing sends no clashing row
		it('an edit that frees a value rechecks the later rows that clashed with it', async () => {
			const { draft, checker, send } = await checked([
				['k1', 'Asha #gst1'],
				['k2', 'Ravi'],
				['k3', 'Meera #gst1'],
				['k4', 'Neha #gst5'],
				['k5', 'Arjun #gst5']
			]);
			expect(draft.rows[2]!.verdict).toMatchObject({
				state: 'fix',
				errors: { gstin: ['clashes_with'] }
			});
			const sentKeys = () =>
				send.mock.calls.flatMap(([body]) => body.rows.map((r) => r.source_key));

			// freeing nothing: no clashing row goes again
			send.mockClear();
			draft.edit(1, 'name', 'Ravi K');
			checker.recheck(1);
			await vi.waitFor(() => expect(draft.rows[1]!.verdict.state).toBe('ready'));
			expect(sentKeys()).toEqual(['k2']);

			// row 1 gives up gst1: row 3, which clashed with it, is checked again and is ready
			send.mockClear();
			draft.edit(0, 'name', 'Asha #gst9');
			checker.recheck(0);
			await vi.waitFor(() => expect(draft.rows[2]!.verdict.state).toBe('ready'));
			expect(sentKeys()).toContain('k3');
			expect(draft.rows[0]!.verdict).toMatchObject({
				state: 'ready',
				takes: { values: [takenValue('suppliers', 'gst9')] }
			});
		});

		// review R2-1: leaving a row out frees what it took, and putting it back claims it again, as an edit does
		it('leaving a claimer out rechecks the later rows that clashed with it; putting it back rechecks its repeats', async () => {
			const { draft, checker } = await checked([
				['k1', 'Asha #gst1'],
				['k2', 'Ravi'],
				['k3', 'Meera #gst1']
			]);
			expect(draft.rows[2]!.verdict).toMatchObject({
				state: 'fix',
				errors: { gstin: ['clashes_with'] }
			});

			checker.exclude(0, true);
			await vi.waitFor(() => expect(draft.rows[2]!.verdict.state).toBe('ready'));
			expect(draft.rows[2]!.verdict).toMatchObject({
				takes: { values: [takenValue('suppliers', 'gst1')] }
			});

			checker.exclude(0, false);
			await vi.waitFor(() => expect(draft.rows[2]!.verdict.state).toBe('fix'));
			expect(draft.rows[2]!.verdict).toMatchObject({ errors: { gstin: ['clashes_with'] } });
			expect(draft.rows[0]!.verdict.state).toBe('ready');
		});

		it('a chunk is cut so every value its rows could send back fits (at most 500); the rest start the next chunk', async () => {
			const rows = Array.from({ length: 500 }, (_, i) => [`k${i}`, `P #a${i} #b${i}`] as const);
			const { draft, runner, send } = await checked(rows);
			expect(send.mock.calls.map(([body]) => body.rows.length)).toEqual([500, 250, 250]);
			expect(draft.counts).toMatchObject({ ready: 500, fix: 0 });
			send.mockClear();
			await runner.approve();
			// the commit is cut the same way: what its rows took on the dry run fits beside them
			expect(send.mock.calls.map(([body]) => [body.rows.length, body.last_chunk])).toEqual([
				[250, false],
				[250, true]
			]);
		});

		it('a commit carries the values its rows would take that an earlier commit of the import took', async () => {
			const { draft, runner, send } = await checked([
				['k0', 'Asha #gst1'],
				...filler(1, 599),
				['k599', 'Ravi #gst1']
			]);
			// the dry run found k599 to fix, keeping what it would take: its commit carries it back, naming the row
			expect(draft.rows[599]!.verdict.state).toBe('fix');
			send.mockClear();
			await runner.approve();
			const commits = send.mock.calls.map(([body]) => body);
			expect(commits.map((b) => b.taken)).toEqual([
				undefined,
				{ [takenValue('suppliers', 'gst1')]: 'k0' }
			]);
			expect(draft.rows[599]!.verdict.state).toBe('held');
		});
	});

	it('the commit lands every row sent: records, a key already there, and rows held in the inbox', async () => {
		const { draft, runner, send } = await checked(FILE);
		await runner.approve();
		const commit = send.mock.calls.map(([body]) => body).find((body) => !body.dry_run)!;
		expect(commit.rows.map((row) => row.source_key)).toEqual(['k1', 'k2', 'k3', 'k4', 'k5']);
		expect(commit).not.toHaveProperty('assume_keys');
		expect(runner.state).toBe('done');
		expect(draft.rows.map((row) => row.verdict.state)).toEqual([
			'created',
			'created',
			'created',
			'held',
			'created'
		]);
		expect(doneSummary(draft)).toEqual({
			created: 2,
			incomplete: 1,
			alreadyThere: 1,
			toFix: 1,
			skipped: 0,
			failed: 0
		});
	});

	describe('a kind that lands a row as several imports (a workbook sheet)', () => {
		/** Five rows: suppliers in two requests (the last ends its import), the same rows then as products, one request. */
		const plan = (rows: readonly { index: number }[]): PlannedRequest<KeyedRow>[] => {
			const all = rows as never as PlannedRequest<KeyedRow>['rows'];
			return [
				{ rows: all.slice(0, 3), leg: 'suppliers', last: false },
				{ rows: all.slice(3), leg: 'suppliers', last: true },
				{ rows: all, leg: 'products', last: true }
			];
		};

		async function landing() {
			const { kind, send } = perRowKind({ plan });
			vi.mocked(readSpreadsheet).mockResolvedValueOnce(
				keyedTable([
					['k1', 'Asha'],
					['k2', 'Ravi'],
					['k3', 'gap Meera'],
					['k4', 'Arjun'],
					['k5', 'Neha']
				])
			);
			const draft = createImportDraft(kind);
			await draft.load(new File(['x'], 'people.xlsx'));
			const checker = createChecker(draft);
			await checker.checkAll();
			send.mockClear();
			// the products import holds k2 in its inbox; the suppliers land every row
			send.mockImplementation((body) => {
				const answer = judgeKeyed(body);
				if (body.leg === 'products')
					answer.results = answer.results.map((r, i) =>
						body.rows[i]?.source_key === 'k2'
							? { index: r.index, state: 'to_fix', errors: { name: ['waiting_for'] } }
							: r
					);
				return Promise.resolve(answer);
			});
			return { draft, runner: createRunner(draft, checker), send };
		}

		it("each import's last request ends it, and no other: last_chunk comes from the one plan", async () => {
			const { runner, send } = await landing();
			await runner.approve();
			expect(
				send.mock.calls.map(([body]) => [body.leg, body.rows.length, body.last_chunk, body.dry_run])
			).toEqual([
				['suppliers', 3, false, false],
				['suppliers', 2, true, false],
				['products', 5, true, false]
			]);
			expect(runner.state).toBe('done');
			expect(runner.sent).toEqual({ chunks: 3, of: 3 });
		});

		it('a row two imports took has their verdicts joined: held in either is held, the gap of either shows', async () => {
			const { draft, runner } = await landing();
			await runner.approve();
			const states = draft.rows.map((row) => row.verdict.state);
			expect(states).toEqual(['created', 'held', 'created', 'created', 'created']);
			// k3 landed incomplete as a supplier and whole as a product: the worse one
			expect(draft.rows[2]!.verdict).toMatchObject({ state: 'created', lands: 'incomplete' });
		});

		it('the kinds that held a row are said, and their inboxes are the links Done offers', async () => {
			const { draft, runner } = await landing();
			expect(runner.held).toEqual([]);
			await runner.approve();
			expect(runner.held).toEqual(['products']);
			const summary = doneSummary(draft);
			expect(heldLinks(runner.held, summary.incomplete > 0)).toEqual([
				{ href: '/inventory/import-inbox', label: 'Open the Stock Import inbox' },
				{ href: '/home/complete-your-data', label: 'Complete your data' }
			]);
		});

		it('after a commit that held rows the inbox lists and Complete your data are read every second for ten', async () => {
			const { runner } = await landing();
			vi.useFakeTimers();
			try {
				const spy = vi.spyOn(h.qc, 'invalidateQueries');
				await runner.approve();
				spy.mockClear();
				await vi.advanceTimersByTimeAsync(10_000);
				const roots = spy.mock.calls.map(([filters]) => filters?.queryKey);
				expect(roots.filter((key) => key === queryRoots.imports)).toHaveLength(10);
				expect(roots.filter((key) => key === queryRoots.completeness)).toHaveLength(10);
				await vi.advanceTimersByTimeAsync(5_000);
				expect(spy.mock.calls.length).toBe(20);
			} finally {
				vi.useRealTimers();
			}
		});

		it('a commit that held nothing does not poll', async () => {
			const { runner, send } = await landing();
			send.mockImplementation((body) => Promise.resolve(judgeKeyed(body)));
			vi.useFakeTimers();
			try {
				const spy = vi.spyOn(h.qc, 'invalidateQueries');
				await runner.approve();
				spy.mockClear();
				await vi.advanceTimersByTimeAsync(10_000);
				expect(spy).not.toHaveBeenCalled();
			} finally {
				vi.useRealTimers();
			}
		});
	});

	describe('a row two imports hold is landed only when both have answered', () => {
		it("an answered error on the second import takes the first import's landing back: continue sends only the import that never answered", async () => {
			// the products import (second) fails after the suppliers import (first) landed every row; the plan, as the
			// workbook kind's, leaves out a kind a row has had answered
			const { kind, send } = perRowKind({
				plan: (rows) =>
					(['suppliers', 'products'] as const).flatMap((leg) => {
						const open = rows.filter((row) => !row.answered?.includes(leg));
						return open.length ? [{ rows: open, leg, last: true }] : [];
					})
			});
			vi.mocked(readSpreadsheet).mockResolvedValueOnce(
				keyedTable([
					['k1', 'Asha'],
					['k2', 'Ravi']
				])
			);
			const draft = createImportDraft(kind);
			await draft.load(new File(['x'], 'people.xlsx'));
			const checker = createChecker(draft);
			await checker.checkAll();
			// Go (internal/imports triage): a key the same import already took is `duplicate_in_workbook`, never `already_there`
			const taken = new Set<string>();
			const goes = (fail: boolean) => (body: Parameters<typeof judgeKeyed>[0]) => {
				if (fail && body.leg === 'products' && !body.dry_run)
					return Promise.reject(new ConflictError());
				const answer = judgeKeyed(body);
				if (body.dry_run) return Promise.resolve(answer);
				answer.results = answer.results.map((r, i) => {
					const id = `${body.leg}:${body.rows[i]!.source_key}`;
					const repeat = taken.has(id);
					if (!repeat && r.state !== 'to_fix') taken.add(id);
					return repeat
						? { index: r.index, state: 'to_fix', errors: { '': ['duplicate_in_workbook'] } }
						: r;
				});
				return Promise.resolve(answer);
			};
			send.mockImplementation(goes(true));
			const runner = createRunner(draft, checker);
			await runner.approve();
			expect(runner.state).toBe('stopped');
			// the rows are not Created: their products never landed
			expect(draft.rows.map((row) => row.verdict.state)).not.toContain('created');
			expect(doneSummary(draft, runner.refused).created).toBe(0);

			// continue: a re-check, then the commit sends only the products: the suppliers were answered
			send.mockClear();
			send.mockImplementation(goes(false));
			await runner.recheckAndContinue();
			await runner.approve();
			expect(runner.state).toBe('done');
			const commits = send.mock.calls.filter(([body]) => !body.dry_run).map(([body]) => body.leg);
			expect(commits).toEqual(['products']);
			expect(draft.rows.every((row) => row.verdict.state === 'created')).toBe(true);
		});
	});

	describe('Done after a continue merges the kinds answered before the stop with the ones sent after', () => {
		it("a customer landed incomplete and a row held, an account that 409'd then landed: incomplete, both gaps, every held inbox", async () => {
			const { kind, send } = perRowKind({
				plan: (rows) =>
					(['suppliers', 'products'] as const).flatMap((leg) => {
						const open = rows.filter((row) => !row.answered?.includes(leg));
						return open.length ? [{ rows: open, leg, last: true }] : [];
					})
			});
			vi.mocked(readSpreadsheet).mockResolvedValueOnce(
				keyedTable([
					['k1', 'gap Asha'],
					['k2', 'bad Ravi']
				])
			);
			const draft = createImportDraft(kind);
			await draft.load(new File(['x'], 'people.xlsx'));
			const checker = createChecker(draft);
			await checker.checkAll();
			// the suppliers import lands k1 incomplete (no phone) and holds k2; the products import then fails
			send.mockImplementation((body) =>
				body.leg === 'products' && !body.dry_run
					? Promise.reject(new ConflictError())
					: Promise.resolve(judgeKeyed(body))
			);
			const runner = createRunner(draft, checker);
			await runner.approve();
			expect(runner.state).toBe('stopped');

			// the products import answers on the continue: k1 lands whole there, k2 is held there too
			send.mockClear();
			send.mockImplementation((body) => {
				const answer = judgeKeyed(body);
				if (!body.dry_run)
					answer.results = answer.results.map((r) => ({
						...r,
						state: 'created',
						errors: undefined
					}));
				return Promise.resolve(answer);
			});
			await runner.recheckAndContinue();
			await runner.approve();
			expect(runner.state).toBe('done');
			expect(send.mock.calls.filter(([b]) => !b.dry_run).map(([b]) => b.leg)).toEqual(['products']);
			// k1: created in one kind, incomplete in the other: the worse (incomplete), with the gap the first reported
			expect(draft.rows[0]!.verdict).toMatchObject({ state: 'created', lands: 'incomplete' });
			expect(draft.rows[0]!.verdict).toMatchObject({ missing: ['phone'] });
			// k2 was held by the suppliers import before the stop: still held, and its inbox is a link of Done
			expect(draft.rows[1]!.verdict.state).toBe('held');
			expect(runner.held).toEqual(['suppliers']);
		});
	});

	it('a landed row is never sent, edited or left out again; Back stays closed', async () => {
		const { draft, checker, runner, send } = await checked(FILE);
		await runner.approve();
		draft.back(); // Done → Review
		expect(draft.step).toBe('review');
		draft.back();
		expect(draft.step).toBe('review');
		draft.edit(3, 'name', 'Arjun');
		draft.exclude(3, true);
		expect(draft.rows[3]!.verdict.state).toBe('held');
		expect(draft.rows[3]!.excluded).toBe(false);
		send.mockClear();
		await checker.checkAll();
		expect(send).not.toHaveBeenCalled();
		expect(draft.counts.toSend).toBe(0);
	});

	it('a run Go refuses (a key another import took meanwhile) stops; the lists are read again', async () => {
		const { draft, runner, send } = await checked(FILE);
		const spy = vi.spyOn(h.qc, 'invalidateQueries');
		send.mockImplementation((body) =>
			body.dry_run ? Promise.resolve(judgeKeyed(body)) : Promise.reject(new ConflictError())
		);
		await runner.approve();
		expect(runner.state).toBe('stopped');
		expect(draft.rows.every((row) => row.verdict.state !== 'created')).toBe(true);
		const keys = spy.mock.calls.map(([filters]) => filters?.queryKey);
		expect(keys).toContainEqual(queryRoots.purchase);
		expect(keys).toContainEqual(queryRoots.imports);
	});
});

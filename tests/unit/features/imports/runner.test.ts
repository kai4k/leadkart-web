import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/svelte-query';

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
import { ConflictError, NetworkError } from '#lib/api/errors.ts';
import { sharedKeys } from '#lib/api/query-keys.ts';
import { readSpreadsheet } from '#lib/features/imports/read-file.ts';
import { createChecker } from '#lib/features/imports/checker.svelte.ts';
import { createImportDraft } from '#lib/features/imports/draft.svelte.ts';
import { createRunner } from '#lib/features/imports/runner.svelte.ts';
import type { BulkImportBody, ChunkAnswer, ImportKind } from '#lib/features/imports/types.ts';
import { fakeKind, judge, people, tableOf, type FakeRow } from './fake-kind.ts';

beforeEach(() => {
	vi.mocked(readSpreadsheet).mockReset();
	h.qc = new QueryClient();
});

/** A checked draft over `names`, ready to approve, with its checker and runner. */
async function approving(kind: ImportKind<FakeRow>, names: readonly string[]) {
	vi.mocked(readSpreadsheet).mockResolvedValueOnce(tableOf(names));
	const draft = createImportDraft(kind);
	await draft.load(new File(['x'], 'team.xlsx'));
	const checker = createChecker(draft);
	await checker.checkAll();
	const runner = createRunner(draft, checker);
	return { draft, checker, runner };
}

const commits = (send: ReturnType<typeof fakeKind>['send']) =>
	send.mock.calls.filter(([body]) => !body.dry_run);
const namesOf = (body: BulkImportBody<FakeRow>) => body.rows.map((r) => r.name);
/** Go answering with `answer`'s verdicts. */
const answering =
	(answer: (body: BulkImportBody<FakeRow>) => ChunkAnswer) => (body: BulkImportBody<FakeRow>) =>
		Promise.resolve(answer(body));

describe('createRunner', () => {
	it('runner: commits chunks in order with last_chunk on the final one', async () => {
		const names = people(1100);
		const { kind, send } = fakeKind({ valueSets: [] });
		const { draft, runner } = await approving(kind, names);
		draft.exclude(7, true);

		await runner.approve();

		const sent = commits(send);
		expect(sent.map(([body]) => [body.rows.length, body.last_chunk])).toEqual([
			[500, false],
			[500, false],
			[99, true]
		]);
		expect(sent.flatMap(([body]) => namesOf(body))).toEqual(
			[...names].reverse().filter((name) => name !== 'p7')
		);
		expect(new Set(sent.map(([, id]) => id)).size).toBe(3);
		expect(runner.state).toBe('done');
		expect(runner.sent).toEqual({ chunks: 3, of: 3 });
		expect(draft.step).toBe('done');
		expect(draft.counts).toMatchObject({ created: 1099, excluded: 1 });
		expect(draft.rows[0]!.verdict.state).toBe('created');
		expect(draft.rows[0]!.createdId).toMatch(/^[0-9a-f-]{36}$/);
	});

	it('runner: stops on the first refused chunk; later chunks are not sent', async () => {
		const names = people(1100);
		const { kind, send } = fakeKind({ valueSets: [] });
		const { draft, runner } = await approving(kind, names);
		// someone else took p550's email between the check and Approve: the second chunk (p599…p100) is refused
		send.mockImplementation(
			answering((body) => {
				const answer = judge(body);
				if (body.dry_run || !namesOf(body).includes('p550')) return answer;
				const at = namesOf(body).indexOf('p550');
				answer.results[at] = { index: at, ok: false, errors: { name: ['taken'] } };
				return { refused: true, results: answer.results };
			})
		);

		await runner.approve();

		expect(commits(send)).toHaveLength(2);
		expect(runner.state).toBe('stopped');
		expect(runner.sent).toEqual({ chunks: 1, of: 3 });
		expect(draft.counts).toMatchObject({ created: 500, fix: 1, ready: 599 });
		expect(draft.rows[550]!.verdict).toEqual({ state: 'fix', errors: { name: ['taken'] } });
	});

	it('runner retries a chunk with the same command id', async () => {
		const { kind, send } = fakeKind({ valueSets: [] });
		const { runner, draft } = await approving(kind, people(3));
		send.mockRejectedValueOnce(new NetworkError(new TypeError('Failed to fetch')));

		await runner.approve();

		expect(runner.state).toBe('offline');
		expect(runner.failure).toBeInstanceOf(NetworkError);
		await runner.retry();

		const [first, second] = commits(send);
		expect(second![1]).toBe(first![1]);
		expect(second![0]).toEqual(first![0]);
		expect(runner.state).toBe('done');
		expect(draft.counts.created).toBe(3);
	});

	it('a conflict stops the import and is kept to say why', async () => {
		const { kind, send } = fakeKind({ valueSets: [] });
		const { runner } = await approving(kind, people(3));
		const conflict = new ConflictError();
		conflict.code = 'import_conflict';
		send.mockRejectedValueOnce(conflict);

		await runner.approve();

		expect(runner.state).toBe('stopped');
		expect(runner.failure).toBe(conflict);
		await runner.retry(); // only an offline run retries
		expect(commits(send)).toHaveLength(1);
	});

	it('runner: recheckAndContinue re-dry-runs every row that was not created', async () => {
		const names = people(600);
		const { kind, send } = fakeKind({ valueSets: [] });
		const { draft, runner } = await approving(kind, names);
		send.mockImplementation(
			answering((body) =>
				!body.dry_run && namesOf(body).includes('p0')
					? { refused: true, results: judge(body).results }
					: judge(body)
			)
		);
		await runner.approve();
		expect(runner.state).toBe('stopped');
		send.mockClear();

		await runner.recheckAndContinue();

		const dry = send.mock.calls.map(([body]) => body);
		expect(dry.every((body) => body.dry_run)).toBe(true);
		expect(dry.flatMap(namesOf)).toEqual(names.slice(0, 100).reverse());
		expect(draft.step).toBe('review');
		expect(runner.state).toBe('idle');
		expect(runner.sent).toEqual({ chunks: 0, of: 0 });
		expect(draft.counts).toMatchObject({ created: 500, ready: 100 });
	});

	it("runner: invalidates the kind's list only after the last committed chunk", async () => {
		const { kind, send } = fakeKind({ valueSets: [] });
		const { runner } = await approving(kind, people(600));
		const invalidate = vi.spyOn(h.qc, 'invalidateQueries');
		const seenAtCommit: number[] = [];
		send.mockImplementation(
			answering((body) => {
				if (!body.dry_run) seenAtCommit.push(invalidate.mock.calls.length);
				return judge(body);
			})
		);

		await runner.approve();

		expect(seenAtCommit).toEqual([0, 0]);
		const keys = invalidate.mock.calls.map(([filters]) => filters?.queryKey);
		expect(keys).toEqual(
			expect.arrayContaining([
				sharedKeys.memberLists(),
				sharedKeys.memberNames(),
				sharedKeys.memberSearches()
			])
		);
	});

	it('a stopped import re-reads the lists too: the chunks before it were imported', async () => {
		const { kind, send } = fakeKind({ valueSets: [] });
		const { runner } = await approving(kind, people(600));
		send.mockImplementation(
			answering((body) =>
				!body.dry_run && namesOf(body).includes('p0')
					? { refused: true, results: judge(body).results }
					: judge(body)
			)
		);
		const invalidate = vi.spyOn(h.qc, 'invalidateQueries');

		await runner.approve();

		expect(runner.state).toBe('stopped');
		expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey)).toContainEqual(
			sharedKeys.memberLists()
		);
	});
});

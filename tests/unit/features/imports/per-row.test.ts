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
import { ConflictError } from '#lib/api/errors.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { readSpreadsheet } from '#lib/features/imports/read-file.ts';
import { createChecker } from '#lib/features/imports/checker.svelte.ts';
import { createImportDraft } from '#lib/features/imports/draft.svelte.ts';
import { createRunner } from '#lib/features/imports/runner.svelte.ts';
import { doneSummary } from '#lib/features/imports/view-models.ts';
import { judgeKeyed, keyedTable, perRowKind } from './fake-kind.ts';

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

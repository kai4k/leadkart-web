import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('#lib/features/imports/read-file.ts', () => ({ readSpreadsheet: vi.fn() }));
import { AuthError, NetworkError, SESSION_EXPIRED_CODE } from '#lib/api/api-errors.ts';
import { readSpreadsheet } from '#lib/features/imports/read-file.ts';
import { createChecker } from '#lib/features/imports/checker.svelte.ts';
import { createImportDraft } from '#lib/features/imports/draft.svelte.ts';
import type { BulkImportBody, ChunkAnswer, ImportKind } from '#lib/features/imports/types.ts';
import { until } from '../../helpers/wait.ts';
import { deferred, fakeKind, judge, people, tableOf, type FakeRow } from './fake-kind.ts';

beforeEach(() => vi.mocked(readSpreadsheet).mockReset());

/** A draft on Review over `names` (no value sets). */
async function reviewing(kind: ImportKind<FakeRow>, names: readonly string[]) {
	vi.mocked(readSpreadsheet).mockResolvedValueOnce(tableOf(names));
	const draft = createImportDraft(kind);
	await draft.load(new File(['x'], 'team.xlsx'));
	expect(draft.step).toBe('review');
	return draft;
}

const namesOf = (body: BulkImportBody<FakeRow>) => body.rows.map((r) => r.name);

describe('createChecker', () => {
	it("a dry run's failure goes to the session guard first: a session that ended leaves for sign-in", async () => {
		const { kind, send } = fakeKind({ valueSets: [] });
		const ended = new AuthError(401);
		ended.code = SESSION_EXPIRED_CODE;
		send.mockRejectedValueOnce(ended);
		const draft = await reviewing(kind, ['Asha']);
		const sessionError = vi.fn(() => true);
		await createChecker(draft, sessionError)
			.checkAll()
			.catch(() => {});
		expect(sessionError).toHaveBeenCalledWith(ended);
	});

	it('checker: dry-runs in kind order, 500 per call, one call at a time, marks verdicts', async () => {
		const names = people(1200);
		names[3] = 'bad3';
		const { kind, send } = fakeKind({ valueSets: [] });
		let inFlight = 0;
		let most = 0;
		send.mockImplementation(async (body) => {
			most = Math.max(most, ++inFlight);
			await Promise.resolve();
			inFlight--;
			return judge(body);
		});
		const draft = await reviewing(kind, names);
		const checker = createChecker(draft);

		await checker.checkAll();

		expect(send).toHaveBeenCalledTimes(3);
		const bodies = send.mock.calls.map(([body]) => body);
		expect(bodies.map((b) => b.rows.length)).toEqual([500, 500, 200]);
		// the fake kind orders the file reversed
		expect(bodies.flatMap(namesOf)).toEqual([...names].reverse());
		expect(bodies.map((b) => [b.dry_run, b.last_chunk])).toEqual([
			[true, false],
			[true, false],
			[true, true]
		]);
		expect(bodies.every((b) => b.import_id === draft.importId && b.file_name === 'team.xlsx')).toBe(
			true
		);
		// a reused command id replays stale verdicts: every dry run has its own
		expect(new Set(send.mock.calls.map(([, id]) => id)).size).toBe(3);
		expect(most).toBe(1);
		expect(draft.rows[3]!.verdict).toEqual({ state: 'fix', errors: { name: ['invalid'] } });
		expect(draft.rows[4]!.verdict).toEqual({ state: 'ready', warnings: [] });
		expect(draft.counts).toMatchObject({ ready: 1199, fix: 1 });
		expect(checker.progress).toEqual({ done: 1200, total: 1200 });
	});

	it('never sends a row left out or flagged by the local checks', async () => {
		const { kind, send } = fakeKind({ valueSets: [] });
		const draft = await reviewing(kind, ['Asha', 'Ravi', 'asha', 'Meera']);
		draft.exclude(3, true);
		await createChecker(draft).checkAll();
		expect(send.mock.calls.flatMap(([body]) => namesOf(body))).toEqual(['Ravi', 'Asha']);
		expect(draft.rows.map((r) => r.verdict.state)).toEqual(['ready', 'ready', 'fix', 'unchecked']);
	});

	it('checker: recheck sends the recheck set and only updates those rows', async () => {
		const { kind, send } = fakeKind({ valueSets: [] });
		const draft = await reviewing(kind, ['Asha', 'Ravi', 'Meera']);
		const checker = createChecker(draft);
		await checker.checkAll();
		draft.setVerdicts(new Map([[1, { state: 'fix', errors: { name: ['stale'] } }]]));
		send.mockClear();

		draft.edit(2, 'name', 'bad Meera');
		checker.recheck(2);

		await until(() => expect(draft.rows[2]!.verdict.state).toBe('fix'));
		expect(send).toHaveBeenCalledTimes(1);
		const [body, commandId] = send.mock.calls[0]!;
		// the fake kind's recheck set is the row and row 0, in its own (reversed) order
		expect(namesOf(body)).toEqual(['bad Meera', 'Asha']);
		expect(body.dry_run).toBe(true);
		expect(commandId).toMatch(/^[0-9a-f-]{36}$/);
		expect(draft.rows.map((r) => r.verdict)).toEqual([
			{ state: 'ready', warnings: [] },
			{ state: 'fix', errors: { name: ['stale'] } },
			{ state: 'fix', errors: { name: ['invalid'] } }
		]);
	});

	it('a recheck waits for the running call; edits made meanwhile go in one call, the latest values win', async () => {
		const { kind, send } = fakeKind({ valueSets: [] });
		const draft = await reviewing(kind, ['Asha', 'Ravi', 'Meera']);
		const checker = createChecker(draft);
		const first = deferred<ChunkAnswer>();
		send.mockImplementationOnce(() => first.promise);

		draft.edit(1, 'name', 'Ravi K');
		checker.recheck(1);
		await until(() => expect(send).toHaveBeenCalledTimes(1));
		draft.edit(1, 'name', 'bad Ravi');
		checker.recheck(1);
		draft.edit(2, 'name', 'Meera S');
		checker.recheck(2);
		expect(send).toHaveBeenCalledTimes(1);

		// the first answer judged values that changed since: row 1 keeps waiting for the next call
		first.resolve(judge(send.mock.calls[0]![0]));
		await until(() => expect(send).toHaveBeenCalledTimes(2));
		expect(namesOf(send.mock.calls[1]![0]).sort()).toEqual(['Asha', 'Meera S', 'bad Ravi']);
		await until(() => expect(draft.rows[1]!.verdict.state).toBe('fix'));
		expect(draft.rows[2]!.verdict.state).toBe('ready');
	});

	it('a row whose local flag clears is sent with the next recheck', async () => {
		const { kind, send } = fakeKind({ valueSets: [] });
		const draft = await reviewing(kind, ['Asha', 'Ravi', 'asha']);
		const checker = createChecker(draft);
		await checker.checkAll();
		send.mockClear();

		draft.edit(0, 'name', 'Asha Rao'); // row 2 is no longer a repeat
		checker.recheck(0);

		await until(() => expect(send).toHaveBeenCalledTimes(1));
		expect(namesOf(send.mock.calls[0]![0]).sort()).toEqual(['Asha Rao', 'asha']);
		await until(() => expect(draft.rows[2]!.verdict.state).toBe('ready'));
	});

	it('leaving a row out rechecks the repeat it leaves alone; putting a checked row back sends nothing', async () => {
		const { kind, send } = fakeKind({ valueSets: [] });
		const draft = await reviewing(kind, ['Asha', 'Ravi', 'asha']);
		const checker = createChecker(draft);
		await checker.checkAll();
		send.mockClear();

		checker.exclude(0, true); // row 2 is no longer a repeat
		await until(() => expect(send).toHaveBeenCalledTimes(1));
		expect(namesOf(send.mock.calls[0]![0])).toEqual(['asha']);
		await until(() => expect(checker.busy).toBe(false));
		send.mockClear();

		checker.exclude(1, true);
		checker.exclude(1, false);
		expect(send).not.toHaveBeenCalled();
		expect(draft.rows[1]!.excluded).toBe(false);
	});

	it('a recheck that lands after a commit leaves the row created', async () => {
		const { kind, send } = fakeKind({ valueSets: [] });
		const draft = await reviewing(kind, ['Asha', 'Ravi']);
		const checker = createChecker(draft);
		const answer = deferred<ChunkAnswer>();
		send.mockImplementationOnce(() => answer.promise);
		checker.recheck(1);
		await until(() => expect(send).toHaveBeenCalledTimes(1));

		const id = crypto.randomUUID();
		draft.setVerdicts(new Map([[1, { state: 'created', id, warnings: [] }]])); // the commit's answer
		answer.resolve(judge(send.mock.calls[0]![0]));

		await until(() => expect(checker.busy).toBe(false));
		expect(draft.rows[1]!.verdict).toEqual({ state: 'created', id, warnings: [] });
	});

	it('a row flagged while its check runs keeps the flag, not Go’s verdict', async () => {
		const { kind, send } = fakeKind({ valueSets: [] });
		const draft = await reviewing(kind, ['Asha', 'Ravi', 'Meera']);
		const checker = createChecker(draft);
		const answer = deferred<ChunkAnswer>();
		send.mockImplementationOnce(() => answer.promise);
		const checking = checker.checkAll();
		await until(() => expect(send).toHaveBeenCalledTimes(1));
		expect(checker.busy).toBe(true);

		draft.edit(0, 'name', 'Meera'); // row 2 now repeats row 0; its own values are unchanged
		answer.resolve(judge(send.mock.calls[0]![0]));
		await checking;

		expect(checker.busy).toBe(false);
		expect(draft.rows[2]!.verdict).toEqual({
			state: 'fix',
			errors: { name: ['duplicate_in_import'] }
		});
	});

	it('a failed dry run is kept to say why; the next one that lands clears it', async () => {
		const { kind, send } = fakeKind({ valueSets: [] });
		const draft = await reviewing(kind, ['Asha']);
		const checker = createChecker(draft);
		const offline = new NetworkError(new TypeError('Failed to fetch'));
		send.mockRejectedValueOnce(offline);

		await expect(checker.checkAll()).rejects.toBe(offline);
		expect(checker.failure).toBe(offline);
		expect(draft.rows[0]!.verdict.state).toBe('unchecked');

		await checker.checkAll();
		expect(checker.failure).toBeUndefined();
		expect(draft.rows[0]!.verdict.state).toBe('ready');
	});
});

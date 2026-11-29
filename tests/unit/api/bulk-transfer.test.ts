/**
 * One bulk-transfer pattern for leads and tasks (ADR 0076 G4e: `common/bulktransfer` on the Go side): named ids go in
 * batches of 500, "everything of member A" repeats until nothing remains, and the answer reads the same for both.
 */
import { describe, expect, it, vi } from 'vitest';
import {
	idChunks,
	MAX_BULK_IDS,
	movedBeforeError,
	transferAll,
	transferNamed,
	type BulkTransferResult
} from '#lib/api/bulk-transfer.ts';
import { partialTransferSummary, transferSummary } from '#lib/utils/transfer-summary.ts';

type Skip = { id: string; code: string };
const result = (
	assigned: number,
	remaining = 0,
	skipped: Skip[] = []
): BulkTransferResult<Skip> => ({
	batch_id: `b${assigned}`,
	assigned,
	skipped,
	remaining
});

describe('idChunks', () => {
	it('splits at the 500 Go takes in one call', () => {
		const ids = Array.from({ length: 1100 }, (_, i) => `id${i}`);
		expect(MAX_BULK_IDS).toBe(500);
		expect(idChunks(ids).map((c) => c.length)).toEqual([500, 500, 100]);
		expect(idChunks([])).toEqual([]);
	});
});

describe('transferNamed', () => {
	it('sends each chunk and adds the answers up', async () => {
		const send = vi
			.fn<(ids: string[]) => Promise<BulkTransferResult<Skip>>>()
			.mockResolvedValueOnce(result(500))
			.mockResolvedValueOnce(result(98, 0, [{ id: 'x', code: 'lead_moved' }]));
		const ids = Array.from({ length: 600 }, (_, i) => `id${i}`);
		const out = await transferNamed(send, ids);
		expect(send.mock.calls.map(([c]) => c.length)).toEqual([500, 100]);
		expect(out).toMatchObject({ assigned: 598, remaining: 0 });
		expect(out.skipped).toHaveLength(1);
	});
});

describe('transferAll', () => {
	it('repeats while Go says some remain', async () => {
		const send = vi
			.fn<() => Promise<BulkTransferResult<Skip>>>()
			.mockResolvedValueOnce(result(500, 120))
			.mockResolvedValueOnce(result(120, 0));
		const out = await transferAll(send);
		expect(send).toHaveBeenCalledTimes(2);
		expect(out).toMatchObject({ assigned: 620, remaining: 0 });
	});

	it('stops on a batch that moves nothing, so a stuck queue cannot loop', async () => {
		const send = vi.fn().mockResolvedValue(result(0, 7));
		const out = await transferAll(send);
		expect(send).toHaveBeenCalledTimes(1);
		expect(out.remaining).toBe(7);
	});

	it('throws what a batch throws; the batches that ran stay done', async () => {
		const send = vi
			.fn<() => Promise<BulkTransferResult<Skip>>>()
			.mockResolvedValueOnce(result(500, 10))
			.mockRejectedValueOnce(new Error('422'));
		await expect(transferAll(send)).rejects.toThrow('422');
	});

	it('reports how many the earlier batches moved when a later one fails', async () => {
		const failure = new Error('422');
		const send = vi
			.fn<() => Promise<BulkTransferResult<Skip>>>()
			.mockResolvedValueOnce(result(500, 10))
			.mockRejectedValueOnce(failure);
		const caught = await transferAll(send).catch((e: unknown) => e);
		expect(caught).toBe(failure);
		expect(movedBeforeError(caught)).toBe(500);
		expect(movedBeforeError(new Error('other'))).toBe(0);
	});

	it('names the same partial count for named records (batch 1 ok, batch 2 refused)', async () => {
		const failure = new Error('422');
		const send = vi
			.fn<(ids: string[]) => Promise<BulkTransferResult<Skip>>>()
			.mockResolvedValueOnce(result(500))
			.mockRejectedValueOnce(failure);
		const ids = Array.from({ length: 600 }, (_, i) => `id${i}`);
		const caught = await transferNamed(send, ids).catch((e: unknown) => e);
		expect(movedBeforeError(caught)).toBe(500);
	});

	it('a first-batch failure moved nothing', async () => {
		const failure = new Error('422');
		const caught = await transferAll(() => Promise.reject(failure)).catch((e: unknown) => e);
		expect(movedBeforeError(caught)).toBe(0);
	});
});

describe('partialTransferSummary', () => {
	it('says how many moved before the run stopped, as a warning', () => {
		const s = partialTransferSummary(500, { one: 'lead', other: 'leads' }, 'Session expired');
		expect(s.variant).toBe('warning');
		expect(s.message).toBe('500 leads reassigned before the transfer stopped (Session expired)');
	});
});

describe('transferSummary', () => {
	const noun = { one: 'lead', other: 'leads' };
	const nameOf = (id: string) => (id === 'a' ? 'Asha Pharma' : id);

	it('counts, names the skipped with why, and says what still waits', () => {
		const s = transferSummary(
			result(1, 3, [{ id: 'a', code: 'lead_moved' }]),
			noun,
			(k) => k.id,
			nameOf
		);
		expect(s.message).toBe('1 lead reassigned, 1 skipped, 3 still waiting');
		expect(s.variant).toBe('warning');
		expect(s.skipped).toEqual([
			{ name: 'Asha Pharma', why: 'Moved to someone else since you picked it.' }
		]);
	});

	it('reads the same for tasks, with the task skip codes', () => {
		const s = transferSummary(
			result(2, 0, [
				{ id: 'a', code: 'work_item_not_found' },
				{ id: 'b', code: 'work_item_terminal' }
			]),
			{ one: 'task', other: 'tasks' },
			(k) => k.id,
			nameOf
		);
		expect(s.message).toBe('2 tasks reassigned, 2 skipped');
		expect(s.skipped.map((k) => k.why)).toEqual([
			'No longer in your scope.',
			'Already finished or cancelled.'
		]);
	});

	it('is plain success when nothing was skipped or is left', () => {
		expect(transferSummary(result(2), noun, (k) => k.id, nameOf)).toMatchObject({
			variant: 'success',
			message: '2 leads reassigned'
		});
	});

	it('an unknown skip code still says something', () => {
		const s = transferSummary(
			result(0, 0, [{ id: 'z', code: 'new_code' }]),
			noun,
			(k) => k.id,
			nameOf
		);
		expect(s.skipped[0]!.why).toBe('Could not be reassigned.');
	});
});

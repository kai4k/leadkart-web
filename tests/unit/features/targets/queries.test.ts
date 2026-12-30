/**
 * The targets cache wiring: a board and a history are keyed by what they read and wait for their key; a save writes
 * the board it answers and re-reads only what the answer does not cover (the quarter holding the month, the history
 * of the members saved, the Home); a quarter spread checks each month at the version its own board holds; a 409
 * re-reads the month boards so the next try has the new versions.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, type MutationObserver } from '@tanstack/svelte-query';
import { ConflictError } from '#lib/api/api-errors.ts';

const h = vi.hoisted(() => ({
	qc: undefined as unknown as QueryClient,
	query: undefined as undefined | (() => Record<string, unknown>)
}));
vi.mock('@tanstack/svelte-query', async (importOriginal) =>
	(await import('../../helpers/real-mutations.svelte.ts')).withRealMutations(
		await importOriginal(),
		() => h.qc,
		{
			createQuery: (fn: () => Record<string, unknown>) => {
				h.query = fn;
				return {};
			}
		}
	)
);
vi.mock('#lib/components/ui/index.ts', () => ({
	toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() }
}));
const gw = vi.hoisted(() => ({
	getBoard: vi.fn(),
	getHistory: vi.fn(),
	saveMonth: vi.fn(),
	saveMonths: vi.fn()
}));
vi.mock('#lib/features/targets/api.ts', () => gw);
vi.mock('#lib/features/targets/api', () => gw);

import { toast } from '#lib/components/ui/index.ts';
import {
	saveTargetsMutation,
	spreadQuarterMutation,
	targetHistoryQuery,
	targetsBoardQuery
} from '#lib/features/targets/queries.ts';
import { targetsBoardSchema } from '#lib/features/targets/schemas.ts';
import { fake } from '../../../support/fake/vitest.ts';

const M = '00000000-0000-4000-8000-0000000000a1';
const N = '00000000-0000-4000-8000-0000000000a2';
const board = (from: string, to: string, version = 0) =>
	fake(targetsBoardSchema, {
		from,
		to,
		nodes: [
			{
				...fake(targetsBoardSchema).nodes[0]!,
				membership_id: M,
				version
			}
		]
	});

let invalidated: unknown[][];
beforeEach(() => {
	vi.clearAllMocks();
	h.qc = new QueryClient();
	h.query = undefined;
	invalidated = [];
	vi.spyOn(h.qc, 'invalidateQueries').mockImplementation((f) => {
		invalidated.push([...(f?.queryKey ?? [])]);
		return Promise.resolve();
	});
});

describe('the board query', () => {
	it('is keyed by its range, follows the getter and reads with the signal', async () => {
		let range: { from: string; to: string } | null = { from: '2026-10', to: '2026-12' };
		targetsBoardQuery(() => range);
		const first = h.query!();
		expect(first.queryKey).toEqual(['targets', 'board', '2026-10', '2026-12']);
		expect(first.enabled).toBe(true);
		const signal = new AbortController().signal;
		gw.getBoard.mockResolvedValue('b');
		await (first.queryFn as (c: { signal: AbortSignal }) => Promise<unknown>)({ signal });
		expect(gw.getBoard).toHaveBeenCalledWith('2026-10', '2026-12', { signal });

		range = { from: '2026-11', to: '2026-11' };
		expect(h.query!().queryKey).toEqual(['targets', 'board', '2026-11', '2026-11']);
	});

	it('waits while there is no range (the grid view reads no tree)', async () => {
		targetsBoardQuery(() => null);
		const off = h.query!();
		expect(off.enabled).toBe(false);
		expect(off.queryKey).toEqual(['targets', 'board', '', '']);
		// a disabled query's key and read are inert placeholders
		await (off.queryFn as (c: { signal: AbortSignal }) => Promise<unknown>)({
			signal: new AbortController().signal
		});
		expect(gw.getBoard).toHaveBeenCalledWith('', '', expect.anything());
	});
});

describe('the history query', () => {
	it('is keyed by member and month, and waits without a key', async () => {
		let key: { membershipId: string; period: string } | null = {
			membershipId: M,
			period: '2026-11'
		};
		targetHistoryQuery(() => key);
		const on = h.query!();
		expect(on.queryKey).toEqual(['targets', 'history', M, '2026-11']);
		expect(on.enabled).toBe(true);
		const signal = new AbortController().signal;
		await (on.queryFn as (c: { signal: AbortSignal }) => Promise<unknown>)({ signal });
		expect(gw.getHistory).toHaveBeenCalledWith(M, '2026-11', signal);
		key = null;
		const off = h.query!();
		expect(off.enabled).toBe(false);
		expect(off.queryKey).toEqual(['targets', 'history', '', '']);
		await (off.queryFn as (c: { signal: AbortSignal }) => Promise<unknown>)({ signal });
		expect(gw.getHistory).toHaveBeenLastCalledWith('', '', signal);
	});
});

describe('the grid save', () => {
	const vars = {
		period: '2026-11',
		body: {
			plans: [
				{ membership_id: M, value_paise: 100, expected_version: 1 },
				{ membership_id: N, value_paise: null, expected_version: 0 }
			]
		}
	};
	const run = () =>
		(saveTargetsMutation('Saved') as unknown as MutationObserver<unknown, Error, never>).mutate(
			vars as never
		);

	it('writes the month board it answers; re-reads the quarter, each member history and the Home', async () => {
		const answer = board('2026-11', '2026-11', 3);
		gw.saveMonth.mockResolvedValue(answer);
		await run();
		expect(gw.saveMonth).toHaveBeenCalledWith('2026-11', vars.body);
		expect(h.qc.getQueryData(['targets', 'board', '2026-11', '2026-11'])).toEqual(answer);
		expect(invalidated).toContainEqual(['targets', 'board', '2026-10', '2026-12']);
		expect(invalidated).toContainEqual(['targets', 'history', M, '2026-11']);
		expect(invalidated).toContainEqual(['targets', 'history', N, '2026-11']);
		expect(invalidated).toContainEqual(['home']);
		// the answer IS the month's re-read
		expect(invalidated).not.toContainEqual(['targets', 'board', '2026-11', '2026-11']);
		expect(toast.success).toHaveBeenCalledWith('Saved', undefined);
	});

	it('204 (may write, not read): nothing is written; the saved month is re-read instead, and the quarter, histories and Home as ever', async () => {
		gw.saveMonth.mockResolvedValue(null);
		await run();
		expect(h.qc.getQueryData(['targets', 'board', '2026-11', '2026-11'])).toBeUndefined();
		// rule 11: a 204 re-reads the very keys the answer would have written
		expect(invalidated).toContainEqual(['targets', 'board', '2026-11', '2026-11']);
		expect(invalidated).toContainEqual(['targets', 'board', '2026-10', '2026-12']);
		expect(invalidated).toContainEqual(['targets', 'history', M, '2026-11']);
		expect(invalidated).toContainEqual(['home']);
	});

	it('a 409 re-reads the month so the next save carries the new versions', async () => {
		gw.saveMonth.mockRejectedValue(new ConflictError('stale'));
		await run().catch(() => undefined);
		expect(invalidated).toEqual([['targets', 'board', '2026-11', '2026-11']]);
		expect(toast.success).not.toHaveBeenCalled();
	});

	it('any other failure re-reads nothing', async () => {
		gw.saveMonth.mockRejectedValue(new Error('boom'));
		await run().catch(() => undefined);
		expect(invalidated).toEqual([]);
	});
});

describe('the quarter spread', () => {
	const months = ['2026-11', '2026-12'];
	const run = (vars = { membershipId: M, totalPaise: 1_000_001, months }) =>
		(spreadQuarterMutation('Spread') as unknown as MutationObserver<unknown, Error, never>).mutate(
			vars as never
		);

	it('splits evenly (the remainder in the last month) and sends each month at its own version', async () => {
		gw.getBoard.mockImplementation((month: string) =>
			Promise.resolve(board(month, month, month === '2026-11' ? 4 : 9))
		);
		gw.saveMonths.mockResolvedValue(board('2026-11', '2026-12'));
		await run();
		expect(gw.saveMonths).toHaveBeenCalledWith({
			plans: [
				{ period: '2026-11', membership_id: M, value_paise: 500_000, expected_version: 4 },
				{ period: '2026-12', membership_id: M, value_paise: 500_001, expected_version: 9 }
			]
		});
		// the answer covers the span: it is written, never re-read; the Home and the member's history are
		expect(h.qc.getQueryData(['targets', 'board', '2026-11', '2026-12'])).toBeDefined();
		expect(invalidated).toContainEqual(['targets', 'history', M]);
		expect(invalidated).toContainEqual(['home']);
		expect(invalidated).toContainEqual(['targets', 'board', '2026-11', '2026-11']);
		expect(invalidated).toContainEqual(['targets', 'board', '2026-12', '2026-12']);
	});

	it('a month the member has no plan in is checked at version 0', async () => {
		gw.getBoard.mockImplementation((month: string) =>
			Promise.resolve({ ...board(month, month), nodes: [] })
		);
		gw.saveMonths.mockResolvedValue(null);
		await run({ membershipId: M, totalPaise: 100, months: ['2026-12'] });
		expect(gw.saveMonths).toHaveBeenCalledWith({
			plans: [{ period: '2026-12', membership_id: M, value_paise: 100, expected_version: 0 }]
		});
		// a 204 writes nothing: the board it would have written is re-read, and the quarter holding the month
		expect(invalidated).toContainEqual(['targets', 'board', '2026-12', '2026-12']);
		expect(invalidated).toContainEqual(['targets', 'board', '2026-10', '2026-12']);
	});

	it('a 409 saves nothing and re-reads each month board', async () => {
		gw.getBoard.mockImplementation((month: string) => Promise.resolve(board(month, month, 1)));
		gw.saveMonths.mockRejectedValue(new ConflictError('stale'));
		await run().catch(() => undefined);
		expect(invalidated).toEqual([
			['targets', 'board', '2026-11', '2026-11'],
			['targets', 'board', '2026-12', '2026-12']
		]);
	});
});

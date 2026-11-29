/**
 * TanStack Query hooks for the sales targets. A board is keyed by its range of months; saving a month writes the
 * answer into that month's board (the answer IS the refetch, ADR 0074) and re-reads every other range, the Home's
 * target cards and the history of the member-months it touched.
 */
import { createQuery } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import * as api from './api.ts';
import type { Period, SetTargetsRequest, TargetsBoard } from './schemas.ts';
import { spreadEvenly } from './view-models.ts';

const targetKeys = {
	boards: () => [...queryRoots.targets, 'board'] as const,
	board: (from: Period, to: Period) => [...targetKeys.boards(), from, to] as const,
	history: (membershipId: string, period: Period) =>
		[...queryRoots.targets, 'history', membershipId, period] as const
};

/** The board of a range of months; `getRange` is read reactively (the view and the month are the route's). */
export function targetsBoardQuery(getRange: () => { from: Period; to: Period } | null) {
	return createQuery(() => {
		const range = getRange();
		return {
			queryKey: targetKeys.board(range?.from ?? '', range?.to ?? ''),
			queryFn: ({ signal }: { signal: AbortSignal }) =>
				api.getBoard(range?.from ?? '', range?.to ?? '', { signal }),
			enabled: range !== null,
			staleTime: 30_000
		};
	});
}

/** The versions of one member-month, newest first. */
export function targetHistoryQuery(getKey: () => { membershipId: string; period: Period } | null) {
	return createQuery(() => {
		const key = getKey();
		return {
			queryKey: targetKeys.history(key?.membershipId ?? '', key?.period ?? ''),
			queryFn: ({ signal }: { signal: AbortSignal }) =>
				api.getHistory(key?.membershipId ?? '', key?.period ?? '', signal),
			enabled: key !== null
		};
	});
}

/**
 * Spread a quarter: one member's quarter number, split evenly over the quarter's months that are not past (the
 * remainder in the last), one save per month, each with the version that month's board holds. Months already past
 * are locked in Go and are left alone.
 */
export function spreadQuarterMutation() {
	return createResourceMutation({
		fn: async (vars: { membershipId: string; totalPaise: number; months: Period[] }) => {
			const parts = spreadEvenly(vars.totalPaise, vars.months.length);
			let last: TargetsBoard | null = null;
			for (const [i, month] of vars.months.entries()) {
				const board = await api.getBoard(month, month);
				const node = board.nodes.find((n) => n.membership_id === vars.membershipId);
				last = await api.saveMonth(month, {
					plans: [
						{
							membership_id: vars.membershipId,
							value_paise: parts[i] ?? 0,
							expected_version: node?.version ?? 0
						}
					]
				});
			}
			return last;
		},
		invalidate: () => [targetKeys.boards(), [...queryRoots.targets, 'history'], queryRoots.home],
		inlineErrors: true,
		successToast: 'Quarter spread over its months'
	});
}

/** The grid save: the plans of one month, all or nothing. */
export function saveTargetsMutation() {
	return createResourceMutation({
		fn: (vars: { period: Period; body: SetTargetsRequest }) =>
			api.saveMonth(vars.period, vars.body),
		writes: (vars, board) =>
			board ? [[targetKeys.board(vars.period, vars.period), board] as const] : [],
		invalidate: () => [
			targetKeys.boards(),
			[...queryRoots.targets, 'history'],
			// the Home's sales-against-target cards are this month's numbers
			queryRoots.home
		],
		inlineErrors: true,
		successToast: 'Targets saved'
	});
}

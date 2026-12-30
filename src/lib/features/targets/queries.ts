/**
 * TanStack Query hooks for the sales targets. A board is keyed by its range of months. A save writes its answer into
 * the board it answers (the answer IS the refetch, ADR 0074) and re-reads only the ranges the answer does not cover
 * that contain a saved month (its financial-year quarter), the history of the members it touched and the Home's
 * target cards. A month before or after the saved ones is never re-read: a save of November cannot change October.
 */
import { createQuery, useQueryClient } from '@tanstack/svelte-query';
import { ConflictError } from '#lib/api/api-errors.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import * as api from './api.ts';
import type { Period, SetTargetsRequest } from './schemas.ts';
import { quarterOf, spreadEvenly } from './view-models.ts';

const BOARD_STALE_MS = 30_000;

const targetKeys = {
	boards: () => [...queryRoots.targets, 'board'] as const,
	board: (from: Period, to: Period) => [...targetKeys.boards(), from, to] as const,
	histories: () => [...queryRoots.targets, 'history'] as const,
	historyOf: (membershipId: string) => [...targetKeys.histories(), membershipId] as const,
	history: (membershipId: string, period: Period) =>
		[...targetKeys.historyOf(membershipId), period] as const
};

/** The quarter's board of a month, unless the written range is that very board. */
function quarterKeyOf(period: Period, written: readonly [Period, Period]) {
	const { from, to } = quarterOf(period);
	return from === written[0] && to === written[1] ? [] : [targetKeys.board(from, to)];
}

/** The board of a range of months; `getRange` is read reactively (the view and the month are the route's). */
export function targetsBoardQuery(getRange: () => { from: Period; to: Period } | null) {
	return createQuery(() => {
		const range = getRange();
		return {
			queryKey: targetKeys.board(range?.from ?? '', range?.to ?? ''),
			queryFn: ({ signal }: { signal: AbortSignal }) =>
				api.getBoard(range?.from ?? '', range?.to ?? '', { signal }),
			enabled: range !== null,
			staleTime: BOARD_STALE_MS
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
 * Spread a quarter: one member's quarter number split evenly over the quarter's months that are not past (the
 * remainder in the last), saved in ONE call: every month or none (Go's transaction). Each month is checked at the
 * version its own board holds (read from the cache when fresh); a month that changed meanwhile is a 409 that saves
 * nothing, and the month boards are re-read so the next try has the versions.
 */
export function spreadQuarterMutation(savedToast: string) {
	const qc = useQueryClient();
	const monthBoard = (month: Period) =>
		qc.fetchQuery({
			queryKey: targetKeys.board(month, month),
			queryFn: ({ signal }) => api.getBoard(month, month, { signal }),
			staleTime: BOARD_STALE_MS
		});
	const span = (months: readonly Period[]) =>
		[months[0] ?? '', months[months.length - 1] ?? ''] as const;
	return createResourceMutation({
		fn: async (vars: { membershipId: string; totalPaise: number; months: Period[] }) => {
			const parts = spreadEvenly(vars.totalPaise, vars.months.length);
			const boards = await Promise.all(vars.months.map(monthBoard));
			return api.saveMonths({
				plans: vars.months.map((period, i) => ({
					period,
					membership_id: vars.membershipId,
					value_paise: parts[i] ?? 0,
					expected_version:
						boards[i]?.nodes.find((n) => n.membership_id === vars.membershipId)?.version ?? 0
				}))
			});
		},
		// a 204 (may write, not read) re-reads this same board instead (rule 11)
		writes: (vars, board) => {
			const [from, to] = span(vars.months);
			return [[targetKeys.board(from, to), board] as const];
		},
		invalidate: (vars) => {
			const written = span(vars.months);
			return [
				// each month's own board (the grid's), unless the answer is that board
				...vars.months
					.filter((m) => written[0] !== written[1] || m !== written[0])
					.map((m) => targetKeys.board(m, m)),
				...quarterKeyOf(written[0], written),
				targetKeys.historyOf(vars.membershipId),
				queryRoots.home
			];
		},
		invalidateOnError: (vars, error) =>
			error instanceof ConflictError ? vars.months.map((m) => targetKeys.board(m, m)) : [],
		inlineErrors: true,
		successToast: savedToast
	});
}

/**
 * The grid save: the plans of one month, all or nothing. The answer is that month's board; the quarter holding the
 * month is re-read, and the history of each member saved. On a 409 the month is re-read (the typed values stay, so
 * saving again applies them over the new numbers).
 */
export function saveTargetsMutation(savedToast: string) {
	return createResourceMutation({
		fn: (vars: { period: Period; body: SetTargetsRequest }) =>
			api.saveMonth(vars.period, vars.body),
		// a 204 (may write, not read) re-reads the month's board instead (rule 11)
		writes: (vars, board) => [[targetKeys.board(vars.period, vars.period), board] as const],
		invalidate: (vars) => [
			...quarterKeyOf(vars.period, [vars.period, vars.period]),
			...vars.body.plans.map((p) => targetKeys.history(p.membership_id, vars.period)),
			// the Home's sales-against-target cards are this month's numbers
			queryRoots.home
		],
		invalidateOnError: (vars, error) =>
			error instanceof ConflictError ? [targetKeys.board(vars.period, vars.period)] : [],
		inlineErrors: true,
		successToast: savedToast
	});
}

import { createQuery } from '@tanstack/svelte-query';
import type { LoadTransport } from '#lib/api/bff-client.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type {
	Correction,
	CorrectionBody,
	CorrectionBox,
	DayRow,
	DaySummary,
	MonthBox,
	MonthRow,
	MonthSummary,
	SignIn
} from './schemas';

const root = [...queryRoots.people, 'attendance'] as const;
const keys = {
	corrections: () => [...root, 'corrections'] as const,
	correction: (id: string) => [...root, 'correction', id] as const,
	registers: () => [...root, 'register'] as const
};

type PageContext = { cursor: string | undefined; signal: AbortSignal };

export const correctionsRead = (box: CorrectionBox, via?: LoadTransport) => ({
	queryKey: [...keys.corrections(), box] as const,
	queryFn: ({ cursor, signal }: PageContext) => api.listCorrections({ box, cursor }, signal, via)
});

export function correctionList(box: () => CorrectionBox): InfiniteList<Correction> {
	return createInfiniteList<Correction>({ read: () => correctionsRead(box()) });
}

export function correctionQuery(id: () => string) {
	return createQuery(() => ({
		queryKey: keys.correction(id()),
		queryFn: ({ signal }) => api.getCorrection(id(), signal)
	}));
}

export const dayRegisterRead = (date: string, q: string, via?: LoadTransport) => ({
	queryKey: [...keys.registers(), 'day', date, q] as const,
	queryFn: ({ cursor, signal }: PageContext) => api.dayRegister({ date, q, cursor }, signal, via)
});

export function dayRegisterList(
	date: () => string,
	q: () => string
): InfiniteList<DayRow, DaySummary> {
	return createInfiniteList<DayRow, DaySummary>({ read: () => dayRegisterRead(date(), q()) });
}

export const monthRegisterRead = (
	month: string,
	box: MonthBox,
	q: string,
	via?: LoadTransport
) => ({
	queryKey: [...keys.registers(), 'month', month, box, q] as const,
	queryFn: ({ cursor, signal }: PageContext) =>
		api.monthRegister({ month, box, q, cursor }, signal, via)
});

export function monthRegisterList(
	month: () => string,
	box: () => MonthBox,
	q: () => string
): InfiniteList<MonthRow, MonthSummary> {
	return createInfiniteList<MonthRow, MonthSummary>({
		read: () => monthRegisterRead(month(), box(), q())
	});
}

/** One member's sign-ins (the caller's own without a member), all of them or one day's. */
export const signInsRead = (member?: string, date?: string, via?: LoadTransport) => ({
	queryKey: [...root, 'sign-ins', member ?? 'me', date ?? 'all'] as const,
	queryFn: ({ cursor, signal }: PageContext) =>
		api.listSignIns({ member, date, cursor }, signal, via)
});

export function signInList(
	member: () => string | undefined,
	date: () => string | undefined
): InfiniteList<SignIn> {
	return createInfiniteList<SignIn>({ read: () => signInsRead(member(), date()) });
}

export function requestCorrectionMutation() {
	return createResourceMutation({
		fn: (body: CorrectionBody) => api.requestCorrection(body),
		invalidate: () => [keys.corrections()],
		successToast: 'Correction requested',
		inlineErrors: true
	});
}

/** A decision writes the answered correction and re-reads the lists; an approval also moves the registers. */
function decision<V extends { id: string }>(
	fn: (v: V) => Promise<Correction | null>,
	successToast: string
) {
	return createResourceMutation({
		fn,
		writes: (v: V, correction) => [[keys.correction(v.id), correction]],
		invalidate: () => [keys.corrections(), keys.registers()],
		invalidateOnError: (v: V) => [keys.correction(v.id), keys.corrections()],
		successToast,
		inlineErrors: true
	});
}

export const approveCorrectionMutation = () =>
	decision((v: { id: string }) => api.approveCorrection(v.id), 'Correction approved');

export const rejectCorrectionMutation = () =>
	decision(
		(v: { id: string; reason: string }) => api.rejectCorrection(v.id, v.reason),
		'Correction rejected'
	);

export const cancelCorrectionMutation = () =>
	decision((v: { id: string }) => api.cancelCorrection(v.id), 'Request withdrawn');

/** Start or end the day from Home; the summary that drew the card is read again. */
export function dayStampMutation() {
	return createResourceMutation({
		fn: (stamp: 'start' | 'end') => (stamp === 'start' ? api.startDay() : api.endDay()),
		invalidate: () => [queryRoots.home, root],
		invalidateOnError: () => [queryRoots.home]
	});
}

import { createQuery, keepPreviousData } from '@tanstack/svelte-query';
import type { LoadTransport } from '#lib/api/bff-client.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type {
	AdjustmentBody,
	ApplyBody,
	BalanceRegisterMeta,
	BalanceRow,
	LeaveBox,
	LeaveRequest,
	LeaveTypeBody,
	PreviewParams
} from './schemas';

const root = [...queryRoots.people, 'leave'] as const;
const keys = {
	types: () => [...root, 'types'] as const,
	requests: () => [...root, 'requests'] as const,
	request: (id: string) => [...root, 'request', id] as const,
	balances: () => [...root, 'balances'] as const
};

type PageContext = { cursor: string | undefined; signal: AbortSignal };

export const typesRead = (via?: LoadTransport) => ({
	queryKey: keys.types(),
	queryFn: ({ signal }: { signal: AbortSignal }) => api.listTypes(signal, via)
});

export const typesQuery = () => createQuery(() => typesRead());

export const requestsRead = (box: LeaveBox, via?: LoadTransport) => ({
	queryKey: [...keys.requests(), box] as const,
	queryFn: ({ cursor, signal }: PageContext) => api.listRequests({ box, cursor }, signal, via)
});

export function requestList(box: () => LeaveBox): InfiniteList<LeaveRequest> {
	return createInfiniteList<LeaveRequest>({ read: () => requestsRead(box()) });
}

export const requestQuery = (id: () => string) =>
	createQuery(() => ({
		queryKey: keys.request(id()),
		queryFn: ({ signal }) => api.getRequest(id(), signal)
	}));

/** What the chosen span would cost; idle until a type and both dates are chosen in order. */
export const previewQuery = (body: () => PreviewParams) =>
	createQuery(() => {
		const b = body();
		return {
			queryKey: [...root, 'preview', b] as const,
			queryFn: ({ signal }) => api.previewLeave(b, signal),
			enabled: Boolean(b.leave_type_id && b.from_date && b.to_date >= b.from_date),
			placeholderData: keepPreviousData
		};
	});

export const balancesRead = (year?: number, via?: LoadTransport) => ({
	queryKey: [...keys.balances(), 'own', year ?? 'current'] as const,
	queryFn: ({ signal }: { signal: AbortSignal }) => api.getBalances(year, signal, via)
});

export const balancesQuery = (year: () => number | undefined) =>
	createQuery(() => balancesRead(year()));

const balanceRegisterRead = (year: number | undefined, q: string, via?: LoadTransport) => ({
	queryKey: [...keys.balances(), 'register', year ?? 'current', q] as const,
	queryFn: ({ cursor, signal }: PageContext) =>
		api.balanceRegister({ year, q, cursor }, signal, via)
});

export function balanceRegisterList(
	year: () => number | undefined,
	q: () => string
): InfiniteList<BalanceRow, BalanceRegisterMeta> {
	return createInfiniteList<BalanceRow, BalanceRegisterMeta>({
		read: () => balanceRegisterRead(year(), q())
	});
}

export const saveTypeMutation = () =>
	createResourceMutation({
		fn: ({ id, body }: { id?: string; body: LeaveTypeBody }) =>
			id ? api.patchType(id, body) : api.createType(body),
		invalidate: () => [keys.types(), keys.balances()],
		successToast: 'Leave type saved',
		inlineErrors: true
	});

export const setTypeActiveMutation = () =>
	createResourceMutation({
		fn: ({ id, active }: { id: string; active: boolean }) => api.setTypeActive(id, active),
		invalidate: () => [keys.types(), keys.balances()]
	});

export const applyLeaveMutation = () =>
	createResourceMutation({
		fn: (body: ApplyBody) => api.applyLeave(body),
		invalidate: () => [keys.requests(), keys.balances()],
		successToast: 'Leave requested',
		inlineErrors: true
	});

/** A decision moves balances and the attendance registers; a refused one re-reads the request and its balance. */
function decision<V extends { id: string }>(fn: (v: V) => Promise<void>, successToast: string) {
	return createResourceMutation({
		fn,
		invalidate: (v: V) => [keys.request(v.id), keys.requests(), keys.balances()],
		invalidateOnError: (v: V) => [keys.request(v.id), keys.requests()],
		successToast,
		inlineErrors: true
	});
}

export const approveLeaveMutation = () =>
	decision((v: { id: string }) => api.approveRequest(v.id), 'Leave approved');

export const rejectLeaveMutation = () =>
	decision(
		(v: { id: string; reason: string }) => api.rejectRequest(v.id, v.reason),
		'Leave rejected'
	);

export const cancelLeaveMutation = () =>
	decision(
		(v: { id: string; reason: string }) => api.cancelRequest(v.id, v.reason),
		'Leave cancelled'
	);

export const adjustBalanceMutation = () =>
	createResourceMutation({
		fn: (body: AdjustmentBody) => api.adjustBalance(body),
		invalidate: () => [keys.balances()],
		successToast: 'Balance adjusted',
		inlineErrors: true
	});

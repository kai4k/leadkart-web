/** Gateway for leave types, requests and balances (`/v1/people`). HTTP shape and parse only. */
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { cursorQuery, MAX_PAGE_SIZE, toPage, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	balanceRegisterSchema,
	balancesSchema,
	previewSchema,
	requestDetailSchema,
	requestListSchema,
	typeListSchema,
	type AdjustmentBody,
	type ApplyBody,
	type BalanceRegisterMeta,
	type BalanceRow,
	type LeaveBox,
	type LeaveRequest,
	type LeaveTypeBody,
	type PreviewParams
} from './schemas';

const TYPES = '/v1/people/leave-types';
const REQUESTS = '/v1/people/leave-requests';

/** Go pages this list by size only (no cursor): the most it gives, and the screen says when there are more. */
export const listTypes = (signal?: AbortSignal, via?: LoadTransport) =>
	api.get(TYPES, typeListSchema, { query: { page_size: MAX_PAGE_SIZE }, signal, via });

export const createType = (body: LeaveTypeBody) => api.post(TYPES, body);
export const patchType = (id: string, body: LeaveTypeBody) =>
	api.patch(`${TYPES}/${seg(id)}`, body);
export const setTypeActive = (id: string, active: boolean) =>
	api.post(`${TYPES}/${seg(id)}/${active ? 'reactivate' : 'deactivate'}`, {});

export async function listRequests(
	params: { box: LeaveBox; cursor?: string },
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<LeaveRequest>> {
	const res = await api.get(REQUESTS, requestListSchema, {
		query: { box: params.box, ...cursorQuery(params) },
		signal,
		via
	});
	return toPage(res, 'items');
}

export const getRequest = (id: string, signal?: AbortSignal) =>
	api.get(`${REQUESTS}/${seg(id)}`, requestDetailSchema, { signal });

export const previewLeave = (body: PreviewParams, signal?: AbortSignal) =>
	api.get('/v1/people/leave-previews', previewSchema, { query: body, signal });

export const applyLeave = (body: ApplyBody) => api.post(REQUESTS, body);

export const approveRequest = (id: string) => api.post(`${REQUESTS}/${seg(id)}/approve`, {});
export const rejectRequest = (id: string, reason: string) =>
	api.post(`${REQUESTS}/${seg(id)}/reject`, { reason });
export const cancelRequest = (id: string, reason: string) =>
	api.post(`${REQUESTS}/${seg(id)}/cancel`, { reason });

export const getBalances = (year?: number, signal?: AbortSignal, via?: LoadTransport) =>
	api.get('/v1/people/leave-balances', balancesSchema, { query: { year }, signal, via });

export const adjustBalance = (body: AdjustmentBody) =>
	api.post('/v1/people/leave-adjustments', body);

export async function balanceRegister(
	params: { year?: number; q: string; cursor?: string },
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<BalanceRow, BalanceRegisterMeta>> {
	const res = await api.get('/v1/people/leave-balance-registers', balanceRegisterSchema, {
		query: { year: params.year, q: params.q || undefined, ...cursorQuery(params) },
		signal,
		via
	});
	return { ...toPage(res, 'items'), meta: { year: res.year, types: res.types } };
}

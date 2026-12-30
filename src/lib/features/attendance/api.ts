/** Gateway for attendance corrections, registers and sign-ins (`/v1/people`). HTTP shape and parse only. */
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { cursorQuery, toPage, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	correctionListSchema,
	correctionSchema,
	dayRegisterSchema,
	monthRegisterSchema,
	signInListSchema,
	type Correction,
	type CorrectionBody,
	type CorrectionBox,
	type DayRow,
	type DaySummary,
	type MonthBox,
	type MonthRow,
	type MonthSummary,
	type SignIn
} from './schemas';

const CORRECTIONS = '/v1/people/attendance-corrections';

export async function listCorrections(
	params: { box: CorrectionBox; cursor?: string },
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<Correction>> {
	const res = await api.get(CORRECTIONS, correctionListSchema, {
		query: { box: params.box, ...cursorQuery(params) },
		signal,
		via
	});
	return toPage(res, 'items');
}

export const getCorrection = (id: string, signal?: AbortSignal) =>
	api.get(`${CORRECTIONS}/${seg(id)}`, correctionSchema, { signal });

export const requestCorrection = (body: CorrectionBody) => api.post(CORRECTIONS, body);

export const approveCorrection = (id: string) =>
	api.postResource(`${CORRECTIONS}/${seg(id)}/approve`, {}, correctionSchema);

export const rejectCorrection = (id: string, reason: string) =>
	api.postResource(`${CORRECTIONS}/${seg(id)}/reject`, { reason }, correctionSchema);

/** The caller's own day: both answer today, which Home re-reads with its summary. */
export const startDay = () => api.post('/v1/people/attendance-day-starts', {});
export const endDay = () => api.post('/v1/people/attendance-day-ends', {});

export const cancelCorrection = (id: string) =>
	api.postResource(`${CORRECTIONS}/${seg(id)}/cancel`, {}, correctionSchema);

export async function dayRegister(
	params: { date: string; q: string; cursor?: string },
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<DayRow, DaySummary>> {
	const res = await api.get('/v1/people/attendance-registers', dayRegisterSchema, {
		query: { date: params.date, q: params.q || undefined, ...cursorQuery(params) },
		signal,
		via
	});
	return { ...toPage(res, 'items'), meta: res.summary };
}

export async function monthRegister(
	params: { month: string; box: MonthBox; q: string; cursor?: string },
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<MonthRow, MonthSummary>> {
	const res = await api.get('/v1/people/attendance-month-summaries', monthRegisterSchema, {
		query: {
			month: params.month,
			box: params.box,
			// Go refuses a search in one's own box
			q: params.box === 'all' ? params.q || undefined : undefined,
			...cursorQuery(params)
		},
		signal,
		via
	});
	return { ...toPage(res, 'items'), meta: res.summary };
}

export async function listSignIns(
	params: { member?: string; date?: string; cursor?: string },
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<SignIn>> {
	const res = await api.get('/v1/people/sign-ins', signInListSchema, {
		query: {
			member: params.member,
			date_from: params.date,
			date_to: params.date,
			...cursorQuery(params)
		},
		signal,
		via
	});
	return toPage(res, 'items');
}

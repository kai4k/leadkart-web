/** Gateway for daily reports (`/v1/people/daily-reports`). HTTP shape and parse only. */
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { requestExport, type ExportFormat } from '#lib/api/export-jobs.ts';
import { cursorQuery, toPage, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	createdReportSchema,
	reportListSchema,
	reportSchema,
	reportTodaySchema,
	type Report,
	type ReportBox,
	type ReportForm
} from './schemas';

const REPORTS = '/v1/people/daily-reports';

export async function listReports(
	params: { box: ReportBox; cursor?: string },
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<Report>> {
	const res = await api.get(REPORTS, reportListSchema, {
		query: { box: params.box, ...cursorQuery(params) },
		signal,
		via
	});
	return toPage(res, 'items');
}

export const getReport = (id: string, signal?: AbortSignal) =>
	api.get(`${REPORTS}/${seg(id)}`, reportSchema, { signal });

export const reportToday = (signal?: AbortSignal, via?: LoadTransport) =>
	api.get(`${REPORTS}/today`, reportTodaySchema, { signal, via });

export const createReport = (body: ReportForm) => api.postJson(REPORTS, body, createdReportSchema);

export const editReport = (id: string, { notes, plan }: ReportForm) =>
	api.patch(`${REPORTS}/${seg(id)}`, { notes, plan });

export const submitReport = (id: string) => api.post(`${REPORTS}/${seg(id)}/submit`, {});

export const decideReport = (id: string, decision: 'approve' | 'return', comment: string) =>
	api.post(`${REPORTS}/${seg(id)}/${decision}`, { comment });

export const exportReports = (box: ReportBox, format: ExportFormat) =>
	requestExport(`${REPORTS}/export`, { box, format });

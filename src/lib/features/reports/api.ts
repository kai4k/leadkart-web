/** A report is read with GET and exported with POST on the same path plus `/export` (ADR 0092, 0094). */
import { api, type LoadTransport, type QueryParams } from '#lib/api/bff-client.ts';
import type { ReportPath } from './view-models';
import { requestExport, type ExportFormat } from '#lib/api/export-jobs.ts';
import { reportSchema } from './schemas';

export type { QueryParams };

export const getReport = (
	path: ReportPath,
	query: QueryParams,
	signal?: AbortSignal,
	via?: LoadTransport
) => api.get(path, reportSchema, { query, signal, via });

export const requestReportExport = (path: ReportPath, format: ExportFormat, query: QueryParams) =>
	requestExport(`${path}/export`, { ...query, format });

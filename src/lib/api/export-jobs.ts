/**
 * An export is a job (ADR 0094): `POST …/export` (the list's own filters, and `format` where the route takes it)
 * answers its id, `GET /v1/exports/{id}` its state, `/file` the file once it is ready.
 */
import { z } from 'zod';
import { seg } from '#lib/utils/path-segment.ts';
import { api, type DownloadedFile, type QueryParams } from './bff-client.ts';

export type ExportFormat = 'csv' | 'xlsx' | 'json' | 'pdf';

const EXPORT_TYPES: Readonly<Record<ExportFormat, string>> = {
	csv: 'text/csv',
	xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
	json: 'application/json',
	pdf: 'application/pdf'
};

const exportAskedSchema = z.object({ id: z.string().uuid() });
const exportJobSchema = z.object({
	status: z.enum(['pending', 'ready', 'failed']),
	format: z.enum(['csv', 'xlsx', 'json', 'pdf']),
	rows: z.number().int(),
	file_name: z.string().optional(),
	expires_at: z.string().optional()
});
export type ExportJob = z.output<typeof exportJobSchema>;

export const requestExport = (path: `/v1/${string}/export`, query: QueryParams) =>
	api.postJson(path, undefined, exportAskedSchema, { query });

export const getExport = (id: string, signal?: AbortSignal): Promise<ExportJob> =>
	api.get(`/v1/exports/${seg(id)}`, exportJobSchema, { signal });

export const getExportFile = (
	id: string,
	format: ExportFormat,
	signal?: AbortSignal
): Promise<DownloadedFile> =>
	api.getFile(`/v1/exports/${seg(id)}/file`, EXPORT_TYPES[format], { signal });

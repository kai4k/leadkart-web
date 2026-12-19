/** Every list export is `GET /v1/<list>/export?format=` with the list's own filters. */
import { api, type DownloadedFile, type QueryParams } from './client.ts';

export type ExportFormat = 'csv' | 'xlsx' | 'json';

const EXPORT_TYPES: Readonly<Record<ExportFormat, string>> = {
	csv: 'text/csv',
	xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
	json: 'application/json'
};

export const exportFile = (
	path: `/v1/${string}/export`,
	format: ExportFormat,
	query: QueryParams,
	signal?: AbortSignal
): Promise<DownloadedFile> =>
	api.getFile(path, EXPORT_TYPES[format], { query: { ...query, format }, signal });

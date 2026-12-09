/**
 * Gateway for Go's import log: one company's past imports of one kind (`GET /v1/imports?kind=`, newest first, keyset
 * pages) and one line of it (`GET /v1/imports/{importId}`). Typed calls through `api.get`, parsed with the generated
 * contract; the client maps the status (a 404 is a `NotFoundError`). The chunk send joins with the bulk-import contract.
 */
import { api } from '#lib/api/client.ts';
import {
	ImportLogEntry as ImportLogEntrySchema,
	ListImportsResponse
} from '#lib/api/generated/contract/imports.ts';
import { cursorQuery, toPage, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import type { ImportKindKey, ImportLogEntry } from './types.ts';

/** GET /v1/imports: one page of the company's imports of `kind`. */
export async function listImportsPage(
	kind: ImportKindKey,
	cursor: string | undefined,
	signal?: AbortSignal
): Promise<Page<ImportLogEntry>> {
	const envelope = await api.get('/v1/imports', ListImportsResponse, {
		query: { kind, ...cursorQuery({ cursor }) },
		signal
	});
	return toPage(envelope, 'imports');
}

/** GET /v1/imports/{importId}: one import's line of the log. */
export function getImport(id: string, signal?: AbortSignal): Promise<ImportLogEntry> {
	return api.get(`/v1/imports/${seg(id)}`, ImportLogEntrySchema, { signal });
}

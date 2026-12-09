/**
 * Gateway for bulk imports: one chunk of rows to a kind's bulk endpoint (`POST /v1/<kind>/bulk`, a dry run or a
 * commit), Go's import log of one company's past imports of one kind (`GET /v1/imports?kind=`, newest first, keyset
 * pages) and one line of it (`GET /v1/imports/{importId}`). Typed calls through `api`, parsed with the generated
 * contract; the client maps the status (a 404 is a `NotFoundError`).
 */
import { api } from '#lib/api/client.ts';
import { ImportRefusedError } from '#lib/api/errors.ts';
import { cursorQuery, toPage, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	bulkImportAnswerSchema,
	importLogEntrySchema,
	listImportsResponseSchema
} from './schemas.ts';
import type { BulkImportBody, ChunkAnswer, ImportKindKey, ImportLogEntry } from './types.ts';

/** The bulk endpoints that take a chunk; each kind that imports adds its own. */
export type BulkImportPath = '/v1/users/bulk';

/**
 * POST one chunk. `commandId` is the `X-Command-Id` Go keys the chunk on: a NEW one for every dry run (a reused id
 * replays the stored verdicts), the SAME one when a commit is retried after a lost answer (Go replays its 2xx, nothing
 * is created twice). A refused commit (422 `import_chunk_refused`: a row fails, nothing was written) is an answer, not
 * a failure: `{ refused: true, results }` with every row's verdict.
 */
export async function sendChunk<Row>(
	path: BulkImportPath,
	body: BulkImportBody<Row>,
	commandId: string
): Promise<ChunkAnswer> {
	try {
		const { results } = await api.postJson(path, body, bulkImportAnswerSchema, {
			headers: { 'X-Command-Id': commandId }
		});
		return { refused: false, results };
	} catch (err) {
		if (err instanceof ImportRefusedError) return { refused: true, results: err.results };
		throw err;
	}
}

/** GET /v1/imports: one page of the company's imports of `kind`. */
export async function listImportsPage(
	kind: ImportKindKey,
	cursor: string | undefined,
	signal?: AbortSignal
): Promise<Page<ImportLogEntry>> {
	const envelope = await api.get('/v1/imports', listImportsResponseSchema, {
		query: { kind, ...cursorQuery({ cursor }) },
		signal
	});
	return toPage(envelope, 'imports');
}

/** GET /v1/imports/{importId}: one import's line of the log. */
export function getImport(id: string, signal?: AbortSignal): Promise<ImportLogEntry> {
	return api.get(`/v1/imports/${seg(id)}`, importLogEntrySchema, { signal });
}

/**
 * Gateway for bulk imports: one chunk of rows to a kind's bulk endpoint (`POST /v1/<kind>/bulk`, a dry run or a
 * commit; a strict kind's answer or a per-row kind's, each read as one row shape, `RowAnswer`), Go's import log of one company's past imports of one kind (`GET /v1/imports?kind=`, newest first, keyset
 * pages) and one line of it (`GET /v1/imports/{importId}`). Typed calls through `api`, parsed with the generated
 * contract; the client maps the status (a 404 is a `NotFoundError`).
 */
import { api } from '#lib/api/client.ts';
import { ImportRefusedError } from '#lib/api/errors.ts';
import { cursorQuery, toPage, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import type { z } from 'zod';
import {
	bulkImportAnswerSchema,
	bulkLandingAnswerSchema,
	importLogEntrySchema,
	listImportsResponseSchema
} from './schemas.ts';
import type {
	BulkImportBody,
	ChunkAnswer,
	ImportKindKey,
	ImportLogEntry,
	RowAnswer
} from './types.ts';

/** The strict bulk endpoints (all or nothing per chunk); each kind that imports adds its own. */
export type BulkImportPath = '/v1/users/bulk';

/** The per-row bulk endpoints (the workbook kinds, ADR 0081). */
export type LandingPath =
	| '/v1/purchase/suppliers/bulk'
	| '/v1/inventory/products/bulk'
	| '/v1/inventory/batches/bulk'
	| '/v1/orders/customer-accounts/bulk'
	| '/v1/orders/opening-bills/bulk';

type StrictRow = z.output<typeof bulkImportAnswerSchema>['results'][number];
type LandedRow = z.output<typeof bulkLandingAnswerSchema>['results'][number];

/** A strict row: taken (created, or would be) or to fix. */
function strictAnswer(row: StrictRow): RowAnswer {
	return row.ok
		? { index: row.index, state: 'created', id: row.id, warnings: row.warnings ?? [] }
		: { index: row.index, state: 'to_fix', errors: row.errors ?? {} };
}

/** A per-row row: its state, its reasons by field (`''`: a reason that names no field), notes and gaps. */
function landedAnswer(row: LandedRow): RowAnswer {
	const answer: RowAnswer = { index: row.index, state: row.state };
	if (row.id) answer.id = row.id;
	if (row.reasons?.length) {
		const errors: Record<string, string[]> = {};
		for (const reason of row.reasons) (errors[reason.field ?? ''] ??= []).push(reason.code);
		answer.errors = errors;
	}
	if (row.notes?.length)
		answer.notes = row.notes.map(({ field, code, original }) =>
			original === undefined ? { field, code } : { field, code, original }
		);
	if (row.missing_fields?.length) answer.missing = row.missing_fields.map((gap) => gap.field);
	return answer;
}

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
		return { refused: false, results: results.map(strictAnswer) };
	} catch (err) {
		if (err instanceof ImportRefusedError)
			return { refused: true, results: err.results.map(strictAnswer) };
		throw err;
	}
}

/**
 * POST one chunk of a per-row kind. `commandId` as `sendChunk`'s. A commit is never refused for its rows: each row
 * lands on its own (to-fix rows are held in the Import inbox), so every answer is `{ refused: false, results }`; any
 * failure (409 `import_conflict`, 413, 429…) stays an error.
 */
export async function sendLandingChunk<Row>(
	path: LandingPath,
	body: BulkImportBody<Row>,
	commandId: string
): Promise<ChunkAnswer> {
	const { results } = await api.postJson(path, body, bulkLandingAnswerSchema, {
		headers: { 'X-Command-Id': commandId }
	});
	return { refused: false, results: results.map(landedAnswer) };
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

/**
 * Gateway for the team import: its own module, read only by the lazy import kind, so the users gateway (on first
 * loads) does not carry the import's chunk call.
 */
import { sendChunk, type BulkImportBody, type ChunkAnswer } from '#lib/features/imports/index.ts';
import type { BulkImportUserRow } from '../types.ts';

/**
 * POST /v1/users/bulk: one chunk of a team import (a dry run or a commit; `sendChunk` says how the command id is
 * used and reads a refused commit as an answer). Imported members are created switched off (ADR 0079).
 */
export function bulkImportUsers(
	body: BulkImportBody<BulkImportUserRow>,
	commandId: string
): Promise<ChunkAnswer> {
	return sendChunk('/v1/users/bulk', body, commandId);
}

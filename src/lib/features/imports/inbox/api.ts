/**
 * Gateway for the Import inbox (Go ADR 0081, BFF 5r Task 11): one app's rows (its kinds, repeated `kind`) of one status,
 * newest first, keyset pages; one row with the rows waiting for it; Retry (`{version, payload?}`) and Dismiss
 * (`{version, reason}`), each answering the row as its GET (200) or nothing (204, `null`) when it could not be read back
 * (ADR 0074). A stale version is 409 `version_conflict`, a closed row 409 `inbox_row_closed`, an edit that repeats
 * another open row 409 `inbox_row_duplicate` (`ConflictError.twinRowId`). The version guards a repeated write, so no
 * `X-Command-Id` is sent (Go reads none on these routes).
 */
import { api } from '#lib/api/client.ts';
import { cursorQuery, toPage, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	inboxRowSchema,
	listInboxSchema,
	retryAnswerSchema,
	type DismissBody,
	type InboxKind,
	type InboxRowDto,
	type InboxRowSummaryDto,
	type InboxStatus,
	type RetryAnswer,
	type RetryBody
} from './schemas';

export interface InboxListParams {
	kinds: readonly InboxKind[];
	status: InboxStatus;
}

/** GET /v1/imports/inbox: one page of the rows of `kinds` in `status`. */
export async function listInboxPage(
	params: InboxListParams,
	cursor: string | undefined,
	signal?: AbortSignal
): Promise<Page<InboxRowSummaryDto>> {
	const envelope = await api.get('/v1/imports/inbox', listInboxSchema, {
		query: { kind: params.kinds, status: params.status, ...cursorQuery({ cursor }) },
		signal
	});
	return toPage(envelope, 'items');
}

/** GET /v1/imports/inbox/{rowId}: one row and the rows waiting for it. */
export const getInboxRow = (id: string, signal?: AbortSignal): Promise<InboxRowDto> =>
	api.get(`/v1/imports/inbox/${seg(id)}`, inboxRowSchema, { signal });

/** Land the row again, edited first when `payload` is given; it lands the rows waiting for it with it. */
export const retryInboxRow = (id: string, body: RetryBody): Promise<RetryAnswer | null> =>
	api.postResource(`/v1/imports/inbox/${seg(id)}/retry`, body, retryAnswerSchema);

/** Close the row for good, with the reason; the rows waiting for it stay open, their parent dismissed. */
export const dismissInboxRow = (id: string, body: DismissBody): Promise<InboxRowDto | null> =>
	api.postResource(`/v1/imports/inbox/${seg(id)}/dismiss`, body, inboxRowSchema);

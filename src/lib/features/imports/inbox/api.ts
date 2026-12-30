/**
 * Gateway for the Import inbox (Go ADR 0081, conformance design 4.2.3): one app's rows (its kinds, repeated `kind`) of
 * one status, newest first, keyset pages; one row with the rows waiting for it; an edit (`PATCH`, `{version, payload}`,
 * the row stays open at the next version), a dismissal (`{version, reason}`) and, in the module that owns the kind, the
 * retry of one held row (`POST <kind's bulk path>/retry`, `{row_id, version}`, with an `X-Command-Id`). An edit and a
 * dismissal answer the row as its GET (200) or nothing (204, `null`) when it could not be read back (ADR 0074); a retry
 * answers the row's outcome, and the inbox row changes a moment later. A stale version is 409 `version_conflict`, a
 * closed row 409 `inbox_row_closed`, an edit that repeats another open row 409 `inbox_row_duplicate`
 * (`ConflictError.twinRowId`). The version guards an edit and a dismissal, so they send no `X-Command-Id`.
 */
import { api } from '#lib/api/bff-client.ts';
import { cursorQuery, toPage, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import { kindRoute } from '../workbook/workbook-sheets.ts';
import {
	inboxRowSchema,
	listInboxSchema,
	retryAnswerSchema,
	type DismissBody,
	type EditBody,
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

/** PATCH /v1/imports/inbox/{rowId}: replace the open row's payload; it stays open, a version on, and nothing lands. */
export const editInboxRow = (id: string, body: EditBody): Promise<InboxRowDto | null> =>
	api.patchResource(`/v1/imports/inbox/${seg(id)}`, body, inboxRowSchema);

/** Land one held row of `kind` again, in the module that owns the kind; the rows waiting for it follow. */
export const retryHeldRow = (
	kind: InboxKind,
	body: RetryBody,
	commandId: string
): Promise<RetryAnswer> =>
	api.postJson(`${kindRoute(kind).path}/retry`, body, retryAnswerSchema, {
		headers: { 'X-Command-Id': commandId }
	});

/** Close the row for good, with the reason; the rows waiting for it stay open, their parent dismissed. */
export const dismissInboxRow = (id: string, body: DismissBody): Promise<InboxRowDto | null> =>
	api.postResource(`/v1/imports/inbox/${seg(id)}/dismiss`, body, inboxRowSchema);

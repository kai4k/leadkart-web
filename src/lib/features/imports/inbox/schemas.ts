/**
 * The Import inbox's wire shapes (Go ADR 0081, conformance design 4.2.3), as the generated contract has them: a row the
 * workbook importer held to fix, its list page, an edit's body and the answer of a retry. A row's `payload` is the
 * kind's bulk row as it was held or last edited: every member a string Go parses.
 */
import type { z } from 'zod';
import {
	InboxRow,
	ListInboxResponse,
	type BulkLandingReason,
	type InboxRowEditRequest,
	type DismissInboxRowRequest,
	type InboxRowStatus,
	type InboxRowSummary
} from '#lib/api/generated/contract/imports.ts';
import { BulkRetryAnswer, type BulkRetryRequest } from '#lib/api/generated/contract/purchase.ts';

export const inboxRowSchema = InboxRow;
export const listInboxSchema = ListInboxResponse;
export const retryAnswerSchema = BulkRetryAnswer;

/** One row with the rows waiting for it (`GET /imports/inbox/{rowId}`, and what an edit and a dismissal answer). */
export type InboxRowDto = z.output<typeof InboxRow>;
/** One row of the list. */
export type InboxRowSummaryDto = z.output<typeof InboxRowSummary>;
/** Why a row is held (`BulkLandingReason`). */
export type InboxReason = z.output<typeof BulkLandingReason>;
export type InboxStatus = z.output<typeof InboxRowStatus>;
/** The kinds a workbook lands row by row: the only kinds the inbox holds. */
export type InboxKind = InboxRowDto['kind'];
/** What a retry answers: the row's outcome in its owning module (the inbox row itself changes a moment later). */
export type RetryAnswer = z.output<typeof BulkRetryAnswer>;
/** A row's payload: the kind's bulk row, member by member. */
export type InboxPayload = Record<string, string>;

export type EditBody = z.input<typeof InboxRowEditRequest>;
export type RetryBody = z.input<typeof BulkRetryRequest>;
export type DismissBody = z.input<typeof DismissInboxRowRequest>;

/** Edit: the row, the version read, and the whole payload as edited. */
export interface EditInput {
	id: string;
	kind: InboxKind;
	version: number;
	payload: InboxPayload;
}

/**
 * Retry: the row (its kind says which module lands it), the version read (the edit's, after Save and retry), and the
 * command id (a repeat of the same press repeats it: Go replays its answer).
 */
export interface RetryInput {
	id: string;
	kind: InboxKind;
	version: number;
	commandId: string;
}

/** Dismiss: the row, the version read, and why (1 to 300 characters). */
export interface DismissInput {
	id: string;
	kind: InboxKind;
	version: number;
	reason: string;
}

/**
 * The Import inbox's wire shapes (Go ADR 0081, BFF 5r Task 11), as the generated contract has them: a row the workbook
 * importer held to fix, its list page, and the two writes' bodies. A row's `payload` is the kind's bulk row as it was
 * held or last edited: every member a string Go parses.
 */
import type { z } from 'zod';
import {
	InboxRow,
	ListInboxResponse,
	RetryInboxRowAnswer,
	type BulkLandingReason,
	type DismissInboxRowRequest,
	type InboxRowStatus,
	type InboxRowSummary,
	type RetryInboxRowRequest
} from '#lib/api/generated/contract/imports.ts';

export const inboxRowSchema = InboxRow;
export const listInboxSchema = ListInboxResponse;
export const retryAnswerSchema = RetryInboxRowAnswer;

/** One row with the rows waiting for it (`GET /imports/inbox/{rowId}`, and what Retry and Dismiss answer). */
export type InboxRowDto = z.output<typeof InboxRow>;
/** One row of the list. */
export type InboxRowSummaryDto = z.output<typeof InboxRowSummary>;
/** Why a row is held (`BulkLandingReason`). */
export type InboxReason = z.output<typeof BulkLandingReason>;
export type InboxStatus = z.output<typeof InboxRowStatus>;
/** The kinds a workbook lands row by row: the only kinds the inbox holds. */
export type InboxKind = InboxRowDto['kind'];
/** The row as a retry answers it: the row, and the waiting rows a race left open. */
export type RetryAnswer = z.output<typeof RetryInboxRowAnswer>;
/** A row's payload: the kind's bulk row, member by member. */
export type InboxPayload = Record<string, string>;

export type RetryBody = z.input<typeof RetryInboxRowRequest>;
export type DismissBody = z.input<typeof DismissInboxRowRequest>;

/** Retry: the row (its kind says which records it lands), the version read, and the edited row when it was edited. */
export interface RetryInput {
	id: string;
	kind: InboxKind;
	version: number;
	payload?: InboxPayload;
}

/** Dismiss: the row, the version read, and why (1 to 300 characters). */
export interface DismissInput {
	id: string;
	kind: InboxKind;
	version: number;
	reason: string;
}

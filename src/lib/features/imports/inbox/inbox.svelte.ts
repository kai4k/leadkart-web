/**
 * What an open Import inbox row can be asked to do, and what came of it: Retry as it is, Retry edited (the edit sheet's
 * submit), and Dismiss with a reason (the reason dialog's confirm). It mints each write from the row as it was read (its
 * kind and version), keeps the last failure of a plain Retry as one line for the pane (the sheet and the dialog show
 * their own), and keeps the twin row a 409 `inbox_row_duplicate` names, so the pane can open it. A stale version is read
 * again by the mutation itself (`invalidateOnError`), so a second press works.
 */
import { ConflictError, describeError } from '#lib/api/errors.ts';
import { dismissRow, retryRow } from './queries';
import type { InboxPayload, InboxRowDto, RetryInput } from './schemas';
import { retryPayload } from './view-models';

/** The pane's own lines for a failed write, by status (a known code's copy comes first: `describeError`). */
export const ROW_REFUSED = {
	failed: 'The row could not be retried. Try again.',
	forbidden: 'You cannot import this kind of record.',
	notFound: 'This row is no longer in your Import inbox.',
	conflict: 'This row changed just now. It has been read again: try again.'
} as const;

export interface InboxRowActions {
	readonly retrying: boolean;
	readonly dismissing: boolean;
	/** why the last plain Retry failed, null when it did not */
	readonly failure: string | null;
	/** the open row the last edit would have repeated (409 `inbox_row_duplicate`) */
	readonly twinId: string | null;
	retry(row: InboxRowDto): Promise<void>;
	/** rejects with the refusal, for the sheet to show (field errors on their fields) */
	retryEdited(row: InboxRowDto, values: InboxPayload): Promise<void>;
	/** rejects with the refusal, for the reason dialog to show */
	dismiss(row: InboxRowDto, reason: string): Promise<void>;
}

export function createInboxRowActions(): InboxRowActions {
	const retryMutation = retryRow();
	const dismissMutation = dismissRow();
	let failure = $state<string | null>(null);
	let twinId = $state<string | null>(null);

	/** Land the row again; a refusal that names a twin row keeps it (any other answer clears it), and is passed on. */
	async function send(vars: RetryInput): Promise<void> {
		try {
			await retryMutation.mutateAsync(vars);
			twinId = null;
		} catch (err) {
			twinId = err instanceof ConflictError ? (err.twinRowId ?? null) : null;
			throw err;
		}
	}

	return {
		get retrying() {
			return retryMutation.isPending;
		},
		get dismissing() {
			return dismissMutation.isPending;
		},
		get failure() {
			return failure;
		},
		get twinId() {
			return twinId;
		},
		async retry(row) {
			failure = null;
			try {
				await send({ id: row.id, kind: row.kind, version: row.version });
			} catch (err) {
				failure = describeError(err, { fallback: ROW_REFUSED.failed, status: lines });
			}
		},
		async retryEdited(row, values) {
			failure = null;
			await send({
				id: row.id,
				kind: row.kind,
				version: row.version,
				payload: retryPayload(row, values)
			});
		},
		async dismiss(row, reason) {
			failure = null;
			await dismissMutation.mutateAsync({
				id: row.id,
				kind: row.kind,
				version: row.version,
				reason
			});
		}
	};
}

const lines = {
	403: ROW_REFUSED.forbidden,
	404: ROW_REFUSED.notFound,
	409: ROW_REFUSED.conflict
};

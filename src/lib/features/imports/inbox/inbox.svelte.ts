/**
 * What an open Import inbox row can be asked to do, and what came of it: Retry as it is, Save and retry (the edit
 * sheet's submit: the edit first, then the retry at the version the edit made), and Dismiss with a reason (the reason
 * dialog's confirm). It mints each write from the row as it was read (its kind and version), keeps the last failure of a
 * plain Retry as one line for the pane (the sheet and the dialog show their own), keeps the twin row a 409
 * `inbox_row_duplicate` names so the pane can open it, and keeps what the retry answered, to show at once: the inbox
 * row itself changes a moment later, so the row is polled until it does (`pollRow`, at most ten seconds, until the pane
 * closes). A stale version is read again by the mutation itself (`invalidateOnError`), so a second press works. A press
 * repeated at the same version repeats its command id, so a lost answer is replayed, never landed twice.
 */
import { onDestroy } from 'svelte';
import { useQueryClient } from '@tanstack/svelte-query';
import { ConflictError, describeError } from '#lib/api/errors.ts';
import { dismissRow, editRow, pollRow, retryRow } from './queries';
import type { InboxPayload, InboxReason, InboxRowDto, RetryAnswer } from './schemas';
import { retryPayload } from './view-models';

/** The pane's own lines for a failed write, by status (a known code's copy comes first: `describeError`). */
export const ROW_REFUSED = {
	failed: 'The row could not be retried. Try again.',
	forbidden: 'You cannot import this kind of record.',
	notFound: 'This row is no longer in your Import inbox.',
	conflict: 'This row changed just now. It has been read again: try again.'
} as const;

/** What the owning module answered of a retry: where the row landed, and why not when it did not. */
export interface RetryResult {
	state: RetryAnswer['result']['state'];
	reasons: readonly InboxReason[];
}

export interface InboxRowActions {
	/** an edit or a retry is in flight */
	readonly retrying: boolean;
	/** why the last plain Retry failed, null when it did not */
	readonly failure: string | null;
	/** the open row the last edit would have repeated (409 `inbox_row_duplicate`) */
	readonly twinId: string | null;
	/** what the last retry answered (shown while the inbox catches up), null before one or after a failure */
	readonly result: RetryResult | null;
	retry(row: InboxRowDto): Promise<void>;
	/** edit, then retry at the new version; rejects with the refusal, for the sheet to show (field errors on their fields) */
	saveAndRetry(row: InboxRowDto, values: InboxPayload, typed: ReadonlySet<string>): Promise<void>;
	/** rejects with the refusal, for the reason dialog to show */
	dismiss(row: InboxRowDto, reason: string): Promise<void>;
}

export function createInboxRowActions(): InboxRowActions {
	const qc = useQueryClient();
	const editMutation = editRow();
	const retryMutation = retryRow();
	const dismissMutation = dismissRow();
	const closed = new AbortController();
	onDestroy(() => closed.abort());
	let failure = $state<string | null>(null);
	let twinId = $state<string | null>(null);
	let result = $state.raw<RetryResult | null>(null);
	// one command id per (row, version): the same press again is the same command
	const commandIds: Record<string, string> = {};
	const commandOf = (id: string, version: number): string =>
		(commandIds[`${id}:${version}`] ??= crypto.randomUUID());

	/** Land the row at `version` in its module; its answer is shown now and the inbox is polled until it follows. */
	async function land(row: Pick<InboxRowDto, 'id' | 'kind'>, version: number): Promise<void> {
		const { id, kind } = row;
		const answer = await retryMutation.mutateAsync({
			id,
			kind,
			version,
			commandId: commandOf(id, version)
		});
		result = { state: answer.result.state, reasons: answer.result.reasons ?? [] };
		void pollRow(qc, { id, kind, status: 'open', version }, closed.signal);
	}

	/** A refusal that names a twin row keeps it (any other answer clears it), and is passed on. */
	async function guarded(write: () => Promise<void>): Promise<void> {
		try {
			await write();
			twinId = null;
		} catch (err) {
			twinId = err instanceof ConflictError ? (err.twinRowId ?? null) : null;
			result = null;
			throw err;
		}
	}

	return {
		get retrying() {
			return editMutation.isPending || retryMutation.isPending;
		},
		get failure() {
			return failure;
		},
		get twinId() {
			return twinId;
		},
		get result() {
			return result;
		},
		async retry(row) {
			failure = null;
			result = null;
			try {
				await guarded(() => land(row, row.version));
			} catch (err) {
				failure = describeError(err, { fallback: ROW_REFUSED.failed, status: lines });
			}
		},
		async saveAndRetry(row, values, typed) {
			failure = null;
			result = null;
			await guarded(async () => {
				const edited = await editMutation.mutateAsync({
					id: row.id,
					kind: row.kind,
					version: row.version,
					payload: retryPayload(row, values, typed)
				});
				// the row stays open at the next version; a 204 could not read it back, but that is the next one
				await land(row, edited?.version ?? row.version + 1);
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

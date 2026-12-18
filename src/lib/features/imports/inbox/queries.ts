/**
 * TanStack Query hooks for the Import inbox: one app's rows of one status (loaded as the list scrolls), one row, and
 * the three writes. Keys live under the import root (`queryRoots.imports`), beside the import log.
 *
 * An edit and a dismissal answer the row as its GET (ADR 0074): the answer fills the row's detail (`writes`); a 204
 * reads it again. Both re-read every inbox list (a row moves between statuses) and "Complete your data" (it counts the
 * open rows, `queryRoots.completeness`). A dismissal re-reads the rows that waited for this one (their parent is gone).
 *
 * A retry goes to the module that owns the kind and answers that row's outcome, not the inbox row: the inbox changes
 * asynchronously (typically within 2 s: the module's event feeds it), so the answer is shown at once and the row is
 * polled until it changes (`pollRow`). A retry re-reads the whole import root (every inbox list and row: Go lands the
 * chain that waited below it, deeper than the waiting rows the row names, and the import log's counts move), "Complete
 * your data", and the records it may have landed (`LANDS_IN`, for the row's kind and each waiting row's).
 */
import { createQuery, type QueryClient, type QueryKey } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type {
	DismissInput,
	EditInput,
	InboxKind,
	InboxRowDto,
	InboxRowSummaryDto,
	InboxStatus,
	RetryAnswer,
	RetryInput
} from './schemas';
import { retryOutcome } from './view-models';

const root = [...queryRoots.imports, 'inbox'] as const;

export const inboxKeys = {
	all: root,
	lists: () => [...root, 'list'] as const,
	list: (kinds: readonly InboxKind[], status: InboxStatus) =>
		[...root, 'list', [...kinds], status] as const,
	rows: () => [...root, 'row'] as const,
	row: (id: string) => [...root, 'row', id] as const
};

/** The caches a kind's landed records show in, re-read once a retry lands them. */
const LANDS_IN: Readonly<Record<InboxKind, readonly QueryKey[]>> = {
	suppliers: [queryRoots.purchase],
	products: [queryRoots.inventory],
	batches: [queryRoots.inventory],
	customers: [queryRoots.crmLeads],
	customer_accounts: [queryRoots.crmLeads, queryRoots.orders, queryRoots.payments],
	opening_receivables: [queryRoots.payments],
	opening_payables: [queryRoots.purchase],
	leads: [queryRoots.crmLeads, queryRoots.tasks],
	lead_follow_ups: [queryRoots.crmLeads]
};

/** Every page of the rows of `kinds()` in `status()`, newest first. */
export function inboxList(
	kinds: () => readonly InboxKind[],
	status: () => InboxStatus,
	enabled: () => boolean = () => true
): InfiniteList<InboxRowSummaryDto> {
	return createInfiniteList<InboxRowSummaryDto>({
		read: () => ({
			queryKey: inboxKeys.list(kinds(), status()),
			queryFn: ({ cursor, signal }) =>
				api.listInboxPage({ kinds: kinds(), status: status() }, cursor, signal)
		}),
		enabled
	});
}

/** One row with the rows waiting for it. A row of another company or kind is 404: an answer, not a retry. */
export function inboxRowQuery(id: () => string) {
	return createQuery(() => {
		const rowId = id();
		return {
			queryKey: inboxKeys.row(rowId),
			queryFn: ({ signal }: { signal: AbortSignal }) => api.getInboxRow(rowId, signal),
			enabled: Boolean(rowId)
		};
	});
}

/** What a dismissal re-reads: the lists, the waiting rows it answered (all rows when it answered none), the counts. */
function reread(answer: InboxRowDto | null): QueryKey[] {
	const children = answer
		? answer.waiting_children.map((c) => inboxKeys.row(c.id))
		: [inboxKeys.rows()];
	return [inboxKeys.lists(), ...children, queryRoots.completeness];
}

/** The kinds a retry may have landed: the row's and each waiting row's. */
function landed(kind: InboxKind, row: InboxRowDto | undefined): QueryKey[] {
	const kinds = new Set([kind, ...(row?.waiting_children.map((c) => c.kind) ?? [])]);
	return [...new Set([...kinds].flatMap((k) => LANDS_IN[k]))];
}

/** What a retry re-reads once the inbox has caught up with it (and straight away, for what the answer already shows). */
const rereadAfterRetry = (kind: InboxKind, row?: InboxRowDto): QueryKey[] => [
	queryRoots.imports,
	queryRoots.completeness,
	...landed(kind, row)
];

/** Replace an open row's payload: the answer is the row, a version on. */
export function editRow() {
	return createResourceMutation<EditInput, InboxRowDto | null>({
		fn: ({ id, version, payload }) => api.editInboxRow(id, { version, payload }),
		writes: ({ id }, answer) => [[inboxKeys.row(id), answer]],
		// the edit moves nothing between statuses, but the list's line (its name) reads the payload
		invalidate: () => [inboxKeys.lists()],
		// a stale version (409) or a row closed meanwhile: the row is read again, so the next press sends the new version
		invalidateOnError: ({ id }) => [inboxKeys.row(id), inboxKeys.lists()],
		successToast: '',
		inlineErrors: true
	});
}

/** Land a row again in its owning module: the answer is the outcome, shown at once (`retryOutcome`). */
export function retryRow() {
	return createResourceMutation<RetryInput, RetryAnswer>({
		fn: ({ id, kind, version, commandId }) =>
			api.retryHeldRow(kind, { row_id: id, version }, commandId),
		invalidate: ({ id, kind }) => [inboxKeys.row(id), ...rereadAfterRetry(kind)],
		// a stale version (409) or a row closed meanwhile: the row is read again, so the next press sends the new version
		invalidateOnError: ({ id }) => [inboxKeys.row(id), inboxKeys.lists()],
		successToast: (_v, answer) => retryOutcome(answer.result).text,
		successToastVariant: (_v, answer) => (retryOutcome(answer.result).warn ? 'warning' : 'success'),
		inlineErrors: true
	});
}

/** How the inbox catches up with a write: a read every second, for at most ten. */
export const POLL = { everyMs: 1000, forMs: 10_000 } as const;

/** Waits `POLL.everyMs`, or until `signal` aborts. */
const pause = (signal?: AbortSignal) =>
	new Promise<void>((resolve) => {
		const timer = setTimeout(resolve, POLL.everyMs);
		signal?.addEventListener(
			'abort',
			() => {
				clearTimeout(timer);
				resolve();
			},
			{ once: true }
		);
	});

/**
 * After a commit that held rows the inbox fills asynchronously (Go's event feeds it, within about 2 s): read the
 * import's inbox lists and "Complete your data" every `POLL.everyMs`, for at most `POLL.forMs`, so Done's link opens a
 * list that already has the rows. Ends when `signal` aborts (the person left).
 */
export async function pollHeldRows(qc: QueryClient, signal?: AbortSignal): Promise<void> {
	for (let waited = 0; waited < POLL.forMs; waited += POLL.everyMs) {
		await pause(signal);
		if (signal?.aborted) return;
		await Promise.all(
			[queryRoots.imports, queryRoots.completeness].map((queryKey) =>
				qc.invalidateQueries({ queryKey })
			)
		);
	}
}

/**
 * After a write the inbox changes asynchronously (the module's event feeds it): read the row every `POLL.everyMs`, for
 * at most `POLL.forMs`, until it is no longer what `from` was (its status, or its version: a row still to fix is
 * refreshed with the new reasons), then re-read what the write touched. Ends quietly when the row cannot be read
 * (gone, no access) or `signal` aborts (the pane closed).
 */
export async function pollRow(
	qc: QueryClient,
	from: Pick<InboxRowDto, 'id' | 'kind' | 'status' | 'version'>,
	signal?: AbortSignal
): Promise<void> {
	for (let waited = 0; waited < POLL.forMs; waited += POLL.everyMs) {
		await pause(signal);
		if (signal?.aborted) return;
		let row: InboxRowDto;
		try {
			row = await qc.fetchQuery({
				queryKey: inboxKeys.row(from.id),
				queryFn: ({ signal: s }) => api.getInboxRow(from.id, s),
				staleTime: 0
			});
		} catch {
			return;
		}
		if (row.status !== from.status || row.version !== from.version) {
			await Promise.all(
				rereadAfterRetry(from.kind, row).map((queryKey) => qc.invalidateQueries({ queryKey }))
			);
			return;
		}
	}
}

/** Close a row for good, with the reason: the answer is the refetch. */
export function dismissRow() {
	return createResourceMutation<DismissInput, InboxRowDto | null>({
		fn: ({ id, version, reason }) => api.dismissInboxRow(id, { version, reason }),
		writes: ({ id }, answer) => [[inboxKeys.row(id), answer]],
		invalidate: (_v, answer) => reread(answer),
		invalidateOnError: ({ id }) => [inboxKeys.row(id), inboxKeys.lists()],
		successToast: 'Row dismissed',
		inlineErrors: true
	});
}

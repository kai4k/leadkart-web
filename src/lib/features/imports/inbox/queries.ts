/**
 * TanStack Query hooks for the Import inbox: one app's rows of one status (loaded as the list scrolls), one row, and
 * the two writes. Keys live under the import root (`queryRoots.imports`), beside the import log.
 *
 * Retry and Dismiss answer the row as its GET (ADR 0074): the answer fills the row's detail (`writes`); a 204 reads it
 * again. Both re-read every inbox list (a row moves between statuses) and "Complete your data" (it counts the open rows,
 * `queryRoots.completeness`). A dismissal re-reads the rows that waited for this one (their parent is gone). A retry
 * re-reads every inbox row: Go lands the whole chain that waited below it, deeper than the waiting rows its answer
 * names (only a mounted detail is fetched: the open row's, once more; the rest are marked stale). It also re-reads
 * the import log (its counts move) and the records it may have landed (`LANDS_IN`, for the row's kind and each waiting row's).
 */
import { createQuery, type QueryKey } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { importsKeys } from '../keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type {
	DismissInput,
	InboxKind,
	InboxRowDto,
	InboxRowSummaryDto,
	InboxStatus,
	RetryAnswer,
	RetryInput
} from './schemas';

const root = [...queryRoots.imports, 'inbox'] as const;

export const inboxKeys = {
	all: root,
	lists: () => [...root, 'list'] as const,
	list: (kinds: readonly InboxKind[], status: InboxStatus) =>
		[...root, 'list', [...kinds], status] as const,
	rows: () => [...root, 'row'] as const,
	row: (id: string) => [...root, 'row', id] as const
};

/** The import log's reads: a landed row moves its import's counts. */
const IMPORT_LOG: readonly QueryKey[] = [importsKeys.lists(), importsKeys.details()];

/** The caches a kind's landed records show in, re-read once a retry lands them. */
const LANDS_IN: Readonly<Record<InboxKind, readonly QueryKey[]>> = {
	suppliers: [queryRoots.purchase],
	products: [queryRoots.inventory],
	batches: [queryRoots.inventory],
	customer_accounts: [queryRoots.crmLeads, queryRoots.orders, queryRoots.payments],
	opening_bills: [queryRoots.payments, queryRoots.purchase]
};

/** Every page of the rows of `kinds()` in `status()`, newest first. */
export function inboxList(
	kinds: () => readonly InboxKind[],
	status: () => InboxStatus,
	enabled: () => boolean = () => true
): InfiniteList<InboxRowSummaryDto> {
	return createInfiniteList<InboxRowSummaryDto>({
		queryKey: () => inboxKeys.list(kinds(), status()),
		queryFn: ({ cursor, signal }) =>
			api.listInboxPage({ kinds: kinds(), status: status() }, cursor, signal),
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
function landed(kind: InboxKind, answer: InboxRowDto | null): QueryKey[] {
	const kinds = new Set([kind, ...(answer?.waiting_children.map((c) => c.kind) ?? [])]);
	return [...new Set([...kinds].flatMap((k) => LANDS_IN[k]))];
}

const leftOpen = (n: number): string =>
	n === 1
		? 'Imported. 1 waiting row is still open: retry it'
		: `Imported. ${n} waiting rows are still open: retry them`;

/** What a retry says: it landed (with the rows that waited for it), or it is still to fix and why is on the row. */
function retryToast(answer: RetryAnswer | null): { text: string; warn: boolean } {
	if (!answer) return { text: 'Retried', warn: false };
	if (answer.status === 'open') return { text: 'Still to fix: see why below', warn: true };
	const open = answer.children_left_open?.length ?? 0;
	if (open > 0) return { text: leftOpen(open), warn: true };
	const withIt = answer.waiting_children.filter((c) => c.status === 'resolved').length;
	return {
		text:
			withIt === 0
				? 'Imported'
				: `Imported, with ${withIt === 1 ? '1 row' : `${withIt} rows`} that waited for it`,
		warn: false
	};
}

/** Land a row again (edited first when `payload` is given): the answer is the refetch. */
export function retryRow() {
	return createResourceMutation<RetryInput, RetryAnswer | null>({
		fn: ({ id, version, payload }) =>
			api.retryInboxRow(id, payload === undefined ? { version } : { version, payload }),
		writes: ({ id }, answer) => [[inboxKeys.row(id), answer]],
		// every row: the chain Go landed below this one is deeper than the waiting rows the answer names
		invalidate: ({ kind }, answer) => [
			inboxKeys.lists(),
			inboxKeys.rows(),
			queryRoots.completeness,
			...IMPORT_LOG,
			...landed(kind, answer)
		],
		// a stale version (409) or a row closed meanwhile: the row is read again, so the next press sends the new version
		invalidateOnError: ({ id }) => [inboxKeys.row(id), inboxKeys.lists()],
		successToast: (_v, answer) => retryToast(answer).text,
		successToastVariant: (_v, answer) => (retryToast(answer).warn ? 'warning' : 'success'),
		inlineErrors: true
	});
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

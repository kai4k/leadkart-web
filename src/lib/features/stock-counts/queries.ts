import { createQuery } from '@tanstack/svelte-query';
import type { LoadTransport } from '#lib/api/bff-client.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type { StockCount } from './schemas';

const keys = {
	lists: () => [...queryRoots.stockCounts, 'list'] as const,
	detail: (id: string) => [...queryRoots.stockCounts, 'detail', id] as const
};

/** The list's key and page read (the list, and the first screen a load reads). */
export const stockCountsRead = (via?: LoadTransport) => ({
	queryKey: keys.lists(),
	queryFn: ({ cursor, signal }: { cursor: string | undefined; signal: AbortSignal }) =>
		api.listStockCounts({ cursor }, signal, via)
});

export const stockCountList = (): InfiniteList<StockCount> =>
	createInfiniteList<StockCount>({ read: () => stockCountsRead() });

export function stockCountDetailQuery(getId: () => string) {
	return createQuery(() => ({
		queryKey: keys.detail(getId()),
		queryFn: ({ signal }) => api.getStockCount(getId(), signal),
		enabled: Boolean(getId())
	}));
}

export const startStockCountMutation = () =>
	createResourceMutation({
		fn: () => api.startStockCount(),
		invalidate: () => [keys.lists()],
		successToast: 'Count started'
	});

/** A change writes the answered count and re-reads the list; an approval also moves stock. */
function change<V extends { id: string }>(
	fn: (v: V) => Promise<StockCount | null>,
	successToast?: string,
	movesStock = false
) {
	return createResourceMutation({
		fn,
		writes: (v: V, count) => [[keys.detail(v.id), count]],
		invalidate: () =>
			movesStock ? [keys.lists(), queryRoots.inventory, queryRoots.home] : [keys.lists()],
		// a refusal is an answer about the count (decided by someone else, the stock changed meanwhile)
		invalidateOnError: (v: V) => [keys.detail(v.id), keys.lists()],
		successToast,
		inlineErrors: true
	});
}

export const enterStockCountMutation = () =>
	change((v: { id: string; batchId: string; counted: number }) =>
		api.enterStockCount(v.id, v.batchId, v.counted)
	);

export const submitStockCountMutation = () =>
	change(
		(v: { id: string; commandId: string }) => api.stepStockCount(v.id, 'submissions', v.commandId),
		'Sent for approval'
	);

export const approveStockCountMutation = () =>
	change(
		(v: { id: string; commandId: string }) => api.stepStockCount(v.id, 'approve', v.commandId),
		'Approved; the stock is updated',
		true
	);

export const cancelStockCountMutation = () =>
	change(
		(v: { id: string; commandId: string }) => api.stepStockCount(v.id, 'cancel', v.commandId),
		'Count cancelled'
	);

export const returnStockCountMutation = () =>
	change(
		(v: { id: string; reason: string }) => api.returnStockCount(v.id, v.reason),
		'Sent back for a recount'
	);

export const reverseStockCountMutation = () =>
	createResourceMutation({
		fn: (v: { id: string; reason: string; commandId: string }) =>
			api.reverseStockCount(v.id, v.reason, v.commandId),
		invalidate: (v) => [keys.detail(v.id), keys.lists(), queryRoots.stockChanges],
		successToast: 'Reversal sent for approval',
		inlineErrors: true
	});

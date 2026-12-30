import { createQuery } from '@tanstack/svelte-query';
import type { LoadTransport } from '#lib/api/bff-client.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type { StockChange, StockChangeBox } from './schemas';

const keys = {
	lists: () => [...queryRoots.stockChanges, 'list'] as const,
	list: (box: StockChangeBox) => [...keys.lists(), box] as const,
	detail: (id: string) => [...queryRoots.stockChanges, 'detail', id] as const
};

/** One box's list read: its key and its page read (the list, and the first screen a load reads). */
export const stockChangesRead = (box: StockChangeBox, via?: LoadTransport) => ({
	queryKey: keys.list(box),
	queryFn: ({ cursor, signal }: { cursor: string | undefined; signal: AbortSignal }) =>
		api.listStockChanges({ box, cursor }, signal, via)
});

export function stockChangeList(
	getBox: () => StockChangeBox,
	/** holds the list back while another section of the Approvals app is the open one */
	enabled: () => boolean = () => true
): InfiniteList<StockChange> {
	return createInfiniteList<StockChange>({ read: () => stockChangesRead(getBox()), enabled });
}

export function stockChangeDetailQuery(getId: () => string) {
	return createQuery(() => ({
		queryKey: keys.detail(getId()),
		queryFn: ({ signal }) => api.getStockChange(getId(), signal),
		enabled: Boolean(getId())
	}));
}

/** A decision writes the answered request, re-reads every list and, since an approval moves stock, the stock. */
function decision<V extends { id: string }>(
	fn: (v: V) => Promise<StockChange | null>,
	successToast: string
) {
	return createResourceMutation({
		fn,
		writes: (v: V, change) => [[keys.detail(v.id), change]],
		invalidate: () => [keys.lists(), queryRoots.inventory, queryRoots.home],
		// a refusal is an answer about the request (decided by someone else, the stock changed meanwhile)
		invalidateOnError: (v: V) => [keys.detail(v.id), keys.lists()],
		successToast,
		inlineErrors: true
	});
}

export const approveStockChangeMutation = () =>
	decision(
		(v: { id: string; commandId: string }) => api.approveStockChange(v.id, v.commandId),
		'Approved; the stock is updated'
	);

export const rejectStockChangeMutation = () =>
	decision(
		(v: { id: string; reason: string }) => api.rejectStockChange(v.id, v.reason),
		'Request rejected'
	);

export const cancelStockChangeMutation = () =>
	decision((v: { id: string }) => api.cancelStockChange(v.id), 'Request withdrawn');

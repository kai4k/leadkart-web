/**
 * Gateway for stock change requests: a write-off or a count adjustment one person asks for and another decides.
 * Asking is inventory's (`features/inventory`, the Move stock dialog); this reads and decides them.
 */
import { commandHeader } from '#lib/api/command-header.ts';
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	listStockChangesSchema,
	stockChangeSchema,
	type StockChange,
	type StockChangeBox
} from './schemas';

const BASE = '/v1/inventory/adjustment-requests';

export async function listStockChanges(
	params: { box: StockChangeBox } & CursorParams,
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<StockChange>> {
	return toPage(
		await api.get(BASE, listStockChangesSchema, {
			query: { box: params.box, ...cursorQuery(params) },
			signal,
			via
		}),
		'items'
	);
}

export const getStockChange = (id: string, signal?: AbortSignal): Promise<StockChange> =>
	api.get(`${BASE}/${seg(id)}`, stockChangeSchema, { signal });

/** Approve: the stock moves now, so Go may refuse (409 `insufficient_stock`, the batch changed since). */
export const approveStockChange = (id: string, commandId: string): Promise<StockChange | null> =>
	api.postResource(`${BASE}/${seg(id)}/approve`, {}, stockChangeSchema, {
		headers: commandHeader(commandId)
	});

export const rejectStockChange = (id: string, reason: string): Promise<StockChange | null> =>
	api.postResource(`${BASE}/${seg(id)}/reject`, { reason }, stockChangeSchema);

/** The requester withdraws their own pending request. */
export const cancelStockChange = (id: string): Promise<StockChange | null> =>
	api.postResource(`${BASE}/${seg(id)}/cancel`, {}, stockChangeSchema);

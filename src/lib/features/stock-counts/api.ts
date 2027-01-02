/**
 * Gateway for stock counts: what is on the shelf is typed in batch by batch, and a second person approves it, which
 * is when the stock changes to match.
 */
import { commandHeader } from '#lib/api/command-header.ts';
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	createdStockCountSchema,
	listStockCountsSchema,
	reverseStockCountSchema,
	stockCountSchema,
	type StockCount
} from './schemas';

const BASE = '/v1/inventory/stock-counts';
const one = (id: string) => `${BASE}/${seg(id)}`;

export async function listStockCounts(
	params: CursorParams,
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<StockCount>> {
	return toPage(
		await api.get(BASE, listStockCountsSchema, { query: cursorQuery(params), signal, via }),
		'items'
	);
}

export const getStockCount = (id: string, signal?: AbortSignal): Promise<StockCount> =>
	api.get(one(id), stockCountSchema, { signal });

/** Starts a count of every batch; 409 `count_in_progress` while another is open. */
export const startStockCount = (): Promise<{ id: string } | null> =>
	api.postResource(BASE, {}, createdStockCountSchema);

export const enterStockCount = (
	id: string,
	batchId: string,
	counted: number
): Promise<StockCount | null> =>
	api.putResource(
		`${one(id)}/lines`,
		{ lines: [{ batch_id: batchId, counted }] },
		stockCountSchema
	);

export type StockCountStep = 'submissions' | 'approve' | 'cancel';

export const stepStockCount = (
	id: string,
	step: StockCountStep,
	commandId: string
): Promise<StockCount | null> =>
	api.postResource(`${one(id)}/${step}`, {}, stockCountSchema, {
		headers: commandHeader(commandId)
	});

/** Sends a submitted count back to be recounted. */
export const returnStockCount = (id: string, reason: string): Promise<StockCount | null> =>
	api.postResource(`${one(id)}/reject`, { reason }, stockCountSchema);

/** Asks to take back everything an approved count posted: one request per line, approved like any stock change. */
export const reverseStockCount = (id: string, reason: string, commandId: string) =>
	api.postJson(`${one(id)}/reversals`, { reason }, reverseStockCountSchema, {
		headers: commandHeader(commandId)
	});

/**
 * Gateway for the company side of the marketplace (`/v1/marketplace/*`, `/v1/lead-wallet`; BFF_API_CHANGES 5au-5aw).
 *
 * Components never fetch: they go through `queries.ts`. Every answer is parsed here against the contract (stripping
 * what it does not name). A purchase request answers the PENDING purchase (the saga finishes in Go's worker): the
 * caller watches it with `getPurchase` (`purchase-watch.svelte.ts`).
 */
import { commandHeader } from '#lib/api/command-header.ts';
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	browseResponseSchema,
	checkoutResponseSchema,
	listPurchasesResponseSchema,
	listWalletEntriesResponseSchema,
	marketplaceLeadDetailSchema,
	purchaseSchema,
	walletSchema,
	type BrowseParams,
	type CheckoutBody,
	type CheckoutLine,
	type MarketplaceLead,
	type MarketplaceLeadDetail,
	type Purchase,
	type PurchaseListParams,
	type RequestPurchaseBody,
	type Wallet,
	type WalletEntry,
	type WalletEntryParams
} from './schemas';

/** What a browse page carries beside its cards: why buying is refused today (`account_block`; null when nothing blocks). */
export interface BrowseMeta {
	block: string | null;
}
export type BrowsePage = Page<MarketplaceLead, BrowseMeta>;

/** `GET /marketplace/leads`: Go's filter names, each multi-value one as repeated params. */
export async function browseLeads(
	{ cursor, page_size, ...filters }: BrowseParams & CursorParams = {},
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<BrowsePage> {
	const res = await api.get('/v1/marketplace/leads', browseResponseSchema, {
		query: { ...filters, ...cursorQuery({ cursor, page_size }) },
		signal,
		via
	});
	return { ...toPage(res, 'items'), meta: { block: res.account_block } };
}

/** A lead the company may not see (unlisted, or sold out and not theirs) is 404 `lead_not_found`. */
export function getLead(
	id: string,
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<MarketplaceLeadDetail> {
	return api.get(`/v1/marketplace/leads/${seg(id)}`, marketplaceLeadDetailSchema, { signal, via });
}

/** What a purchase request answers: the purchase's id, and the purchase itself when the caller may read it. */
export interface PurchaseRequested {
	id: string;
	purchase: Purchase | null;
}

/**
 * `POST /marketplace/purchases`: takes a slot and answers `201` with the purchase PENDING (a body that carries more
 * than its id when the caller may read purchases), `409` with why not (`already_owned`, `lead_sold_out`,
 * `allowance_exhausted`, ...). The caller watches the purchase until it is `confirmed` or `failed`. `commandId` names the intent: the same
 * request sent again after a lost answer carries the same id, and Go replays the 201 (24 h).
 */
export async function requestPurchase(
	body: RequestPurchaseBody,
	commandId: string
): Promise<PurchaseRequested> {
	const answer = await api.createResource('/v1/marketplace/purchases', body, purchaseSchema, {
		headers: { 'X-Command-Id': commandId }
	});
	if (answer === null) throw new TypeError('POST /v1/marketplace/purchases answered no purchase');
	return 'state' in answer
		? { id: answer.id, purchase: answer }
		: { id: answer.id, purchase: null };
}

/**
 * `POST /marketplace/checkouts`: the whole cart in one command, one result per line in the order sent. A refusal of the
 * account or of the chosen member refuses the whole cart with nothing written. The same `commandId` sent again after a
 * lost answer is replayed, so nothing is bought twice.
 */
export async function checkout(body: CheckoutBody, commandId: string): Promise<CheckoutLine[]> {
	const answer = await api.postJson('/v1/marketplace/checkouts', body, checkoutResponseSchema, {
		headers: { 'X-Command-Id': commandId },
		resendSafe: true
	});
	return answer.lines;
}

export function getPurchase(
	id: string,
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Purchase> {
	return api.get(`/v1/marketplace/purchases/${seg(id)}`, purchaseSchema, { signal, via });
}

/** `POST /marketplace/purchases/{id}/retry`: "Try again" for a stalled purchase, or one not yet linked into the CRM. */
export function retryPurchase(id: string, commandId: string): Promise<Purchase> {
	return api.postJson(`/v1/marketplace/purchases/${seg(id)}/retry`, {}, purchaseSchema, {
		headers: commandHeader(commandId)
	});
}

/** The company's purchases (every member's), newest first unless `sort` says otherwise. */
export async function listPurchases(
	{ cursor, page_size, ...filters }: PurchaseListParams & CursorParams = {},
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<Purchase>> {
	return toPage(
		await api.get('/v1/marketplace/purchases', listPurchasesResponseSchema, {
			query: { ...filters, ...cursorQuery({ cursor, page_size }) },
			signal,
			via
		}),
		'items'
	);
}

export function getWallet(signal?: AbortSignal, via?: LoadTransport): Promise<Wallet> {
	return api.get('/v1/lead-wallet', walletSchema, { signal, via });
}

/** The statement: complimentary uses and charges, newest first. A declined request is never a line. */
export async function listWalletEntries(
	{ cursor, page_size, ...filters }: WalletEntryParams & CursorParams = {},
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<WalletEntry>> {
	return toPage(
		await api.get('/v1/lead-wallet/entries', listWalletEntriesResponseSchema, {
			query: { ...filters, ...cursorQuery({ cursor, page_size }) },
			signal,
			via
		}),
		'items'
	);
}

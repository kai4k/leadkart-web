import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	BrowseMarketplaceResponse,
	LeadWalletResponse,
	ListPurchasesResponse,
	MarketplaceLeadDto,
	PurchaseDto
} from '#lib/api/generated/openapi-zod.ts';
import {
	browseLeads,
	checkout,
	getWallet,
	listPurchases,
	requestPurchase
} from '#lib/features/marketplace/api.ts';
import {
	MARKETPLACE_BROWSE_SORT,
	PURCHASES_SORT,
	WALLET_ENTRIES_SORT
} from '#lib/features/marketplace/list-config.ts';
import { codeCopy, goCodeKey } from '#lib/api/code-copy.ts';
import { fake } from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const stub = (...answers: Response[]) => {
	const f = vi.fn();
	for (const a of answers) f.mockImplementationOnce(() => Promise.resolve(a));
	vi.stubGlobal('fetch', f);
	return f;
};

describe('browseLeads', () => {
	it('sends multi-select filters as repeated params, slots_min and the sort, and answers the block once', async () => {
		const f = stub(
			json(
				fake(BrowseMarketplaceResponse, {
					items: [fake(MarketplaceLeadDto)],
					has_more: false,
					account_block: 'daily_cap_reached'
				})
			)
		);
		const page = await browseLeads({
			state: ['Maharashtra', 'Gujarat'],
			tier: ['premium'],
			exclusive: true,
			slots_min: 2,
			price_max: 75000,
			sort: 'price:asc'
		});
		const url = new URL(String(f.mock.calls[0]![0]), 'http://x');
		expect(url.pathname).toBe('/api/v1/marketplace/leads');
		expect(url.searchParams.getAll('state')).toEqual(['Maharashtra', 'Gujarat']);
		expect(url.searchParams.getAll('tier')).toEqual(['premium']);
		expect(url.searchParams.get('exclusive')).toBe('true');
		expect(url.searchParams.get('slots_min')).toBe('2');
		expect(url.searchParams.get('price_max')).toBe('75000');
		expect(url.searchParams.get('sort')).toBe('price:asc');
		expect(page.items).toHaveLength(1);
		expect(page.meta).toEqual({ block: 'daily_cap_reached' });
	});
});

describe('requestPurchase', () => {
	const id = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
	const CMD = '5b0c3f7e-6d0a-4c53-8d57-5f5b1c1c0001';

	it('sends the command id Go replays a lost answer by', async () => {
		const f = stub(json(fake(PurchaseDto, { id, state: 'pending' }), 201));
		await requestPurchase({ lead_id: id }, CMD);
		expect(new Headers(f.mock.calls[0]![1].headers).get('X-Command-Id')).toBe(CMD);
	});

	it('POSTs the lead and answers the pending purchase', async () => {
		const f = stub(json(fake(PurchaseDto, { id, state: 'pending' }), 201));
		const r = await requestPurchase({ lead_id: id }, CMD);
		expect(f.mock.calls[0]![0]).toBe('/api/v1/marketplace/purchases');
		expect(f.mock.calls[0]![1].method).toBe('POST');
		expect(JSON.parse(f.mock.calls[0]![1].body)).toEqual({ lead_id: id });
		expect(r).toMatchObject({ id, purchase: { state: 'pending' } });
	});

	it('a caller who may not read purchases gets the id alone', async () => {
		stub(json({ id }, 201));
		await expect(requestPurchase({ lead_id: id }, CMD)).resolves.toEqual({ id, purchase: null });
	});

	it('a refusal is typed by its code, never its message', async () => {
		stub(json({ error: 'already_owned', message: 'whatever' }, 409));
		await expect(requestPurchase({ lead_id: id }, CMD)).rejects.toMatchObject({
			code: 'already_owned'
		});
	});
});

describe('the other reads', () => {
	it('lists purchases and reads the wallet from their own paths', async () => {
		const f = stub(
			json(fake(ListPurchasesResponse, { items: [fake(PurchaseDto)], has_more: false })),
			json(fake(LeadWalletResponse))
		);
		await listPurchases({ state: ['failed'], sort: 'purchased_at:asc' });
		await getWallet();
		expect(String(f.mock.calls[0]![0])).toMatch(
			/^\/api\/v1\/marketplace\/purchases\?(state=failed&sort=purchased_at%3Aasc|sort=purchased_at%3Aasc&state=failed)/
		);
		expect(f.mock.calls[1]![0]).toBe('/api/v1/lead-wallet');
	});
});

describe('checkout', () => {
	it('posts the whole cart once under its command id and reads one result per line', async () => {
		const [lead, purchase] = [crypto.randomUUID(), crypto.randomUUID()];
		const f = stub(
			json({ lines: [{ lead_id: lead, result: 'requested', purchase_id: purchase, extra: 1 }] })
		);
		const lines = await checkout({ lead_ids: ['a'], assign_to_membership_id: 'm' }, 'cmd-1');
		expect(lines).toEqual([{ lead_id: lead, result: 'requested', purchase_id: purchase }]);
		const [url, init] = f.mock.calls[0] as [string, RequestInit];
		expect(url).toBe('/api/v1/marketplace/checkouts');
		expect(init.method).toBe('POST');
		expect(new Headers(init.headers).get('X-Command-Id')).toBe('cmd-1');
		expect(JSON.parse(String(init.body))).toEqual({
			lead_ids: ['a'],
			assign_to_membership_id: 'm'
		});
	});
});

describe('the sorts are exactly what Go offers', () => {
	it('the browse sort spec offers exactly Go five sorts', () => {
		expect(MARKETPLACE_BROWSE_SORT.options.map((o) => o.value)).toEqual([
			'last_verified_at:desc',
			'price:asc',
			'price:desc',
			'slots:desc',
			'order_value:desc'
		]);
		expect(MARKETPLACE_BROWSE_SORT.options[0]!.label).toBe('Newest');
	});
	it('purchases and the statement', () => {
		expect(PURCHASES_SORT.options.map((o) => o.value)).toEqual([
			'purchased_at:desc',
			'purchased_at:asc'
		]);
		expect(WALLET_ENTRIES_SORT.options.map((o) => o.value)).toEqual(['at:desc', 'at:asc']);
	});
});

describe('every marketplace code has a sentence', () => {
	it.each([
		'lead_not_found',
		'assign_not_allowed',
		'assignee_not_eligible',
		'lead_sold_out',
		'already_owned',
		'purchase_pending',
		'allowance_exhausted',
		'daily_cap_reached',
		'entitlement_ended',
		'paid_mode_unavailable',
		'purchase_not_found',
		'not_pending',
		'tenant_scope_not_supported',
		'impersonation_not_allowed',
		'invalid_sort',
		'sort_not_offered',
		'invalid_filter',
		'too_many_values',
		'invalid_cursor'
	])('%s', (code) => {
		expect(goCodeKey(code), code).toBeTypeOf('string');
	});
	void codeCopy;
});

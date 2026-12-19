import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { TEST_MEMBERSHIP_ID } from './helpers/fake-jwt';
import { SCREEN_SAMPLES } from './helpers/screens';
import { fake, type Overrides } from '../support/fake/playwright.ts';
import {
	LeadWalletResponse,
	MarketplaceLeadDetailDto,
	LeadWalletEntryDto,
	MarketplaceLeadDto,
	CheckoutLineDto,
	PurchaseDto,
	QuoteDto
} from '../../src/lib/api/generated/openapi-zod.ts';

/**
 * The Marketplace storefront (/marketplace/browse/{id?}): Go's keyset page of masked cards, filters and sort on the
 * request, the allowance banner, the lead beside the list. Fixtures are Go contract answers.
 */

const U = (n: number) => `00000000-0000-4000-8000-0000000007${String(n).padStart(2, '0')}`;
const BROWSE = ['marketplace.leads.browse', 'marketplace.wallet.read'];
const FREE = fake(
	QuoteDto,
	{ pricing_mode: 'complimentary', amount_paisa: 0, list_price_paisa: 25000 },
	{ seed: 1 }
);

const lead = (n: number, over: Overrides<typeof MarketplaceLeadDto> = {}) =>
	fake(MarketplaceLeadDto, {
		id: U(n),
		masked_name: `R*** P*** ${n}`,
		tier: 'priority',
		exclusive: false,
		buyers: 1,
		sale_limit: 4,
		slots_left: 3,
		quote: FREE,
		...over
	});
const page2 = (n: number, sort = 'last_verified_at:desc') => ({
	items: Array.from({ length: n }, (_, i) => lead(i + 1)),
	has_more: false,
	sort,
	account_block: null
});
const wallet = (over: Overrides<typeof LeadWalletResponse> = {}) =>
	fake(LeadWalletResponse, {
		mode: 'complimentary',
		allowance_total: 50,
		allowance_used: 12,
		allowance_left: 38,
		ends_on: '2027-03-31',
		daily_cap: null,
		block: null,
		...over
	});
const walletMock = (over: Overrides<typeof LeadWalletResponse> = {}) => ({
	method: 'GET' as const,
	path: '/api/v1/lead-wallet',
	status: 200,
	body: wallet(over)
});
const detail = (n: number) =>
	fake(MarketplaceLeadDetailDto, {
		...lead(n),
		owned: false,
		purchase: null,
		verification_calls: [],
		public_note: 'Wants PCD for Pune'
	});

async function open(page: Page, path: string, permissions = BROWSE) {
	await signInAsTier(page, { tier: 'tenant-user', permissions });
	await page.goto(path);
	await page.waitForSelector('html[data-hydrated="true"]');
}

test.describe('Marketplace: the storefront', () => {
	test('lists the cards, shows the allowance and opens a lead beside the list', async ({
		page
	}) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/marketplace/leads', status: 200, body: page2(2) },
			{ method: 'GET', path: `/api/v1/marketplace/leads/${U(1)}`, status: 200, body: detail(1) },
			walletMock()
		]);
		await open(page, '/marketplace');
		await expect(page).toHaveURL(/\/marketplace\/browse$/);
		const list = page.getByTestId('marketplace-list');
		await expect(list.getByText('R*** P*** 2')).toBeVisible();
		await expect(list.getByTestId('lead-quote').first()).toHaveText('Free during pilot');
		await expect(page.getByTestId('allowance-banner')).toContainText('38 of 50 left');
		await list.getByRole('link', { name: /R\*\*\* P\*\*\* 1/ }).click();
		await expect(page).toHaveURL(new RegExp(`/marketplace/browse/${U(1)}$`));
		await expect(page.getByTestId('lead-title')).toHaveText('R*** P*** 1');
		await expect(page.getByTestId('quote-breakdown')).toBeVisible();
		await expect(list.getByText('R*** P*** 2')).toBeVisible();
	});

	test('a filter and a sort go to Go and the URL', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/marketplace/leads', status: 200, body: page2(1) },
			walletMock()
		]);
		await open(page, '/marketplace/browse?tier=premium&sort=price:asc');
		await expect(page.getByTestId('marketplace-list').getByText('R*** P*** 1')).toBeVisible();
		const calls = await listMockCalls();
		const call = calls.find((c) => c.path === '/api/v1/marketplace/leads');
		expect(call?.query).toContain('tier=premium');
		expect(call?.query).toMatch(/sort=price(:|%3A)asc/);
	});

	test('a blocked account still quotes free and says why', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/marketplace/leads',
				status: 200,
				body: { ...page2(1), account_block: 'allowance_exhausted' }
			},
			walletMock({ block: 'allowance_exhausted', allowance_left: 0, allowance_used: 50 })
		]);
		await open(page, '/marketplace/browse');
		await expect(page.getByTestId('allowance-banner')).toContainText('Free during pilot');
		await expect(page.getByTestId('allowance-banner')).toContainText(/used|allowance/i);
		await expect(page.getByTestId('marketplace-list').getByTestId('lead-quote').first()).toHaveText(
			'Free during pilot'
		);
	});

	test('no leads says so', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/marketplace/leads', status: 200, body: page2(0) },
			walletMock()
		]);
		await open(page, '/marketplace/browse');
		await expect(page.getByText('No leads on sale right now')).toBeVisible();
	});

	test('a view the caller may not read is not offered', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/marketplace/leads', status: 200, body: page2(1) }
		]);
		await open(page, '/marketplace/browse', ['marketplace.leads.browse']);
		const nav = page.getByRole('navigation', { name: 'Marketplace views' });
		await expect(nav.getByRole('link', { name: 'Browse' })).toBeVisible();
		await expect(nav.getByRole('link', { name: 'Wallet' })).toHaveCount(0);
		await expect(nav.getByRole('link', { name: 'My purchases' })).toHaveCount(0);
	});
});

test.describe('Marketplace: the screen fits', () => {
	for (const screen of SCREEN_SAMPLES) {
		test(`${screen.name}: ${screen.promise}`, async ({ page }) => {
			await registerMocks([
				{ method: 'GET', path: '/api/v1/marketplace/leads', status: 200, body: page2(12) },
				{ method: 'GET', path: `/api/v1/marketplace/leads/${U(1)}`, status: 200, body: detail(1) },
				walletMock()
			]);
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await open(page, `/marketplace/browse/${U(1)}`);
			await screen.expectScreen(page, page.getByTestId('lead-title'));
		});
	}
});

test.describe('Marketplace: buy', () => {
	const BUYER = [
		...BROWSE,
		'marketplace.leads.purchase',
		'marketplace.purchases.read',
		'crm.leads.read'
	];
	const CRM_LEAD = U(90);
	const purchase = (over: Overrides<typeof PurchaseDto> = {}) =>
		fake(PurchaseDto, { id: U(50), lead_id: U(1), failure_code: null, ...over });
	const base = () => [
		{ method: 'GET' as const, path: '/api/v1/marketplace/leads', status: 200, body: page2(2) },
		{
			method: 'GET' as const,
			path: `/api/v1/marketplace/leads/${U(1)}`,
			status: 200,
			body: detail(1)
		},
		walletMock()
	];

	test('Buy asks, shows Confirming, then Open in Leads once the CRM lead is linked', async ({
		page
	}) => {
		await registerMocks([
			...base(),
			{
				method: 'GET',
				path: `/api/v1/marketplace/purchases/${U(50)}`,
				status: 200,
				body: purchase({ state: 'confirmed', crm_lead_id: CRM_LEAD })
			},
			{
				method: 'POST',
				path: '/api/v1/marketplace/purchases',
				status: 201,
				body: purchase({ state: 'pending', crm_lead_id: null })
			}
		]);
		await open(page, `/marketplace/browse/${U(1)}`, BUYER);
		await page.getByTestId('buy-button').click();
		await expect(page.getByTestId('buy-dialog')).toContainText('A purchase is final');
		await page.getByRole('button', { name: 'Buy for free' }).click();
		await expect(page.getByTestId('purchase-status')).toContainText(/Confirming|Bought/);
		await expect(page.getByTestId('purchase-status')).toContainText('Bought', { timeout: 8000 });
		await expect(page.getByRole('link', { name: 'Open in Leads' })).toHaveAttribute(
			'href',
			`/leads/all/${CRM_LEAD}`
		);
		await expect(page.getByTestId('buy-button')).toHaveCount(0);
	});

	test('a sold-out refusal says why and leaves Buy in place', async ({ page }) => {
		await registerMocks([
			...base(),
			{
				method: 'POST',
				path: '/api/v1/marketplace/purchases',
				status: 409,
				body: { error: 'lead_sold_out', message: 'raw' }
			}
		]);
		await open(page, `/marketplace/browse/${U(1)}`, BUYER);
		await page.getByTestId('buy-button').click();
		await page.getByRole('button', { name: 'Buy for free' }).click();
		await expect(page.getByTestId('purchase-status')).toContainText(/sold|slots|taken/i);
		await expect(page.getByTestId('buy-button')).toBeEnabled();
	});

	test('a lost answer reads Confirming, never a refusal, and Buy cannot be pressed again', async ({
		page
	}) => {
		await registerMocks([
			...base(),
			{
				method: 'POST',
				path: '/api/v1/marketplace/purchases',
				status: 409,
				body: { error: 'purchase_pending', message: 'raw' }
			}
		]);
		await open(page, `/marketplace/browse/${U(1)}`, BUYER);
		await page.getByTestId('buy-button').click();
		await page.getByRole('button', { name: 'Buy for free' }).click();
		await expect(page.getByTestId('purchase-status')).toContainText('Confirming');
		await expect(page.getByTestId('buy-button')).toBeDisabled();
	});

	test('Buy is not offered without the permission', async ({ page }) => {
		await registerMocks(base());
		await open(page, `/marketplace/browse/${U(1)}`, BROWSE);
		await expect(page.getByTestId('lead-title')).toBeVisible();
		await expect(page.getByTestId('buy-button')).toHaveCount(0);
	});

	test('an exhausted allowance turns Buy off with the sentence', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/marketplace/leads',
				status: 200,
				body: { ...page2(2), account_block: 'allowance_exhausted' }
			},
			{ method: 'GET', path: `/api/v1/marketplace/leads/${U(1)}`, status: 200, body: detail(1) },
			walletMock({ block: 'allowance_exhausted', allowance_left: 0, allowance_used: 50 })
		]);
		await open(page, `/marketplace/browse/${U(1)}`, BUYER);
		await expect(page.getByTestId('buy-button')).toBeDisabled();
		await expect(page.getByTestId('buy-block')).not.toBeEmpty();
	});

	test('paid mode shows the exact price; Go decides whether Buy is open', async ({ page }) => {
		const paid = fake(QuoteDto, {
			pricing_mode: 'paid',
			amount_paisa: 25000,
			list_price_paisa: 25000
		});
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/marketplace/leads',
				status: 200,
				body: { ...page2(1), items: [lead(1, { quote: paid })] }
			},
			{
				method: 'GET',
				path: `/api/v1/marketplace/leads/${U(1)}`,
				status: 200,
				body: { ...detail(1), quote: paid }
			},
			walletMock({ mode: 'paid', block: 'paid_mode_unavailable', allowance_total: null })
		]);
		await open(page, `/marketplace/browse/${U(1)}`, BUYER);
		await expect(page.getByTestId('marketplace-list')).toContainText('₹250');
		await expect(page.getByTestId('buy-button')).toBeDisabled();
		await expect(page.getByTestId('buy-block')).toContainText('not open yet');
	});

	test('paid mode never blocks by itself: with no block from Go, Buy stays open', async ({
		page
	}) => {
		const paid = fake(QuoteDto, {
			pricing_mode: 'paid',
			amount_paisa: 49950,
			list_price_paisa: 49950
		});
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/marketplace/leads',
				status: 200,
				body: { ...page2(1), items: [lead(1, { quote: paid })] }
			},
			{
				method: 'GET',
				path: `/api/v1/marketplace/leads/${U(1)}`,
				status: 200,
				body: { ...detail(1), quote: paid }
			},
			walletMock({ mode: 'paid', block: null, allowance_total: null })
		]);
		await open(page, `/marketplace/browse/${U(1)}`, BUYER);
		await expect(page.getByTestId('marketplace-list')).toContainText('₹499.50');
		await expect(page.getByTestId('buy-button')).toBeEnabled();
	});
});

test.describe('Marketplace: my purchases', () => {
	const READ = ['marketplace.purchases.read', 'marketplace.leads.browse', 'crm.leads.read'];
	const OTHER = '00000000-0000-4000-8000-000000000b02';
	const fakeBought = (n: number, over: Overrides<typeof PurchaseDto> = {}) =>
		fake(PurchaseDto, {
			id: U(60 + n),
			lead_id: U(n),
			state: 'confirmed',
			pricing_mode: 'complimentary',
			list_price_paisa: 25000,
			failure_code: null,
			stalled: false,
			crm_linked_existing: false,
			buyer_membership_id: n === 1 ? TEST_MEMBERSHIP_ID : OTHER,
			...over
		});
	const purchasesPage = (items: ReturnType<typeof fakeBought>[]) => ({
		items,
		has_more: false,
		sort: 'purchased_at:desc'
	});

	test('lists purchases with who bought, and opens one with its lead in Leads', async ({
		page
	}) => {
		const one = fakeBought(1, { crm_lead_id: U(91) });
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/marketplace/purchases',
				status: 200,
				body: purchasesPage([one, fakeBought(2, { crm_lead_id: U(92), crm_linked_existing: true })])
			},
			{ method: 'GET', path: `/api/v1/marketplace/purchases/${one.id}`, status: 200, body: one },
			{
				method: 'GET',
				path: '/api/v1/users/names',
				status: 403,
				body: { error: 'forbidden', message: 'raw' }
			}
		]);
		await open(page, '/marketplace/purchases', READ);
		const list = page.getByTestId('purchases-list');
		await expect(list.getByText('You').first()).toBeVisible();
		await expect(list.getByText('A teammate').first()).toBeVisible();
		await expect(list.getByText('Bought').first()).toBeVisible();
		await list.getByRole('link').first().click();
		await expect(page).toHaveURL(new RegExp(`/marketplace/purchases/${one.id}$`));
		await expect(page.getByTestId('marketplace-purchase-detail')).toContainText('Bought by');
		await expect(page.getByRole('link', { name: 'Open in Leads' })).toHaveAttribute(
			'href',
			`/leads/all/${U(91)}`
		);
	});

	test('a stalled purchase offers Try again', async ({ page }) => {
		const stuck = fakeBought(3, { state: 'pending', crm_lead_id: null, stalled: true });
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/marketplace/purchases',
				status: 200,
				body: purchasesPage([stuck])
			},
			{
				method: 'GET',
				path: `/api/v1/marketplace/purchases/${stuck.id}`,
				status: 200,
				body: stuck
			},
			{
				method: 'GET',
				path: '/api/v1/users/names',
				status: 403,
				body: { error: 'forbidden', message: 'raw' }
			}
		]);
		await open(page, `/marketplace/purchases/${stuck.id}`, [...READ, 'marketplace.leads.purchase']);
		await expect(page.getByTestId('retry-purchase')).toBeVisible();
	});

	test('a failed purchase says so in its title and why', async ({ page }) => {
		const failed = fakeBought(4, {
			state: 'failed',
			failure_code: 'lead_sold_out',
			crm_lead_id: null,
			lead: null
		});
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/marketplace/purchases',
				status: 200,
				body: purchasesPage([failed])
			},
			{
				method: 'GET',
				path: '/api/v1/users/names',
				status: 403,
				body: { error: 'forbidden', message: 'raw' }
			}
		]);
		await open(page, '/marketplace/purchases', READ);
		await expect(page.getByTestId('purchases-list')).toContainText('Purchase did not go through');
	});

	test('no purchases says so', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/marketplace/purchases', status: 200, body: purchasesPage([]) }
		]);
		await open(page, '/marketplace/purchases', READ);
		await expect(page.getByText('No purchases yet')).toBeVisible();
	});
});

test.describe('Marketplace: the wallet', () => {
	const READ = ['marketplace.wallet.read'];
	const entry = (n: number, over: Overrides<typeof LeadWalletEntryDto> = {}) =>
		fake(LeadWalletEntryDto, {
			id: U(70 + n),
			kind: 'complimentary_use',
			amount_paisa: 0,
			list_price_paisa: 25000,
			allowance_used_after: 12 + n,
			...over
		});
	const statement = (n: number) => ({
		items: Array.from({ length: n }, (_, i) => entry(i + 1)),
		has_more: false,
		sort: 'at:desc'
	});

	test('shows the allowance cards and the statement', async ({ page }) => {
		await registerMocks([
			walletMock(),
			{ method: 'GET', path: '/api/v1/lead-wallet/entries', status: 200, body: statement(3) }
		]);
		await open(page, '/marketplace/wallet', READ);
		const view = page.getByTestId('wallet-view');
		await expect(view.getByText('38 of 50 left').first()).toBeVisible();
		await expect(view.getByText('Allowance used')).toBeVisible();
		await expect(view.getByText('Free lead').first()).toBeVisible();
	});

	test('a complimentary account shows no rupee balance', async ({ page }) => {
		await registerMocks([
			walletMock(),
			{ method: 'GET', path: '/api/v1/lead-wallet/entries', status: 200, body: statement(1) }
		]);
		await open(page, '/marketplace/wallet', READ);
		await expect(page.getByTestId('wallet-view').getByText('Used today')).toBeVisible();
		await expect(page.getByTestId('wallet-view').getByText('Right now')).toHaveCount(1);
	});

	test('an empty statement says so', async ({ page }) => {
		await registerMocks([
			walletMock(),
			{ method: 'GET', path: '/api/v1/lead-wallet/entries', status: 200, body: statement(0) }
		]);
		await open(page, '/marketplace/wallet', READ);
		await expect(page.getByText('No lead activity yet')).toBeVisible();
	});

	for (const screen of SCREEN_SAMPLES) {
		test(`${screen.name}: ${screen.promise}`, async ({ page }) => {
			await registerMocks([
				walletMock(),
				{ method: 'GET', path: '/api/v1/lead-wallet/entries', status: 200, body: statement(8) }
			]);
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await open(page, '/marketplace/wallet', READ);
			await screen.expectScreen(page, page.getByTestId('wallet-view'));
		});
	}
});

test.describe('Marketplace: the cart', () => {
	const BUYER = [...BROWSE, 'marketplace.leads.purchase'];
	const mocks = () => [
		{ method: 'GET' as const, path: '/api/v1/marketplace/leads', status: 200, body: page2(3) },
		...[1, 2, 3].map((n) => ({
			method: 'GET' as const,
			path: `/api/v1/marketplace/leads/${U(n)}`,
			status: 200,
			body: detail(n)
		})),
		walletMock()
	];
	const pickTwo = async (page: Page) => {
		const list = page.getByTestId('marketplace-list');
		await list.getByRole('checkbox').nth(0).check();
		await list.getByRole('checkbox').nth(1).check();
		await page.getByRole('button', { name: 'Add to cart' }).click();
	};

	test('ticked leads go to the cart, survive a reload, and checkout reports each line', async ({
		page
	}) => {
		await registerMocks([
			...mocks(),
			{
				method: 'POST',
				path: '/api/v1/marketplace/checkouts',
				status: 200,
				body: {
					lines: [
						fake(CheckoutLineDto, { lead_id: U(1), result: 'requested', purchase_id: U(50) }),
						fake(CheckoutLineDto, { lead_id: U(2), result: 'lead_sold_out' })
					]
				}
			}
		]);
		await open(page, '/marketplace/browse', BUYER);
		await pickTwo(page);
		await expect(page.getByTestId('cart-button')).toContainText('Cart (2)');
		await page.reload();
		await page.waitForSelector('html[data-hydrated="true"]');
		await expect(page.getByTestId('cart-button')).toContainText('Cart (2)');
		await page.getByTestId('cart-button').click();
		await expect(page.getByTestId('cart-lines').getByTestId('cart-line')).toHaveCount(2);
		await page.getByTestId('checkout').click();
		const result = page.getByTestId('checkout-result');
		await expect(result).toContainText('1 of 2 requested');
		await expect(result.getByTestId('cart-line-note').first()).toContainText('Requested');
		// the whole cart is one command under one idempotency key (a lost answer is retried under it)
		const sent = (await listMockCalls()).filter(
			(c) => c.method === 'POST' && c.path === '/api/v1/marketplace/checkouts'
		);
		expect(sent).toHaveLength(1);
		expect(sent[0]?.['x-command-id']).toMatch(/^[0-9a-f-]{36}$/);
		// both lines are answered for good (one requested, one sold out): neither stays in the cart
		await page.getByRole('button', { name: 'Done' }).click();
		await expect(page.getByTestId('cart-button')).toContainText('Cart (0)');
	});

	test('an account refusal refuses the whole cart and keeps it', async ({ page }) => {
		await registerMocks([
			...mocks(),
			{
				method: 'POST',
				path: '/api/v1/marketplace/checkouts',
				status: 409,
				body: { error: 'daily_cap_reached', message: 'raw' }
			}
		]);
		await open(page, '/marketplace/browse', BUYER);
		await pickTwo(page);
		await page.getByTestId('cart-button').click();
		await page.getByTestId('checkout').click();
		await expect(page.getByTestId('checkout-refusal')).toBeVisible();
		await page.getByRole('button', { name: 'Close' }).first().click();
		await expect(page.getByTestId('cart-button')).toContainText('Cart (2)');
	});

	test('only someone who may assign leads is asked who the cart is for', async ({ page }) => {
		await registerMocks(mocks());
		await open(page, '/marketplace/browse', [...BUYER, 'crm.leads.assign']);
		await pickTwo(page);
		await page.getByTestId('cart-button').click();
		await expect(page.getByText('Assign to (optional)')).toBeVisible();
		await open(page, '/marketplace/browse', BUYER);
		await page.getByTestId('cart-button').click();
		await expect(page.getByTestId('checkout')).toBeVisible();
		await expect(page.getByText('Assign to (optional)')).toHaveCount(0);
	});

	test('there is no cart without the permission to buy', async ({ page }) => {
		await registerMocks(mocks());
		await open(page, '/marketplace/browse', BROWSE);
		await expect(page.getByTestId('marketplace-list').getByRole('checkbox')).toHaveCount(0);
		await expect(page.getByTestId('cart-button')).toHaveCount(0);
	});
});

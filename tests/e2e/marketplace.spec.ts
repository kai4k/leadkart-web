import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { SCREEN_SAMPLES } from './helpers/screens';
import { fake, type Overrides } from '../support/fake/playwright.ts';
import {
	LeadWalletResponse,
	MarketplaceLeadDetailDto,
	MarketplaceLeadDto
} from '../../src/lib/api/generated/openapi-zod.ts';

/**
 * The Marketplace storefront (/marketplace/browse/{id?}): Go's keyset page of masked cards, filters and sort on the
 * request, the allowance banner, the lead beside the list. Fixtures are Go contract answers.
 */

const U = (n: number) => `00000000-0000-4000-8000-0000000007${String(n).padStart(2, '0')}`;
const BROWSE = ['marketplace.leads.browse', 'marketplace.wallet.read'];
const FREE = { pricing_mode: 'complimentary', amount_paisa: 0, list_price_paisa: 25000 } as const;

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
		await expect(list.getByText('Free during pilot').first()).toBeVisible();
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
		await expect(
			page.getByTestId('marketplace-list').getByText('Free during pilot').first()
		).toBeVisible();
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

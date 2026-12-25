import { afterEach, describe, expect, it } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { MarketplaceLeadDto, LeadWalletResponse } from '#lib/api/generated/openapi-zod.ts';
import AllowanceBanner from '#lib/features/marketplace/components/AllowanceBanner.svelte';
import LeadCard from '#lib/features/marketplace/components/LeadCard.svelte';
import { marketplaceLeadSchema, walletSchema } from '#lib/features/marketplace/schemas.ts';
import { toLeadCard, toWallet } from '#lib/features/marketplace/view-models.ts';
import { marketSectionViews } from '#lib/features/marketplace/views.ts';
import { P } from '#lib/features/auth/permissions.ts';
import { fake } from '../../../support/fake/vitest.ts';

let app: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (app) unmount(app);
	app = undefined;
	document.body.innerHTML = '';
});
const host = () => document.body.appendChild(document.createElement('div'));

const wallet = (over: object = {}) =>
	toWallet(
		walletSchema.parse({
			...fake(LeadWalletResponse),
			mode: 'complimentary',
			allowance_total: 50,
			allowance_used: 12,
			allowance_left: 38,
			ends_on: '2027-03-31',
			block: null,
			...over
		})
	);

describe('the allowance banner', () => {
	it('reads the pilot allowance', () => {
		app = mount(AllowanceBanner, { target: host(), props: { wallet: wallet() } });
		flushSync();
		const text = document.querySelector('[data-testid=allowance-banner]')?.textContent ?? '';
		expect(text).toContain('Free during pilot');
		expect(text).toContain('38 of 50 left');
	});

	it('a blocked complimentary account still says free, with the reason', () => {
		app = mount(AllowanceBanner, {
			target: host(),
			props: { wallet: wallet(), block: 'daily_cap_reached' }
		});
		flushSync();
		const text = document.querySelector('[data-testid=allowance-banner]')?.textContent ?? '';
		expect(text).toContain('Free during pilot');
		expect(text).toContain("today's limit");
	});

	it('shows nothing without a wallet or a block', () => {
		app = mount(AllowanceBanner, { target: host(), props: {} });
		flushSync();
		expect(document.querySelector('[data-testid=allowance-banner]')).toBeNull();
	});
});

describe('the lead card', () => {
	it('shows the masked name, tier, free quote with the list price, and slots', () => {
		const lead = marketplaceLeadSchema.parse({
			...fake(MarketplaceLeadDto),
			masked_name: 'R*** P***',
			tier: 'premium',
			exclusive: false,
			buyers: 3,
			sale_limit: 6,
			product_ranges: ['Cardiac'],
			dosage_forms: ['Syrup'],
			quote: { pricing_mode: 'complimentary', amount_paisa: 0, list_price_paisa: 25000 }
		});
		app = mount(LeadCard, { target: host(), props: { card: toLeadCard(lead), href: '/x' } });
		flushSync();
		const text = document.body.textContent ?? '';
		expect(text).toContain('R*** P***');
		expect(text).toContain('Premium');
		expect(text).toContain('Free');
		expect(text).toContain('₹250');
		expect(text).toContain('3 of 6 bought');
		// every fact the buyer filtered by, none dropped from the row
		expect(document.querySelector('[data-testid="lead-facts"]')?.textContent).toContain(
			'Cardiac · Syrup'
		);
	});
});

describe('the section nav', () => {
	it('hides a view without its permission', () => {
		const only =
			(...held: string[]) =>
			(...need: string[]) =>
				need.some((n) => held.includes(n));
		expect(marketSectionViews(only(P.marketplaceLeadsBrowse)).map((v) => v.label)).toEqual([
			'Browse'
		]);
		expect(
			marketSectionViews(only(P.marketplacePurchasesRead, P.marketplaceWalletRead)).map(
				(v) => v.label
			)
		).toEqual(['My purchases', 'Wallet']);
	});
});

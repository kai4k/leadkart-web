import { afterEach, describe, expect, it, vi } from 'vitest';
import { codeCopy } from '#lib/api/code-copy.ts';
import { api } from '#lib/api/bff-client.ts';
import { CatalogueLeadDetailDto, TierDto } from '#lib/api/generated/contract/platform.ts';
import { P } from '#lib/features/auth/index.ts';
import { unlistListing } from '#lib/features/operator/supply/api.ts';
import {
	catalogueDetailSchema,
	contactFormSchema,
	editListingSchema
} from '#lib/features/operator/supply/schemas.ts';
import {
	catalogueListParams,
	editListingBody,
	editListingValues,
	editTierBody,
	listingActions,
	TIER_NOTE,
	toCatalogueRow
} from '#lib/features/operator/supply/view-models.ts';
import { canEditTiers, supplySectionViews } from '#lib/features/operator/supply/views.ts';
import { fake } from '../../../../support/fake/vitest.ts';

const listing = (over: Record<string, unknown> = {}) =>
	catalogueDetailSchema.parse({
		...fake(CatalogueLeadDetailDto),
		tier: 'standard',
		sale_limit: 6,
		purchase_count: 2,
		slots_left: 4,
		price_override_paisa: null,
		gst_verified: false,
		public_note: 'Buys monthly',
		listing_state: 'listed',
		do_not_contact: false,
		buyers: [],
		...over
	});

const holds =
	(...held: string[]) =>
	(...wanted: string[]) =>
		wanted.some((p) => held.includes(p));

afterEach(() => vi.restoreAllMocks());

describe('the catalogue', () => {
	it('limit below buyers is refused with the sentence', () => {
		expect(codeCopy('limit_below_buyers')).toBe(
			'More companies have already bought this lead than that limit.'
		);
	});

	it('asks Go for the picked filters, and a search drops the sort', () => {
		expect(
			catalogueListParams(
				{ listing_state: ['unlisted'], gst_verified: 'true', verified_from: '2026-12-01' },
				'',
				'slots:asc'
			)
		).toEqual({
			listing_state: ['unlisted'],
			gst_verified: true,
			verified_from: '2026-12-01',
			sort: 'slots:asc'
		});
		expect(catalogueListParams({}, ' Ambala ', 'slots:asc')).toEqual({ q: 'Ambala' });
	});

	it('a row says how many may still buy', () => {
		expect(toCatalogueRow(listing()).slots).toBe('4 of 6 left');
		expect(toCatalogueRow(listing({ slots_left: 0 })).slots).toBe('Sold out');
		expect(toCatalogueRow(listing({ listing_state: 'unlisted' })).unlisted).toBe(true);
	});

	it('unlist hides from browse', async () => {
		const post = vi.spyOn(api, 'postResource').mockResolvedValue(null);
		await unlistListing('a b', 'Stopped answering');
		expect(post).toHaveBeenCalledWith(
			'/v1/platform/catalogue/leads/a%20b/unlist',
			{ reason: 'Stopped answering' },
			catalogueDetailSchema
		);
		expect(listingActions(listing({ listing_state: 'unlisted' }))).toMatchObject({
			unlist: false,
			relist: true
		});
	});

	it('a do-not-contact number is neither relisted nor re-verified', () => {
		expect(listingActions(listing({ listing_state: 'unlisted', do_not_contact: true }))).toEqual({
			unlist: false,
			relist: false,
			reverify: false
		});
	});

	it('an edit sends only what changed, with its reason', () => {
		const lead = listing({ price_override_paisa: 20000 });
		const values = { ...editListingValues(lead), reason: ' Fixed ' };
		expect(values.price_override).toBe('200');
		expect(editListingSchema.safeParse(values).success).toBe(true);
		expect(editListingBody(values, lead)).toEqual({ reason: 'Fixed' });
		expect(editListingBody({ ...values, sale_limit: 3, price_override: '' }, lead)).toEqual({
			sale_limit: 3,
			price_override_paisa: null,
			reason: 'Fixed'
		});
		expect(
			editListingBody({ ...values, tier: 'premium', price_override: '250.50' }, lead)
		).toMatchObject({ tier: 'premium', price_override_paisa: 25050 });
	});
});

describe('tiers', () => {
	it('tier edit says new leads only', () => {
		expect(TIER_NOTE).toBe('Applies to leads published from now on.');
		expect(editTierBody({ default_sale_limit: 4, base_price: '150', reason: ' Demand ' })).toEqual({
			default_sale_limit: 4,
			base_price_paisa: 15000,
			reason: 'Demand'
		});
		expect(fake(TierDto).code).toBeTruthy();
	});

	it('a verifier reads tiers but cannot edit', () => {
		const verifier = holds(P.platformUnverifiedContactsManage);
		const hrefs = (can: typeof verifier) => supplySectionViews(can).map((v) => v.href);
		expect(hrefs(verifier)).toContain('/supply/tiers');
		expect(hrefs(verifier)).not.toContain('/supply/catalogue');
		expect(canEditTiers(verifier)).toBe(false);

		const curator = holds(P.platformMarketplaceCatalogueManage);
		expect(hrefs(curator)).toEqual(['/supply/catalogue', '/supply/tiers']);
		expect(canEditTiers(curator)).toBe(true);
	});
});

describe('the contact form', () => {
	it('takes a street of 200 characters, counted as Go counts them, and no more', () => {
		const { street } = contactFormSchema.shape;
		expect(street.safeParse('\u{1F3E0}'.repeat(200)).success).toBe(true);
		expect(street.safeParse('x'.repeat(201)).error?.issues[0]?.message).toBe('form.tooLong');
	});
});

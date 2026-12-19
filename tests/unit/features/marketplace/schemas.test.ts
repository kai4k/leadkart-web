import { describe, expect, it } from 'vitest';
import {
	BrowseMarketplaceResponse,
	CatalogueLeadDto,
	MarketplaceLeadDetailDto,
	MarketplaceLeadDto,
	PurchaseDto
} from '#lib/api/generated/openapi-zod.ts';
import {
	browseResponseSchema,
	marketplaceLeadDetailSchema,
	purchaseSchema,
	requestPurchaseSchema
} from '#lib/features/marketplace/schemas.ts';
import { toLeadCard } from '#lib/features/marketplace/view-models.ts';
import { fake } from '../../../support/fake/vitest.ts';

/** A lead as LeadKart staff read it, plus the other private keys: what Go never puts on a buyer's answer. */
const PRIVATE_LEAD = {
	...fake(
		CatalogueLeadDto,
		{
			contact_name: 'Ramesh Kumar',
			mobile_e164: '+919876543210',
			email: 'ramesh@example.in',
			pincode: '411001'
		},
		{ seed: 1 }
	),
	gst_number: '27ABCDE1234F1Z5',
	pan_number: 'ABCDE1234F',
	street: '12 Market Road'
};
const SECRETS = (
	['contact_name', 'mobile_e164', 'email', 'pincode', 'gst_number', 'pan_number', 'street'] as const
).map((key) => PRIVATE_LEAD[key]);

describe('the storefront answer', () => {
	it('an unknown additive field parses and is dropped', () => {
		const page = fake(BrowseMarketplaceResponse, {
			items: [fake(MarketplaceLeadDto, { masked_name: 'R*** Medical Stores' })],
			account_block: null
		});
		const parsed = browseResponseSchema.parse({
			...page,
			new_top_level: 1,
			items: page.items.map((l) => ({ ...l, new_field: 'x', quote: { ...l.quote, extra: 1 } }))
		});
		expect(parsed.items[0]).not.toHaveProperty('new_field');
		expect(parsed.items[0]!.quote).not.toHaveProperty('extra');
		expect(parsed).not.toHaveProperty('new_top_level');
	});

	it('a PII key in a browse fixture never reaches toLeadCard', () => {
		const lead = fake(MarketplaceLeadDto, { masked_name: 'R*** Medical Stores' });
		const page = browseResponseSchema.parse({
			...fake(BrowseMarketplaceResponse, { account_block: null }),
			items: [{ ...PRIVATE_LEAD, ...lead }]
		});
		const card = toLeadCard(page.items[0]!);
		const text = JSON.stringify(card);
		for (const secret of SECRETS) expect(text).not.toContain(secret);
		expect(card.title).toBe('R*** Medical Stores');
	});

	it('the detail keeps the dates and outcomes of the verification, nothing else of a call', () => {
		const detail = fake(MarketplaceLeadDetailDto, {
			verification_calls: [{ at: '2026-12-01T10:00:00+05:30', outcome: 'verified' }],
			purchase: null
		});
		const parsed = marketplaceLeadDetailSchema.parse({
			...PRIVATE_LEAD,
			...detail,
			verification_calls: [
				{
					at: '2026-12-01T10:00:00+05:30',
					outcome: 'verified',
					notes: 'spoke to the owner',
					by: 'm1'
				}
			]
		});
		expect(parsed.verification_calls).toEqual([
			{ at: '2026-12-01T10:00:00+05:30', outcome: 'verified' }
		]);
		expect(JSON.stringify(parsed)).not.toContain('Ramesh');
	});

	it('a purchase keeps its lead as the company saw it, and null once released', () => {
		const p = fake(PurchaseDto, {
			state: 'failed',
			lead: null,
			failure_code: 'allowance_exhausted'
		});
		expect(purchaseSchema.parse({ ...p, extra: 1 })).toMatchObject({ lead: null });
	});
});

describe('the purchase request', () => {
	it('names the lead and nothing else', () => {
		const id = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
		expect(requestPurchaseSchema.safeParse({ lead_id: id }).success).toBe(true);
		expect(requestPurchaseSchema.safeParse({ lead_id: id, tenant_id: 'x' }).success).toBe(false);
		expect(requestPurchaseSchema.safeParse({ lead_id: 'nope' }).success).toBe(false);
	});
});

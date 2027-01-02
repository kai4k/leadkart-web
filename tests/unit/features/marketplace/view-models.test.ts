import { describe, expect, it } from 'vitest';
import {
	LeadWalletEntryDto,
	LeadWalletResponse,
	MarketplaceLeadDetailDto,
	MarketplaceLeadDto,
	PurchaseDto
} from '#lib/api/generated/openapi-zod.ts';
import {
	allowanceBlock,
	browseParams,
	purchaseListParams,
	purchaseStatus,
	purchaseSettled,
	slotsText,
	tierBadge,
	toLeadCard,
	toLeadDetail,
	toPurchaseRow,
	toWallet,
	toWalletEntry,
	walletEntryParams
} from '#lib/features/marketplace/view-models.ts';
import {
	marketplaceLeadDetailSchema,
	marketplaceLeadSchema,
	purchaseSchema,
	walletEntrySchema,
	walletSchema
} from '#lib/features/marketplace/schemas.ts';
import { fake } from '../../../support/fake/vitest.ts';

const NOW = new Date('2026-12-18T10:00:00+05:30');
const fakeLead = (over: Parameters<typeof fake<typeof MarketplaceLeadDto>>[1] = {}) =>
	marketplaceLeadSchema.parse(fake(MarketplaceLeadDto, over));
const fakeWallet = (over: Parameters<typeof fake<typeof LeadWalletResponse>>[1] = {}) =>
	walletSchema.parse(fake(LeadWalletResponse, over));

describe('toLeadCard', () => {
	it('shows Free during pilot with the list price beside it', () => {
		const c = toLeadCard(
			fakeLead({
				quote: { pricing_mode: 'complimentary', amount_paisa: 0, list_price_paisa: 50000 }
			}),
			NOW
		);
		expect(c.quote).toEqual({ free: true, text: 'Free during pilot', listText: '₹500' });
	});

	it('shows the price of a paid quote', () => {
		const c = toLeadCard(
			fakeLead({ quote: { pricing_mode: 'paid', amount_paisa: 75000, list_price_paisa: 75000 } }),
			NOW
		);
		expect(c.quote).toEqual({ free: false, text: '₹750' });
	});

	it('says the quality score Go computed', () => {
		expect(toLeadCard(fakeLead({ quality_score: 70 }), NOW).quality).toBe('Quality 70 of 100');
	});

	it('reads 3 of 6 bought, or Exclusive', () => {
		expect(slotsText({ exclusive: false, buyers: 3, sale_limit: 6 })).toBe('3 of 6 bought');
		expect(slotsText({ exclusive: true, buyers: 0, sale_limit: 1 })).toBe('Exclusive');
		expect(
			toLeadCard(fakeLead({ exclusive: false, buyers: 3, sale_limit: 6, slots_left: 3 }), NOW).slots
		).toMatchObject({ text: '3 of 6 bought', bought: 3, total: 6, left: 3 });
	});

	it('names the place without repeating the city as the district, and masks the pincode', () => {
		const c = toLeadCard(
			fakeLead({ city: 'Pune', district: 'Pune', state: 'Maharashtra', pincode_masked: '411***' }),
			NOW
		);
		expect(c).toMatchObject({ place: 'Pune', state: 'Maharashtra', pincode: '411***' });
	});

	it('words the tier and falls back to what Go sent', () => {
		expect(tierBadge('premium').label).toBe('Premium');
		expect(tierBadge('gold')).toEqual({ label: 'gold', tone: 'neutral' });
	});

	it('shares the Leads wording for the profile', () => {
		const c = toLeadCard(
			fakeLead({
				business_type: 'ThirdParty',
				medicine_system: 'Ayurvedic',
				order_value: 'Upto25000',
				product_ranges: ['Cardiac'],
				dosage_forms: ['Syrup']
			}),
			NOW
		);
		expect(c.chips).toEqual(
			expect.arrayContaining(['Third-party', 'Ayurvedic', 'Cardiac', 'Syrup', 'Up to ₹25,000'])
		);
	});
});

describe('toLeadDetail', () => {
	it('lists the verification as dates and outcomes, and the quote in parts', () => {
		const d = marketplaceLeadDetailSchema.parse(
			fake(MarketplaceLeadDetailDto, {
				verification_calls: [{ at: '2026-12-01T10:00:00+05:30', outcome: 'busy' }],
				quote_breakdown: {
					base_paisa: 60000,
					volume_discount_bps: 1000,
					list_price_paisa: 54000,
					pricing_mode: 'complimentary',
					amount_paisa: 0
				},
				purchase: null
			})
		);
		const v = toLeadDetail(d, NOW);
		expect(v.history).toHaveLength(1);
		expect(v.history[0]!.outcome).toBe('Busy');
		expect(v.breakdown.map((b) => b.label)).toEqual([
			'Base price',
			'Volume discount',
			'List price',
			'You pay'
		]);
		expect(v.breakdown.find((b) => b.label === 'You pay')!.text).toBe('Free during pilot');
		expect(v.breakdown.find((b) => b.label === 'List price')!.strike).toBe(true);
	});
});

describe('purchases', () => {
	const fakePurchase = (over: Parameters<typeof fake<typeof PurchaseDto>>[1] = {}) =>
		purchaseSchema.parse(fake(PurchaseDto, over));

	it('Confirming, Bought and Failed', () => {
		const name = () => 'Asha';
		expect(toPurchaseRow(fakePurchase({ state: 'pending' }), name).stateLabel).toBe('Confirming');
		expect(toPurchaseRow(fakePurchase({ state: 'confirmed' }), name).stateLabel).toBe('Bought');
		expect(toPurchaseRow(fakePurchase({ state: 'failed', lead: null }), name)).toMatchObject({
			stateLabel: 'Failed',
			lead: null
		});
	});

	it('a free purchase shows the list price beside it', () => {
		const row = toPurchaseRow(
			fakePurchase({ pricing_mode: 'complimentary', amount_paisa: 0, list_price_paisa: 50000 }),
			() => 'You'
		);
		expect(row.price).toEqual({ free: true, text: 'Free', listText: '₹500' });
		expect(row.boughtBy).toBe('You');
	});

	it('is settled only when confirmed and linked, or failed', () => {
		expect(purchaseSettled({ state: 'pending', crm_lead_id: null })).toBe(false);
		expect(purchaseSettled({ state: 'confirmed', crm_lead_id: null })).toBe(false);
		expect(purchaseSettled({ state: 'confirmed', crm_lead_id: 'x' })).toBe(true);
		expect(purchaseSettled({ state: 'failed', crm_lead_id: null })).toBe(true);
	});
});

describe('the account', () => {
	it('toWallet: unlimited and fixed', () => {
		const fixed = toWallet(
			fakeWallet({
				mode: 'complimentary',
				allowance_total: 50,
				allowance_used: 12,
				allowance_left: 38,
				ends_on: '2027-03-31',
				daily_cap: 5,
				used_today: 2
			})
		);
		expect(fixed).toMatchObject({
			allowanceText: '38 of 50 left',
			capText: '5 a day',
			usedTodayText: '2 used today',
			meter: { value: 38, max: 50 }
		});
		expect(fixed.endsText).toMatch(/^Ends .*2027/);
		const open = toWallet(
			fakeWallet({
				mode: 'complimentary',
				allowance_total: null,
				allowance_left: null,
				daily_cap: null,
				ends_on: null
			})
		);
		expect(open).toMatchObject({
			allowanceText: 'Unlimited',
			meter: null,
			capText: 'No daily limit',
			endsText: 'No end date'
		});
	});

	it('toWalletEntry masks the lead and shows a free line as Free', () => {
		const row = toWalletEntry(
			walletEntrySchema.parse(
				fake(LeadWalletEntryDto, {
					kind: 'complimentary_use',
					amount_paisa: 0,
					lead: { masked_name: 'R*** Stores', city: 'Pune' }
				})
			)
		);
		expect(row).toMatchObject({
			kindText: 'Free lead',
			amountText: 'Free',
			lead: 'R*** Stores, Pune'
		});
	});

	describe('allowanceBlock', () => {
		const fakeBase = () =>
			fakeWallet({
				mode: 'complimentary',
				block: null,
				allowance_total: 50,
				allowance_left: 38,
				ends_on: '2027-03-31',
				daily_cap: 5,
				used_today: 1
			});
		it('is null when nothing blocks', () => {
			expect(allowanceBlock(fakeBase(), '2026-12-18')).toBeNull();
		});
		it('allowance blocks buying when used up', () => {
			expect(allowanceBlock({ ...fakeBase(), allowance_left: 0 }, '2026-12-18')).toBe(
				'allowance_exhausted'
			);
		});
		it('daily cap resets at IST midnight: Go answers the day, the web trusts a block it names', () => {
			expect(allowanceBlock({ ...fakeBase(), used_today: 5 }, '2026-12-18')).toBe(
				'daily_cap_reached'
			);
			expect(
				allowanceBlock({ ...fakeBase(), block: 'daily_cap_reached', used_today: 5 }, '2026-12-19')
			).toBe('daily_cap_reached');
		});
		it('ended allowance', () => {
			expect(allowanceBlock({ ...fakeBase(), ends_on: '2026-12-17' }, '2026-12-18')).toBe(
				'entitlement_ended'
			);
			expect(allowanceBlock({ ...fakeBase(), ends_on: '2026-12-18' }, '2026-12-18')).toBeNull();
		});
		it("paid mode is never blocked by the web: only Go's block or a date says so", () => {
			expect(allowanceBlock({ ...fakeBase(), allowance_total: null }, '2026-12-18')).toBeNull();
			expect(
				allowanceBlock(
					{ ...fakeBase(), allowance_total: null, block: 'paid_mode_unavailable' },
					'2026-12-18'
				)
			).toBe('paid_mode_unavailable');
		});
		it('Go names the block first', () => {
			expect(allowanceBlock({ ...fakeBase(), block: 'entitlement_ended' }, '2026-12-18')).toBe(
				'entitlement_ended'
			);
		});
	});
});

describe('the lists send what Go reads', () => {
	it('browseParams: multi-value filters as lists, slots_min and the price bounds as numbers', () => {
		const FORM_FILTERS = {
			state: ['Maharashtra', 'Gujarat', ' '],
			pincode_prefix: ['411', 'abc'],
			tier: ['premium'],
			exclusive: 'true',
			has_gst: 'false',
			price_max: '75000',
			slots_min: '2',
			verified_within_days: '30'
		};
		const p = browseParams(FORM_FILTERS, 'pune', 'price:asc');
		expect(p).toEqual({
			state: ['Maharashtra', 'Gujarat'],
			pincode_prefix: ['411'],
			tier: ['premium'],
			exclusive: true,
			price_max: 75000,
			slots_min: 2,
			verified_within_days: 30,
			q: 'pune',
			sort: 'price:asc'
		});
	});

	it('drops a search under 2 characters and a verified window Go does not offer', () => {
		expect(browseParams({ verified_within_days: '14' }, 'p')).toEqual({});
	});

	it('purchases and the statement', () => {
		expect(
			purchaseListParams(
				{ state: ['failed'], purchased_from: '2026-12-01' },
				'pune',
				'purchased_at:asc'
			)
		).toEqual({
			state: ['failed'],
			purchased_from: '2026-12-01',
			q: 'pune',
			sort: 'purchased_at:asc'
		});
		expect(walletEntryParams({ kind: ['charge'], at_to: '2026-12-31' }, 'at:desc')).toEqual({
			kind: ['charge'],
			at_to: '2026-12-31',
			sort: 'at:desc'
		});
	});
});

describe('purchaseStatus: the pane line for a purchase', () => {
	const text = (code: string | null) => `why:${code}`;
	const none = { state: 'pending', crm_lead_id: null, failure_code: null } as const;

	it('is silent before any buy', () => {
		expect(purchaseStatus(null, 'idle', text)).toBeNull();
	});
	it('says confirming while pending and while confirmed but not yet linked', () => {
		expect(purchaseStatus(none, 'watching', text)).toMatchObject({
			text: 'Confirming…',
			busy: true
		});
		expect(purchaseStatus({ ...none, state: 'confirmed' }, 'watching', text)).toMatchObject({
			busy: true,
			crmLeadId: null
		});
	});
	it('says bought, with the CRM lead, once linked', () => {
		expect(
			purchaseStatus({ state: 'confirmed', crm_lead_id: 'c1', failure_code: null }, 'settled', text)
		).toMatchObject({ tone: 'success', crmLeadId: 'c1', busy: false });
	});
	it('says why a purchase failed and frees the button', () => {
		expect(
			purchaseStatus(
				{ state: 'failed', crm_lead_id: null, failure_code: 'lead_sold_out' },
				'settled',
				text
			)
		).toMatchObject({ tone: 'danger', text: 'why:lead_sold_out', busy: false });
	});
	it('says still confirming when the watch ran out of time, and keeps Buy off while it is pending', () => {
		const late = purchaseStatus(none, 'timed-out', text);
		expect(late?.text).toBe('Still confirming. It will appear in My purchases.');
		expect(late?.busy).toBe(true);
	});
});

describe('what the screens read from the view models (no string surgery in a component)', () => {
	it('a price is never rounded: paise show, whole rupees do not', () => {
		expect(
			toLeadCard(
				fakeLead({ quote: { pricing_mode: 'paid', amount_paisa: 49950, list_price_paisa: 49950 } }),
				NOW
			).quote.text
		).toBe('₹499.50');
		expect(
			toLeadCard(
				fakeLead({ quote: { pricing_mode: 'paid', amount_paisa: 25000, list_price_paisa: 25000 } }),
				NOW
			).quote.text
		).toBe('₹250');
	});
	it('the volume discount reads through the one basis-point formatter', () => {
		const d = toLeadDetail(
			marketplaceLeadDetailSchema.parse(
				fake(MarketplaceLeadDetailDto, {
					quote_breakdown: {
						pricing_mode: 'paid',
						base_paisa: 30000,
						volume_discount_bps: 1250,
						list_price_paisa: 26250,
						amount_paisa: 26250
					}
				})
			),
			NOW
		);
		expect(d.breakdown.find((r) => r.label === 'Volume discount')?.text).toBe('12.5%');
	});
	it('the wallet gives its parts, one number for words and meter, and the balance only under paid', () => {
		const w = toWallet(
			fakeWallet({
				mode: 'complimentary',
				allowance_total: 50,
				allowance_used: 20,
				allowance_left: 38,
				used_today: 2,
				ends_on: '2027-03-31'
			})
		);
		expect(w.meter).toEqual({ value: 38, max: 50 });
		expect(w.usedToday).toBe('2');
		expect(w.endsOn).toMatch(/2027/);
		expect(w.endsOn).not.toMatch(/^Ends/);
		expect(w.paid).toBe(false);
		expect(toWallet(fakeWallet({ mode: 'paid', allowance_total: null })).paid).toBe(true);
	});
	it('the card says when it was verified without its label', () => {
		expect(
			toLeadCard(fakeLead({ last_verified_at: '2026-12-08T10:00:00+05:30' }), NOW).verifiedWhen
		).not.toMatch(/^Verified/);
	});
	it('a failed purchase is not "a lead no longer on sale": its row says it did not go through', () => {
		const row = toPurchaseRow(
			{
				...purchaseSchema.parse(
					fake(PurchaseDto, { state: 'failed', failure_code: 'lead_sold_out' })
				),
				lead: null
			},
			() => 'x'
		);
		expect(row.rowTitle).toBe('Purchase did not go through');
	});
});

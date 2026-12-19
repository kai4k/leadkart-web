/**
 * The marketplace as Go sends it to a COMPANY (`/v1/marketplace/*`, `/v1/lead-wallet`; BFF_API_CHANGES 5au-5aw).
 *
 * Response schemas strip what the contract does not name (the generated ones are `passthrough`): an additive Go field
 * never breaks a page, and a key a lead was never meant to show (a name, a mobile, a GSTIN) cannot reach a view model
 * even if one ever appeared in an answer. Request bodies are `.strict()`.
 */
import { z } from 'zod';
import {
	BrowseMarketplaceResponse,
	CheckoutLineDto,
	CheckoutResponse,
	LeadWalletEntryDto,
	LeadWalletResponse,
	ListPurchasesResponse,
	ListWalletEntriesResponse,
	MarketplaceLeadDto,
	PurchaseDto,
	PurchaseLeadDto,
	QuoteDto
} from '#lib/api/generated/contract/marketplace.ts';

// ── A lead as a company that has not bought it sees it ──────────────

const quoteSchema = QuoteDto.strip();

/** The card: a masked name, a masked pincode, the places and profile, the quote, the slots. Nothing identifying. */
export const marketplaceLeadSchema = MarketplaceLeadDto.extend({ quote: quoteSchema }).strip();
export type MarketplaceLead = z.output<typeof marketplaceLeadSchema>;

export const browseResponseSchema = BrowseMarketplaceResponse.extend({
	items: z.array(marketplaceLeadSchema)
}).strip();

// ── A purchase ──────────────────────────────────────────────────────

export const purchaseSchema = PurchaseDto.extend({
	lead: PurchaseLeadDto.strip().nullable()
}).strip();
export type Purchase = z.output<typeof purchaseSchema>;

/** One lead in full: the card plus the note, the consent flag, the verification dates and outcomes, the quote's parts. */
export const marketplaceLeadDetailSchema = z
	.object({
		...marketplaceLeadSchema.shape,
		public_note: z.string(),
		consent_recorded: z.boolean(),
		// dates and outcomes only: no notes, no staff
		verification_calls: z.array(z.object({ at: z.string(), outcome: z.string() }).strip()),
		quote_breakdown: z
			.object({
				base_paisa: z.number().int(),
				volume_discount_bps: z.number().int(),
				list_price_paisa: z.number().int(),
				pricing_mode: z.string(),
				amount_paisa: z.number().int()
			})
			.strip(),
		owned: z.boolean(),
		purchase: purchaseSchema.nullable()
	})
	.strip();
export type MarketplaceLeadDetail = z.output<typeof marketplaceLeadDetailSchema>;

export const listPurchasesResponseSchema = ListPurchasesResponse.extend({
	items: z.array(purchaseSchema)
}).strip();

// ── The lead account ────────────────────────────────────────────────

export const walletSchema = LeadWalletResponse.strip();
export type Wallet = z.output<typeof walletSchema>;
/** Why buying is refused today: null when nothing blocks. */
export type AccountBlock = NonNullable<Wallet['block']>;

export const walletEntrySchema = LeadWalletEntryDto.extend({
	lead: z.object({ masked_name: z.string(), city: z.string() }).strip().nullable()
}).strip();
export type WalletEntry = z.output<typeof walletEntrySchema>;

export const listWalletEntriesResponseSchema = ListWalletEntriesResponse.extend({
	items: z.array(walletEntrySchema)
}).strip();

// ── Requests ────────────────────────────────────────────────────────

/**
 * `POST /marketplace/purchases`: the lead, and the member who will work it when the buyer picked one (Go refuses any
 * other field; naming anyone but oneself needs `crm.leads.assign`).
 */
export const requestPurchaseSchema = z
	.object({ lead_id: z.string().uuid(), assign_to_membership_id: z.string().uuid().optional() })
	.strict();
export type RequestPurchaseBody = z.output<typeof requestPurchaseSchema>;

/** `POST /marketplace/checkouts`: 1 to 50 distinct leads, all for the one member when picked. */
export type CheckoutBody = { lead_ids: string[]; assign_to_membership_id?: string };

/** One line of a checkout answer, in the order sent: `requested` or why that lead was not. */
export const checkoutResponseSchema = CheckoutResponse.extend({
	lines: z.array(CheckoutLineDto.strip())
}).strip();
export type CheckoutLine = z.output<typeof checkoutResponseSchema>['lines'][number];

/**
 * `GET /marketplace/leads`: Go's names; a multi-value filter is an array (repeated params); money bounds are paisa.
 */
export interface BrowseParams {
	state?: string[];
	district?: string[];
	city?: string[];
	pincode_prefix?: string[];
	business_type?: string[];
	medicine_system?: string[];
	order_value?: string[];
	buy_timeline?: string[];
	tier?: string[];
	product_ranges?: string[];
	dosage_forms?: string[];
	has_drug_licence?: boolean;
	has_gst?: boolean;
	gst_verified?: boolean;
	exclusive?: boolean;
	price_min?: number;
	price_max?: number;
	verified_within_days?: number;
	slots_min?: number;
	q?: string;
	sort?: string;
}

export interface PurchaseListParams {
	state?: string[];
	pricing_mode?: string[];
	tier?: string[];
	purchased_from?: string;
	purchased_to?: string;
	q?: string;
	sort?: string;
}

export interface WalletEntryParams {
	kind?: string[];
	at_from?: string;
	at_to?: string;
	sort?: string;
}

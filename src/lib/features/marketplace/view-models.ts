/**
 * Pure view-model helpers for the marketplace screens: DTO in, render-ready shape out. No fetch, no DOM, no stores.
 * Each reads only the fields a company may see; a lead's real name, mobile, email and tax numbers are not in any
 * answer, and these functions name their inputs one by one so none could come through by accident.
 */
import type { BadgeVariant } from '#lib/components/ui/badge/index.ts';
import {
	formatBps,
	formatDate,
	formatMoney,
	formatMoneyWhole,
	relativeTime
} from '#lib/utils/format.ts';
import {
	BUSINESS_TYPE_LABEL,
	BUY_TIMELINE_LABEL,
	MEDICINE_SYSTEM_LABEL,
	ORDER_VALUE_LABEL,
	profileLabel
} from '#lib/utils/lead-profile-labels.ts';
import type {
	AccountBlock,
	BrowseParams,
	MarketplaceLead,
	MarketplaceLeadDetail,
	Purchase,
	PurchaseListParams,
	Wallet,
	WalletEntry,
	WalletEntryParams
} from './schemas';

/** A price: whole rupees when there are no paise (₹250), exact when there are (₹499.50): a price is never rounded. */
const rupees = (paisa: number): string =>
	paisa % 100 === 0 ? formatMoneyWhole(paisa) : formatMoney(paisa);

/** What the quote says when the account is complimentary (the owner's pilot: no payment gateway yet). */
const FREE_QUOTE_TEXT = 'Free during pilot';

// ── Tier ────────────────────────────────────────────────────────────

const TIER_LABEL: Readonly<Record<string, { label: string; tone: BadgeVariant }>> = {
	standard: { label: 'Standard', tone: 'neutral' },
	priority: { label: 'Priority', tone: 'brand' },
	premium: { label: 'Premium', tone: 'warning' }
};
export const TIER_OPTIONS = Object.entries(TIER_LABEL).map(([value, { label }]) => ({
	value,
	label
}));

/** A tier in words; a tier this table does not know shows as Go sent it, neutral. */
export function tierBadge(tier: string): { label: string; tone: BadgeVariant } {
	return TIER_LABEL[tier] ?? { label: tier, tone: 'neutral' };
}

// ── The quote ───────────────────────────────────────────────────────

interface QuoteText {
	/** the account is complimentary: the lead costs nothing now */
	free: boolean;
	/** "Free during pilot", or the price in rupees */
	text: string;
	/** the list price, struck beside a free quote; absent when the price is the quote */
	listText?: string;
}

/** A quote by the caller's account: a complimentary one reads free with the list price beside it. */
function quoteText(q: {
	pricing_mode: 'complimentary' | 'paid';
	amount_paisa: number;
	list_price_paisa: number;
}): QuoteText {
	return q.pricing_mode === 'complimentary'
		? { free: true, text: FREE_QUOTE_TEXT, listText: rupees(q.list_price_paisa) }
		: { free: false, text: rupees(q.amount_paisa) };
}

// ── The card ────────────────────────────────────────────────────────

export interface LeadCard {
	id: string;
	/** the masked name: first letter and `***` per word, trade words kept */
	title: string;
	/** "City, District", the District dropped when it repeats the city */
	place: string;
	state: string;
	/** the masked pincode, `411***` */
	pincode: string;
	tier: { label: string; tone: BadgeVariant };
	quote: QuoteText;
	slots: { text: string; bought: number; total: number; left: number };
	verifiedAgo: string;
	/** when it was last verified, as words ("17 days ago") */
	verifiedWhen: string;
	/** how much is known and proven about the lead, out of 100 */
	quality: string;
	gstVerified: boolean;
	/** the facts a company can filter by: business, medicine system, ranges, dosage forms, order value, timeline, licence, GST */
	chips: string[];
}

/** "3 of 6 bought", or "Exclusive" when the lead is sold to one company only. */
export function slotsText(l: { exclusive: boolean; buyers: number; sale_limit: number }): string {
	return l.exclusive ? 'Exclusive' : `${l.buyers} of ${l.sale_limit} bought`;
}

const placeOf = (l: { city: string; district: string }): string =>
	[l.city, l.district && l.district !== l.city ? l.district : '']
		.filter((p) => p !== '')
		.join(', ');

const profileChips = (l: MarketplaceLead): string[] =>
	[
		profileLabel(BUSINESS_TYPE_LABEL, l.business_type),
		profileLabel(MEDICINE_SYSTEM_LABEL, l.medicine_system),
		...(l.product_ranges ?? []),
		...(l.dosage_forms ?? []),
		profileLabel(ORDER_VALUE_LABEL, l.order_value),
		profileLabel(BUY_TIMELINE_LABEL, l.buy_timeline),
		l.has_drug_licence ? 'Drug licence' : undefined,
		l.has_gst ? (l.gst_verified ? 'GST verified' : 'GST') : undefined
	].filter((c): c is string => c !== undefined);

export function toLeadCard(l: MarketplaceLead, now: Date = new Date()): LeadCard {
	return {
		id: l.id,
		title: l.masked_name,
		place: placeOf(l),
		state: l.state,
		pincode: l.pincode_masked,
		tier: tierBadge(l.tier),
		quote: quoteText(l.quote),
		slots: { text: slotsText(l), bought: l.buyers, total: l.sale_limit, left: l.slots_left },
		verifiedAgo: `Verified ${relativeTime(l.last_verified_at, now)}`,
		verifiedWhen: relativeTime(l.last_verified_at, now),
		quality: `Quality ${l.quality_score} of 100`,
		gstVerified: l.gst_verified,
		chips: profileChips(l)
	};
}

/** The sentence under a card's title in the list: where, and what it costs. */
export const cardSub = (c: LeadCard): string =>
	[c.place, c.state, c.pincode].filter((p) => p !== '').join(' · ');

export interface LeadDetailView extends LeadCard {
	note: string;
	consentRecorded: boolean;
	/** dates and outcomes only: never notes, never who called */
	history: Array<{ at: string; outcome: string }>;
	breakdown: Array<{ label: string; text: string; strike?: boolean }>;
	owned: boolean;
	purchase: PurchaseView | null;
}

const OUTCOME_LABEL: Readonly<Record<string, string>> = {
	verified: 'Verified',
	rejected: 'Rejected',
	busy: 'Busy',
	callback_requested: 'Callback requested',
	no_answer: 'No answer',
	interested: 'Interested',
	wrong_number: 'Wrong number',
	not_interested: 'Not interested'
};
const outcomeText = (o: string): string => OUTCOME_LABEL[o] ?? o.replace(/_/g, ' ');

export function toLeadDetail(d: MarketplaceLeadDetail, now: Date = new Date()): LeadDetailView {
	const b = d.quote_breakdown;
	const free = b.pricing_mode === 'complimentary';
	return {
		...toLeadCard(d, now),
		note: d.public_note,
		consentRecorded: d.consent_recorded,
		history: d.verification_calls.map((c) => ({
			at: formatDate(c.at),
			outcome: outcomeText(c.outcome)
		})),
		breakdown: [
			{ label: 'Base price', text: rupees(b.base_paisa) },
			...(b.volume_discount_bps > 0
				? [{ label: 'Volume discount', text: formatBps(b.volume_discount_bps) }]
				: []),
			{ label: 'List price', text: rupees(b.list_price_paisa), strike: free },
			{ label: 'You pay', text: free ? FREE_QUOTE_TEXT : rupees(b.amount_paisa) }
		],
		owned: d.owned,
		purchase: d.purchase ? toPurchaseView(d.purchase) : null
	};
}

// ── A purchase ──────────────────────────────────────────────────────

type PurchaseStateLabel = 'Confirming' | 'Bought' | 'Failed';

export interface PurchaseView {
	id: string;
	leadId: string;
	state: Purchase['state'];
	stateLabel: PurchaseStateLabel;
	stateTone: BadgeVariant;
	/** pending: the saga has not finished, which is not a failure */
	confirming: boolean;
	/** a purchase that ended, or is pending past 5 minutes: it can be tried again */
	stalled: boolean;
	failureCode: string | null;
	crmLeadId: string | null;
	/** the purchase joined a lead the company already had */
	linkedExisting: boolean;
	price: QuoteText;
	boughtAt: string;
	buyerMembershipId: string;
	/** the lead as the company saw it; gone for a failed purchase (the lead is released) */
	lead: {
		title: string;
		place: string;
		state: string;
		tier: { label: string; tone: BadgeVariant };
	} | null;
}

const PURCHASE_STATE: Record<Purchase['state'], { label: PurchaseStateLabel; tone: BadgeVariant }> =
	{
		pending: { label: 'Confirming', tone: 'warning' },
		confirmed: { label: 'Bought', tone: 'success' },
		failed: { label: 'Failed', tone: 'danger' }
	};

export function toPurchaseView(p: Purchase): PurchaseView {
	const s = PURCHASE_STATE[p.state];
	const price: QuoteText =
		p.pricing_mode === 'complimentary'
			? { free: true, text: 'Free', listText: rupees(p.list_price_paisa) }
			: { free: false, text: rupees(p.amount_paisa ?? p.list_price_paisa) };
	return {
		id: p.id,
		leadId: p.lead_id,
		state: p.state,
		stateLabel: s.label,
		stateTone: s.tone,
		confirming: p.state === 'pending',
		stalled: p.stalled,
		failureCode: p.failure_code,
		crmLeadId: p.crm_lead_id,
		linkedExisting: p.crm_linked_existing,
		price,
		boughtAt: formatDate(p.purchased_at),
		buyerMembershipId: p.buyer_membership_id,
		lead: p.lead
			? {
					title: p.lead.masked_name,
					place: placeOf(p.lead),
					state: p.lead.state,
					tier: tierBadge(p.lead.tier)
				}
			: null
	};
}

/** A purchase row: who bought it comes by name from the member directory, "You" for the caller. */
export function toPurchaseRow(
	p: Purchase,
	memberName: (membershipId: string) => string
): PurchaseView & { boughtBy: string; rowTitle: string } {
	const view = toPurchaseView(p);
	return {
		...view,
		boughtBy: memberName(p.buyer_membership_id),
		// a failed purchase released its slot: the lead is back on sale, so it is not "no longer on sale"
		rowTitle:
			view.lead?.title ??
			(p.state === 'failed' ? 'Purchase did not go through' : 'A lead no longer on sale')
	};
}

/** The purchase is settled for the watch: confirmed AND linked into the CRM, or failed. */
export const purchaseSettled = (p: Pick<Purchase, 'state' | 'crm_lead_id'>): boolean =>
	p.state === 'failed' || (p.state === 'confirmed' && p.crm_lead_id !== null);

// ── The lead account ────────────────────────────────────────────────

export interface WalletView {
	modeText: string;
	/** "38 of 50 left", "Unlimited" (a complimentary account with no total) or empty (paid) */
	allowanceText: string;
	endsText: string;
	capText: string;
	usedTodayText: string;
	/** today's use as a number, and the date the allowance ends: the cards' values (their words are the labels) */
	usedToday: string;
	endsOn: string;
	/** the rupee balance is shown under paid mode only */
	paid: boolean;
	/** the allowance as a meter: absent when unlimited or paid */
	meter: { value: number; max: number } | null;
	balanceText: string;
}

export function toWallet(w: Wallet): WalletView {
	const complimentary = w.mode === 'complimentary';
	const total = w.allowance_total;
	// one number for the words and the meter: what Go says is left
	const left = total === null ? null : (w.allowance_left ?? Math.max(total - w.allowance_used, 0));
	return {
		modeText: complimentary ? FREE_QUOTE_TEXT : 'Paid leads',
		allowanceText: !complimentary ? '' : total === null ? 'Unlimited' : `${left} of ${total} left`,
		endsText: w.ends_on ? `Ends ${formatDate(`${w.ends_on}T00:00:00+05:30`)}` : 'No end date',
		capText: w.daily_cap === null ? 'No daily limit' : `${w.daily_cap} a day`,
		usedTodayText: `${w.used_today} used today`,
		usedToday: String(w.used_today),
		endsOn: w.ends_on ? formatDate(`${w.ends_on}T00:00:00+05:30`) : 'No end date',
		paid: !complimentary,
		meter: complimentary && total !== null ? { value: left ?? 0, max: total } : null,
		balanceText: rupees(w.balance_paisa)
	};
}

export interface WalletEntryRow {
	id: string;
	at: string;
	kindText: 'Free lead' | 'Purchase';
	/** the lead as the company saw it, or empty once it no longer owns it */
	lead: string;
	listPriceText: string;
	amountText: string;
	balanceAfterText: string;
	allowanceUsedAfter: number;
}

export function toWalletEntry(e: WalletEntry): WalletEntryRow {
	return {
		id: e.id,
		at: formatDate(e.at),
		kindText: e.kind === 'complimentary_use' ? 'Free lead' : 'Purchase',
		lead: e.lead ? [e.lead.masked_name, e.lead.city].filter((p) => p !== '').join(', ') : '',
		listPriceText: rupees(e.list_price_paisa),
		amountText: e.amount_paisa === 0 ? 'Free' : rupees(e.amount_paisa),
		balanceAfterText: rupees(e.balance_after_paisa),
		allowanceUsedAfter: e.allowance_used_after
	};
}

/**
 * Why buying is blocked right now, or null: Go's own answer first (`block` of the wallet, `account_block` of a browse
 * page: it already counted the day in IST), and when the wallet read is a little old, the dates it carries (an ended
 * allowance, a used-up total, a reached daily cap) decide, so the button never offers a buy Go would refuse. One
 * function for the banner, the card, the detail and the dialog.
 */
export function allowanceBlock(
	w: Pick<
		Wallet,
		'block' | 'allowance_left' | 'allowance_total' | 'ends_on' | 'daily_cap' | 'used_today'
	>,
	todayIst: string
): AccountBlock | null {
	if (w.block) return w.block;
	if (w.ends_on !== null && w.ends_on < todayIst) return 'entitlement_ended';
	if (w.allowance_total !== null && (w.allowance_left ?? 1) <= 0) return 'allowance_exhausted';
	if (w.daily_cap !== null && w.used_today >= w.daily_cap) return 'daily_cap_reached';
	return null;
}

// ── Queries ─────────────────────────────────────────────────────────

const positive = (v: string | undefined): number | undefined => {
	const n = Number(v);
	return v !== undefined && /^\d+$/.test(v) && Number.isSafeInteger(n) ? n : undefined;
};
const list = (v: string[] | undefined): string[] | undefined => {
	const kept = (v ?? [])
		.map((x) => x.trim())
		.filter((x, i, all) => x !== '' && all.indexOf(x) === i);
	return kept.length > 0 ? kept : undefined;
};
const yes = (v: string | undefined): true | undefined => (v === 'true' ? true : undefined);
const clean = (v: string | undefined): string | undefined => v?.trim() || undefined;
/** Go's search is 2 to 100 characters: shorter is not sent. */
const search = (v: string | undefined): string | undefined => {
	const q = clean(v);
	return q !== undefined && q.length >= 2 ? q.slice(0, 100) : undefined;
};

/** What the URL holds for the storefront. A repeatable filter is a list (any of). */
export type MarketplaceFilterValues = {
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
	has_drug_licence?: string;
	has_gst?: string;
	gst_verified?: string;
	exclusive?: string;
	/** the list price bounds, in paisa (the bar types rupees) */
	price_min?: string;
	price_max?: string;
	verified_within_days?: string;
	slots_min?: string;
};

/** What the URL holds for the browse list (`filter-fields.ts`), as Go's params. A hand-edited value is not sent. */
export function browseParams(f: MarketplaceFilterValues, q?: string, sort?: string): BrowseParams {
	const verified = positive(f.verified_within_days);
	const params: BrowseParams = {
		state: list(f.state),
		district: list(f.district),
		city: list(f.city),
		pincode_prefix: list(f.pincode_prefix)?.filter((p) => /^\d{3}$/.test(p)),
		business_type: list(f.business_type),
		medicine_system: list(f.medicine_system),
		order_value: list(f.order_value),
		buy_timeline: list(f.buy_timeline),
		tier: list(f.tier),
		product_ranges: list(f.product_ranges),
		dosage_forms: list(f.dosage_forms),
		has_drug_licence: yes(f.has_drug_licence),
		has_gst: yes(f.has_gst),
		gst_verified: yes(f.gst_verified),
		exclusive: yes(f.exclusive),
		price_min: positive(f.price_min),
		price_max: positive(f.price_max),
		verified_within_days:
			verified !== undefined && [7, 30, 90].includes(verified) ? verified : undefined,
		slots_min: positive(f.slots_min),
		q: search(q),
		sort: clean(sort)
	};
	return compact(params);
}

/** Go's repeated multi-value params allow at most 25 values: the surplus is not sent (the filter bar caps its own). */
const compact = <T extends object>(params: T): T =>
	Object.fromEntries(
		Object.entries(params).filter(
			([, v]) => v !== undefined && !(Array.isArray(v) && v.length === 0)
		)
	) as T;

export function purchaseListParams(
	f: {
		state?: string[];
		pricing_mode?: string[];
		tier?: string[];
		purchased_from?: string;
		purchased_to?: string;
	},
	q?: string,
	sort?: string
): PurchaseListParams {
	return compact({
		state: list(f.state),
		pricing_mode: list(f.pricing_mode),
		tier: list(f.tier),
		purchased_from: clean(f.purchased_from),
		purchased_to: clean(f.purchased_to),
		q: search(q),
		sort: clean(sort)
	});
}

export function walletEntryParams(
	f: { kind?: string[]; at_from?: string; at_to?: string },
	sort?: string
): WalletEntryParams {
	return compact({
		kind: list(f.kind),
		at_from: clean(f.at_from),
		at_to: clean(f.at_to),
		sort: clean(sort)
	});
}

// ── What the pane says about a purchase ─────────────────────────────

export interface PurchaseStatus {
	tone: 'info' | 'success' | 'danger';
	text: string;
	/** the CRM lead the purchase became, once linked: the pane offers "Open in Leads" */
	crmLeadId: string | null;
	/** the buy is still in flight: Buy stays off */
	busy: boolean;
}

/**
 * The pane's line for a purchase: confirming while Go's worker works, bought once the lead is in the CRM, the refusal's
 * sentence when it failed, and "still confirming" when the watch ran out of time (the purchase is in My purchases).
 * `failureText` is the sentence for Go's code (the caller owns the locale lookup).
 */
export function purchaseStatus(
	p: Pick<Purchase, 'state' | 'crm_lead_id' | 'failure_code'> | null,
	watch: 'idle' | 'watching' | 'settled' | 'timed-out',
	failureText: (code: string | null) => string
): PurchaseStatus | null {
	if (p?.state === 'failed')
		return { tone: 'danger', text: failureText(p.failure_code), crmLeadId: null, busy: false };
	if (p?.state === 'confirmed' && p.crm_lead_id !== null)
		return {
			tone: 'success',
			text: 'Bought. The lead is in your Leads.',
			crmLeadId: p.crm_lead_id,
			busy: false
		};
	if (watch === 'timed-out')
		return {
			tone: 'info',
			text: 'Still confirming. It will appear in My purchases.',
			crmLeadId: null,
			// the timeout changes the sentence, not the fact: the purchase is still pending, so Buy stays off
			busy: p === null || !purchaseSettled(p as Pick<Purchase, 'state' | 'crm_lead_id'>)
		};
	if (p !== null || watch === 'watching')
		return { tone: 'info', text: 'Confirming…', crmLeadId: null, busy: true };
	return null;
}

/** Who bought: "You" for the caller, the member's name from the directory, "A teammate" when the directory is refused. */
export function buyerName(
	membershipId: string,
	me: string,
	names: ReadonlyMap<string, { display_name: string }> | undefined
): string {
	if (membershipId === me) return 'You';
	return names?.get(membershipId)?.display_name ?? 'A teammate';
}

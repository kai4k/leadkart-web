/** Pure view-model helpers for the Supply console: DTO in, render-ready shape out. */
import type { BadgeVariant } from '#lib/components/ui/badge/index.ts';
import { businessInstant } from '#lib/utils/business-time.ts';
import { phoneLabel } from '#lib/utils/indian-formats.ts';
import {
	BUSINESS_TYPE_LABEL,
	BUY_TIMELINE_LABEL,
	MEDICINE_SYSTEM_LABEL,
	ORDER_VALUE_LABEL,
	profileLabel
} from '#lib/utils/lead-profile-labels.ts';
import { formatDate, formatDateTime, formatMoneyWhole, plural } from '#lib/utils/format.ts';
import { paiseToRupees, rupeesToPaise } from '#lib/utils/money.ts';
import { SEARCH_MAX, serverSearchText } from '#lib/utils/search-text.ts';
import type { SupplyView } from './views';
import type {
	ApproveUploadBody,
	CatalogueDetail,
	CatalogueLead,
	CatalogueListParams,
	EditListingBody,
	LeadBuyer,
	SetTierBody,
	SetDiscountRuleBody,
	DiscountRule,
	Entitlement,
	PilotListParams,
	SetEntitlementBody,
	SetEntitlementValues,
	CallOutcome,
	ContactFormValues,
	ContactCall,
	ContactDetail,
	ContactListParams,
	ContactRow,
	ContactState,
	ContactUpload,
	LogCallBody,
	RejectBody,
	Tier,
	TierCode,
	VerifyBody
} from './schemas';

export const CONTACT_STATE_LABEL: Record<ContactState, string> = {
	new: 'New',
	in_call: 'In call',
	busy: 'Busy',
	verified: 'Verified',
	rejected: 'Rejected'
};

const STATE_TONE: Record<ContactState, BadgeVariant> = {
	new: 'outline',
	in_call: 'brand',
	busy: 'warning',
	verified: 'success',
	rejected: 'secondary'
};

export const TIER_LABEL: Record<TierCode, string> = {
	standard: 'Standard',
	priority: 'Priority',
	premium: 'Premium'
};

export const OUTCOME_LABEL: Record<CallOutcome, string> = {
	verified: 'Verified',
	rejected: 'Rejected',
	busy: 'Busy, call later',
	no_answer: 'No answer',
	wrong_number: 'Wrong number'
};

export const REJECT_REASON_LABEL: Record<RejectBody['reason_code'], string> = {
	wrong_number: 'Wrong number',
	not_a_buyer: 'Not a buyer',
	no_consent: 'Did not agree to share their number',
	duplicate: 'Duplicate',
	unreachable: 'Could not be reached',
	other: 'Other'
};

const TIER_TONE: Record<TierCode, BadgeVariant> = {
	standard: 'secondary',
	priority: 'brand',
	premium: 'warning'
};

/** The queue is the contacts still to be decided. */
const QUEUE_STATES: ContactState[] = ['new', 'in_call', 'busy'];

export function contactListParams(
	view: SupplyView,
	f: {
		state?: string[];
		callback_due?: string;
		state_geo?: string;
		city?: string;
		created_from?: string;
		created_to?: string;
	},
	search?: string,
	sort?: string
): ContactListParams {
	const typed = (search ?? '').trim().slice(0, SEARCH_MAX);
	const q = typed.length >= 2 ? typed : undefined;
	// the queue has one filter of its own (callbacks due): what else a URL holds is not its
	const own: typeof f = view === 'queue' ? { callback_due: f.callback_due } : f;
	const state = view === 'queue' ? QUEUE_STATES : (f.state as ContactState[] | undefined);
	const out: ContactListParams = {
		state: state?.length ? state : undefined,
		callback_due: own.callback_due === 'true' ? true : undefined,
		state_geo: own.state_geo || undefined,
		city: own.city || undefined,
		created_from: own.created_from || undefined,
		created_to: own.created_to || undefined,
		q,
		// a search is answered in Go's order for it (by name, or the number's holders): any other sort is refused
		sort: q ? undefined : sort || undefined
	};
	return Object.fromEntries(
		Object.entries(out).filter(([, v]) => v !== undefined)
	) as ContactListParams;
}

/** The place line of a contact: the city and state typed on it. */
export const contactPlace = (c: { city?: string; state_geo?: string }): string =>
	[c.city, c.state_geo].filter(Boolean).join(', ');

export function toContactRow(c: ContactRow) {
	const callback = c.state === 'busy' && c.callback_at ? formatDateTime(c.callback_at) : '';
	return {
		id: c.id,
		name: c.contact_name,
		mobile: c.mobile_e164,
		place: contactPlace(c),
		callback: callback ? `Call back ${callback}` : '',
		stateLabel: CONTACT_STATE_LABEL[c.state],
		stateTone: STATE_TONE[c.state],
		doNotContact: c.do_not_contact
	};
}

export const stateBadge = (state: ContactState) => ({
	label: CONTACT_STATE_LABEL[state],
	tone: STATE_TONE[state]
});

/** What may be done to a contact. Go refuses the same things; a button it would refuse is not offered. */
export function contactActions(c: ContactDetail) {
	const open = c.state === 'new' || c.state === 'in_call' || c.state === 'busy';
	const workable = open && !c.do_not_contact;
	return {
		call: workable,
		verify: workable,
		reject: open,
		edit: workable,
		markDnc: !c.do_not_contact,
		liftDnc: c.do_not_contact
	};
}

/** A verified contact whose lead Go is still making. */
export const contactStatusLine = (c: ContactDetail): string | undefined =>
	c.publishing ? 'Publishing…' : undefined;

/** The one consent question, word for word (design call 10). */
export const consentQuestion = (saleLimit: number): string =>
	`May we share your number with up to ${saleLimit} pharma companies who may call you about supplies?`;

/** What a tier brings to the verify form: its sale limit, and what an empty price override sells at. */
export function verifyDefaults(tiers: readonly Tier[], code: string) {
	const tier = tiers.find((t) => t.code === code);
	if (!tier) return undefined;
	return {
		saleLimit: tier.default_sale_limit,
		priceHint: `Leave empty to sell at the tier price, ${formatMoneyWhole(tier.base_price_paisa)}.`
	};
}

export const tierOptions = (tiers: readonly Tier[]) =>
	tiers.map((t) => ({ value: t.code, label: TIER_LABEL[t.code] }));

/** The tier, sale limit and price override as typed, as Go takes them (no override: the tier's price). */
function tierTermsBody(v: { tier: TierCode; sale_limit: number; price_override: string }) {
	const rupees = v.price_override.trim();
	return {
		tier: v.tier,
		sale_limit: v.sale_limit,
		...(rupees ? { price_override_paisa: rupeesToPaise(Number(rupees)) } : {})
	};
}

export const approveUploadBody = (v: {
	tier: TierCode;
	sale_limit: number;
	price_override: string;
	reason: string;
}): ApproveUploadBody => ({ ...tierTermsBody(v), reason: v.reason.trim() });

export function verifyBody(v: {
	tier: TierCode;
	sale_limit: number;
	price_override: string;
	gst_verified: boolean;
	consent_given: boolean;
	public_note: string;
}): VerifyBody {
	const note = v.public_note.trim();
	return {
		...tierTermsBody(v),
		gst_verified: v.gst_verified,
		consent_given: v.consent_given,
		...(note ? { public_note: note } : {})
	};
}

export function logCallBody(v: {
	outcome: CallOutcome;
	notes: string;
	consent: '' | 'yes' | 'no';
	callback_date: string;
	callback_from: string;
	callback_to: string;
}): LogCallBody {
	const notes = v.notes.trim();
	const window =
		v.outcome === 'busy'
			? {
					callback_window_start_at: businessInstant(v.callback_date, v.callback_from),
					callback_window_end_at: businessInstant(v.callback_date, v.callback_to)
				}
			: {};
	return {
		outcome: v.outcome,
		...(notes ? { notes } : {}),
		...window,
		...(v.consent ? { consent_given: v.consent === 'yes' } : {})
	};
}

export function callEntry(call: ContactCall, by: (membershipId: string) => string) {
	const consent =
		call.consent_given === null
			? ''
			: call.consent_given
				? 'Agreed to share their number'
				: 'Did not agree to share their number';
	const window = call.callback_window
		? `Call back ${formatDateTime(call.callback_window.start_at)}`
		: '';
	return {
		id: call.id,
		title: OUTCOME_LABEL[call.outcome],
		time: formatDateTime(call.logged_at),
		datetime: call.logged_at,
		accent: 'primary' as const,
		lines: [by(call.logged_by_membership_id), call.notes, window, consent].filter(Boolean)
	};
}

/** The Add and Edit forms' starting values: the contact's own, or an empty form. The choices start unpicked. */
export function contactFormValues(c?: ContactDetail): ContactFormValues {
	const pick = <T extends string>(wire: string | undefined) => (wire ?? '') as T;
	return {
		contact_name: c?.contact_name ?? '',
		mobile_e164: c?.mobile_e164 ?? '',
		email: c?.email ?? '',
		pincode: c?.pincode ?? '',
		city: c?.city ?? '',
		district: c?.district ?? '',
		state: c?.state_geo ?? '',
		street: c?.street ?? '',
		has_drug_licence: c?.has_drug_licence ?? false,
		has_gst: c?.has_gst ?? false,
		gst_number: c?.gst_number ?? '',
		has_pan: c?.has_pan ?? false,
		pan_number: c?.pan_number ?? '',
		business_type: pick(c?.business_type),
		medicine_system: pick(c?.medicine_system),
		product_ranges: [...(c?.product_ranges ?? [])],
		dosage_forms: [...(c?.dosage_forms ?? [])],
		order_value: pick(c?.order_value),
		buy_timeline: pick(c?.buy_timeline)
	};
}

const yesNo = (v: boolean) => (v ? 'Yes' : 'No');

/** Everything typed in on a contact, in the order the Add and Edit sheets ask for it. */
export function contactFacts(c: ContactDetail) {
	const fact = (label: string, value: string | undefined) => ({ label, value });
	return [
		fact('Mobile', phoneLabel(c.mobile_e164)),
		fact('Email', c.email),
		fact('Place', contactPlace(c)),
		fact('District', c.district),
		fact('PIN code', c.pincode),
		fact('Address', c.street),
		fact('Business', profileLabel(BUSINESS_TYPE_LABEL, c.business_type)),
		fact('Medicine system', profileLabel(MEDICINE_SYSTEM_LABEL, c.medicine_system)),
		fact('Expected order', profileLabel(ORDER_VALUE_LABEL, c.order_value)),
		fact('Wants to buy', profileLabel(BUY_TIMELINE_LABEL, c.buy_timeline)),
		fact('Drug licence', yesNo(c.has_drug_licence)),
		fact('GST', c.has_gst ? c.gst_number || 'Yes' : 'No'),
		fact('PAN', c.has_pan ? c.pan_number || 'Yes' : 'No'),
		fact('Products', c.product_ranges?.join(', ')),
		fact('Dosage forms', c.dosage_forms?.join(', ')),
		fact('Added', formatDateTime(c.created_at))
	];
}

// ── Uploads ─────────────────────────────────────────────────────────

const UPLOAD_STATE: Record<ContactUpload['state'], { label: string; tone: BadgeVariant }> = {
	open: { label: 'Open', tone: 'outline' },
	approving: { label: 'Approving', tone: 'warning' },
	approved: { label: 'Approved', tone: 'success' }
};

export const uploadBadge = (u: ContactUpload) => UPLOAD_STATE[u.state];

const contactsAdded = (u: ContactUpload) => `${u.created} of ${u.rows} rows added`;

export function toUploadRow(u: ContactUpload) {
	return {
		id: u.id,
		name: u.file_name,
		sub: contactsAdded(u),
		uploaded: formatDate(u.uploaded_at),
		...uploadBadge(u)
	};
}

/** An upload is approved once; while Go verifies its contacts one by one, how far it has got. */
export function uploadApproval(u: ContactUpload): { canApprove: boolean; progress?: string } {
	if (u.state === 'open') return { canApprove: true };
	if (u.state !== 'approving' || !u.state_counts) return { canApprove: false };
	return {
		canApprove: false,
		progress: `Approving… ${u.state_counts.verified} of ${u.created} verified`
	};
}

/** Its contacts by the state each is in. */
export const uploadStateFacts = (u: ContactUpload) =>
	u.state_counts
		? (Object.keys(CONTACT_STATE_LABEL) as ContactState[]).map((state) => ({
				label: CONTACT_STATE_LABEL[state],
				value: String(u.state_counts?.[state] ?? 0)
			}))
		: [];

export function uploadFacts(u: ContactUpload, by: (membershipId: string) => string) {
	return [
		{ label: 'Uploaded by', value: by(u.uploaded_by_membership_id) },
		{ label: 'Uploaded', value: formatDateTime(u.uploaded_at) },
		{ label: 'Contacts', value: contactsAdded(u) }
	];
}

export function approvalFacts(
	approval: NonNullable<ContactUpload['approval']>,
	by: (membershipId: string) => string
) {
	const override = approval.price_override_paisa;
	return [
		{ label: 'Tier', value: profileLabel(TIER_LABEL, approval.tier) },
		{
			label: 'Sale limit',
			value: approval.sale_limit === null ? 'The tier limit' : String(approval.sale_limit)
		},
		{ label: 'Price', value: override === null ? 'The tier price' : formatMoneyWhole(override) },
		{ label: 'Approved by', value: by(approval.by) },
		{ label: 'Approved', value: formatDateTime(approval.at) },
		{ label: 'Reason', value: approval.reason }
	];
}

// ── Catalogue ───────────────────────────────────────────────────────

export function catalogueListParams(
	f: {
		listing_state?: string[];
		availability?: string[];
		tier?: string[];
		verified_via?: string[];
		gst_verified?: string;
		verified_from?: string;
		verified_to?: string;
	},
	search?: string,
	sort?: string
): CatalogueListParams {
	const typed = (search ?? '').trim().slice(0, SEARCH_MAX);
	const q = typed.length >= 2 ? typed : undefined;
	const list = (v?: string[]) => (v?.length ? v : undefined);
	const out: CatalogueListParams = {
		listing_state: list(f.listing_state),
		availability: list(f.availability),
		tier: list(f.tier),
		verified_via: list(f.verified_via),
		gst_verified: f.gst_verified === 'true' ? true : undefined,
		verified_from: f.verified_from || undefined,
		verified_to: f.verified_to || undefined,
		q,
		sort: q ? undefined : sort || undefined
	};
	return Object.fromEntries(
		Object.entries(out).filter(([, v]) => v !== undefined)
	) as CatalogueListParams;
}

const slotsLabel = (l: Pick<CatalogueLead, 'slots_left' | 'sale_limit'>) =>
	l.slots_left > 0 ? `${l.slots_left} of ${l.sale_limit} left` : 'Sold out';

export function toCatalogueRow(l: CatalogueLead) {
	return {
		id: l.id,
		name: l.contact_name,
		mobile: l.mobile_e164,
		place: [l.city, l.state].filter(Boolean).join(', '),
		tierLabel: TIER_LABEL[l.tier],
		tierTone: TIER_TONE[l.tier],
		price: formatMoneyWhole(l.current_price_paisa),
		slots: slotsLabel(l),
		bought: plural(l.purchase_count, 'company', 'companies'),
		verified: formatDate(l.last_verified_at),
		unlisted: l.listing_state === 'unlisted'
	};
}

/** What staff may do to a listing. A number marked do-not-contact is neither relisted nor re-verified. */
export function listingActions(l: Pick<CatalogueLead, 'listing_state' | 'do_not_contact'>) {
	const listed = l.listing_state === 'listed';
	return {
		unlist: listed,
		relist: !listed && !l.do_not_contact,
		reverify: !l.do_not_contact
	};
}

export function listingFacts(l: CatalogueDetail) {
	const fact = (label: string, value: string | undefined) => ({ label, value });
	const override = l.price_override_paisa;
	return [
		fact('Mobile', phoneLabel(l.mobile_e164)),
		fact('Email', l.email),
		fact('Place', [l.city, l.district, l.state].filter(Boolean).join(', ')),
		fact('PIN code', l.pincode),
		fact('Address', l.street),
		fact('Price', formatMoneyWhole(l.current_price_paisa)),
		fact('Price set by', override === null ? 'The tier' : 'This lead'),
		fact('Buyers', `${l.purchase_count} of ${l.sale_limit}`),
		fact('Business', profileLabel(BUSINESS_TYPE_LABEL, l.business_type)),
		fact('Medicine system', profileLabel(MEDICINE_SYSTEM_LABEL, l.medicine_system)),
		fact('Expected order', profileLabel(ORDER_VALUE_LABEL, l.order_value)),
		fact('Wants to buy', profileLabel(BUY_TIMELINE_LABEL, l.buy_timeline)),
		fact('Products', l.product_ranges?.join(', ')),
		fact('Dosage forms', l.dosage_forms?.join(', ')),
		fact('Drug licence', yesNo(l.has_drug_licence)),
		fact('GST', l.gst_verified ? 'Verified' : yesNo(l.has_gst)),
		fact('Public note', l.public_note),
		fact('Last verified', formatDate(l.last_verified_at)),
		fact('Verified', l.verified_via === 'call' ? 'By a call' : 'With an upload')
	];
}

export function buyerRow(b: LeadBuyer) {
	const paid = b.amount_paisa !== null ? formatMoneyWhole(b.amount_paisa) : '';
	const terms =
		b.pricing_mode === 'complimentary' ? 'Free' : b.pricing_mode === 'paid' ? `Paid ${paid}` : '';
	const list =
		b.list_price_paisa !== null ? `List price ${formatMoneyWhole(b.list_price_paisa)}` : '';
	return {
		id: b.tenant_id,
		company: b.company_name,
		date: formatDate(b.purchased_at),
		terms: [terms, list].filter(Boolean).join(', '),
		pending: b.state === 'pending'
	};
}

const rupeeText = (paise: number | null) => (paise === null ? '' : String(paiseToRupees(paise)));

export const editListingValues = (l: CatalogueDetail) => ({
	tier: l.tier,
	sale_limit: l.sale_limit,
	price_override: rupeeText(l.price_override_paisa),
	gst_verified: l.gst_verified,
	public_note: l.public_note ?? '',
	reason: ''
});

/** Only what changed: Go reads an absent field as unchanged, and a null price override as "back to the tier price". */
export function editListingBody(
	v: ReturnType<typeof editListingValues>,
	lead: CatalogueDetail
): EditListingBody {
	const was = editListingValues(lead);
	const price = v.price_override.trim();
	const note = v.public_note.trim();
	const paise = price ? rupeesToPaise(Number(price)) : null;
	return {
		...(v.tier !== was.tier ? { tier: v.tier } : {}),
		...(v.sale_limit !== was.sale_limit ? { sale_limit: v.sale_limit } : {}),
		...(paise !== lead.price_override_paisa ? { price_override_paisa: paise } : {}),
		...(v.gst_verified !== was.gst_verified ? { gst_verified: v.gst_verified } : {}),
		...(note !== was.public_note.trim() ? { public_note: note } : {}),
		reason: v.reason.trim()
	};
}

// ── Tiers ───────────────────────────────────────────────────────────

export const TIER_NOTE = 'Applies to leads published from now on.';

export const tierRow = (t: Tier) => ({
	code: t.code,
	name: TIER_LABEL[t.code],
	saleLimit: t.default_sale_limit,
	price: formatMoneyWhole(t.base_price_paisa),
	changed: formatDate(t.updated_at)
});

export const editTierValues = (t: Tier) => ({
	default_sale_limit: t.default_sale_limit,
	base_price: rupeeText(t.base_price_paisa),
	reason: ''
});

export const editTierBody = (v: {
	default_sale_limit: number;
	base_price: string;
	reason: string;
}): SetTierBody => ({
	default_sale_limit: v.default_sale_limit,
	base_price_paisa: rupeesToPaise(Number(v.base_price.trim())),
	reason: v.reason.trim()
});

/** The wire carries basis points; staff read and type percentages. */
export const discountSummary = (r: DiscountRule) =>
	`Volume discount: ${r.per_share_bps / 100}% off for each company already holding a lead, up to ${r.cap_bps / 100}%.`;

export const DISCOUNT_NOTE =
	"A lead's price follows it from that lead's next purchase or listing change.";

export const editDiscountValues = (r: DiscountRule) => ({
	per_share: String(r.per_share_bps / 100),
	cap: String(r.cap_bps / 100),
	reason: ''
});

export const editDiscountBody = (v: {
	per_share: string;
	cap: string;
	reason: string;
}): SetDiscountRuleBody => ({
	per_share_bps: Math.round(Number(v.per_share) * 100),
	cap_bps: Math.round(Number(v.cap) * 100),
	reason: v.reason.trim()
});

export function pilotListParams(
	f: { mode?: string[]; ended?: string },
	search?: string,
	sort?: string
): PilotListParams {
	const out: PilotListParams = {
		mode: f.mode?.length ? (f.mode as PilotListParams['mode']) : undefined,
		ended: f.ended === 'true' ? true : undefined,
		q: serverSearchText(search ?? ''),
		sort: sort || undefined
	};
	return Object.fromEntries(
		Object.entries(out).filter(([, v]) => v !== undefined)
	) as PilotListParams;
}

export const toPilotRow = (e: Entitlement) => ({
	name: e.company_name,
	mode: e.mode === 'complimentary' ? 'Free' : 'Paid',
	used: String(e.allowance_used),
	left: e.allowance_left === null ? 'Unlimited' : String(e.allowance_left),
	endsOn: e.ends_on === null ? 'No end date' : formatDate(e.ends_on),
	dailyCap: e.daily_cap === null ? 'No cap' : String(e.daily_cap),
	usedToday: String(e.used_today)
});

/** A pilot row opens the company's Marketplace page inside its scope, entered by slug. */
export const pilotEntry = (
	e: Pick<Entitlement, 'slug' | 'company_name'>
): [{ slug: string; display_name: string }, 'operator/scope/marketplace'] => [
	{ slug: e.slug, display_name: e.company_name },
	'operator/scope/marketplace'
];

/** The write replaces the whole entitlement, so the form starts from what the company has. */
export const entitlementValues = (e: Entitlement | null): SetEntitlementValues => ({
	mode: e?.mode ?? 'complimentary',
	allowance: e && e.allowance_total === null ? 'unlimited' : 'limited',
	allowance_total: e?.allowance_total ?? null,
	ends_on: e?.ends_on ?? '',
	daily_cap: e?.daily_cap ?? null,
	reason: ''
});

export const entitlementBody = (values: SetEntitlementValues): SetEntitlementBody => ({
	mode: values.mode,
	allowance_total: values.allowance === 'unlimited' ? null : values.allowance_total,
	ends_on: values.ends_on === '' ? null : values.ends_on,
	daily_cap: values.daily_cap,
	reason: values.reason.trim()
});

export const entitlementFacts = (e: Entitlement) => {
	const row = toPilotRow(e);
	return [
		{ label: 'Buys', value: row.mode },
		{ label: 'Leads used', value: row.used },
		{ label: 'Leads left', value: row.left },
		{ label: 'Ends on', value: row.endsOn },
		{ label: 'Daily cap', value: row.dailyCap },
		{ label: 'Used today', value: row.usedToday }
	];
};

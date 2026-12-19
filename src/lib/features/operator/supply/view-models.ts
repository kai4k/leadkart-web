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
import { formatDate, formatDateTime, formatMoneyWhole } from '#lib/utils/format.ts';
import { rupeesToPaise } from '#lib/utils/money.ts';
import { SEARCH_MAX } from '#lib/utils/search-text.ts';
import type { SupplyView } from './views';
import type {
	ApproveUploadBody,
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

const TIER_LABEL: Record<TierCode, string> = {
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
		reject: workable,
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

/**
 * Pure view-model helpers for the leads screens: DTO in, render-ready shape out. No fetch, no DOM, no stores.
 * Names arrive as a lookup (`nameOf`), never fetched here.
 */
import { bulkRequestKey as requestKey, bulkSummary, bulkToast } from '#lib/utils/bulk.ts';
import { CUSTOMER_WORDS } from '#lib/components/feedback/customer-words.ts';
import type { BadgeVariant } from '#lib/components/ui/badge/index.ts';
import type { TimelineItemAccent } from '#lib/components/ui/index.ts';
import { businessDay, businessInstant } from '#lib/utils/business-time.ts';
import { formatDateTime, relativeTime } from '#lib/utils/format.ts';
import {
	BUSINESS_TYPE_LABEL,
	BUY_TIMELINE_LABEL,
	MEDICINE_SYSTEM_LABEL,
	ORDER_VALUE_LABEL
} from '#lib/utils/lead-profile-labels.ts';
import { GST_STATE_OPTIONS, stateText } from '#lib/utils/gst-states.ts';
import { isDateOnly } from '#lib/utils/date-only.ts';
import { phoneLabel, PIN_PATTERN } from '#lib/utils/indian-formats.ts';
import { reminderTypeLabel } from '#lib/utils/reminder-type.ts';
import { journeyStones, type Stone } from '#lib/utils/journey-stones.ts';
import type { TimelineEntry } from '#lib/utils/timeline-entry.ts';
import { isUuid } from '#lib/utils/uuid.ts';
import {
	CALL_OUTCOME_LABEL as CALL_OUTCOMES,
	LEAD_STAGE_LABEL,
	leadStageLabel
} from '#lib/utils/wire-labels.ts';
import {
	LEAD_BILLING_FIELDS,
	type LeadChannel,
	type LeadLicence,
	type LeadLicenceBody,
	leadStageSchema,
	leadTemperatureSchema,
	type BulkChangeResult,
	type BulkSkipCode,
	type CallLogDto,
	type CallOutcome,
	type CreateLeadRequest,
	type CrmLeadDto,
	type LeadNote,
	type LeadStage,
	type LeadTemperature,
	type LostReasonCode,
	type ListLeadsParams,
	type ReminderDto,
	type UpdateLeadRequest
} from './schemas';

type LeadSourceValue = CrmLeadDto['source'];

// ── Stage ───────────────────────────────────────────────────────────

export const STAGE_LABEL: Record<LeadStage, string> = LEAD_STAGE_LABEL;

/** The label of a stage Go named, for a reader that only has the wire string (the handover): an unknown stage shows as sent. */
export const stageLabel = leadStageLabel;

const STAGE_VARIANT: Record<LeadStage, BadgeVariant> = {
	new: 'info',
	contacted: 'brand',
	interested: 'warning',
	negotiation: 'warning',
	converted: 'success',
	lost: 'danger',
	merged: 'neutral'
};
export const stageVariant = (stage: LeadStage): BadgeVariant => STAGE_VARIANT[stage];

/** The journey, in order: the stages a lead moves between by hand, then the win. */
const JOURNEY: readonly LeadStage[] = [
	'new',
	'contacted',
	'interested',
	'negotiation',
	'converted'
];
const OPEN_STAGES = ['new', 'contacted', 'interested', 'negotiation'] as const;

/** Why a lead was lost: Go's closed list, in the words the dialog and the record use. */
export const LOST_REASON_LABEL: Record<LostReasonCode, string> = {
	price: 'Price',
	competitor: 'Went with a competitor',
	no_requirement: 'No requirement',
	not_reachable: 'Could not reach',
	wrong_contact: 'Wrong contact',
	credit_terms: 'Credit terms',
	product_not_available: 'Product not available',
	duplicate: 'Duplicate',
	other: 'Other'
};

/** The stones of the stage stepper. A lost lead shows every stone pending and one more, Lost, in error. */
export const stageStones = (stage: LeadStage): Stone<LeadStage>[] =>
	journeyStones(JOURNEY, stage, (s) => STAGE_LABEL[s], 'lost');

/** The open stages a lead may be moved to by hand. Converted and lost are terminal: they have routes of their own. */
export function stageTargets(stage: LeadStage): Array<(typeof OPEN_STAGES)[number]> {
	return (OPEN_STAGES as readonly LeadStage[]).includes(stage)
		? OPEN_STAGES.filter((s) => s !== stage)
		: [];
}

export const isTerminal = (stage: LeadStage): boolean =>
	stage === 'converted' || stage === 'lost' || stage === 'merged';

// ── Temperature ─────────────────────────────────────────────────────

export const TEMPERATURE_LABEL: Record<LeadTemperature, string> = {
	hot: 'Hot',
	warm: 'Warm',
	cold: 'Cold',
	dead: 'Dead'
};
export const TEMPERATURES = leadTemperatureSchema.options;

// ── Profile labels (Go's enums) ─────────────────────────────────────

export { BUSINESS_TYPE_LABEL, MEDICINE_SYSTEM_LABEL };
/** A profile value in words; Go's `''` ("not given") or nothing is no value. */
const labelOf = <K extends string>(labels: Readonly<Record<K, string>>, v: K | '' | undefined) =>
	v ? labels[v] : undefined;

/** The lead's profile facts in words, for the detail (each absent when not given). */
export function profileLabels(lead: CrmLeadDto) {
	return {
		business: labelOf(BUSINESS_TYPE_LABEL, lead.business_type),
		medicineSystem: labelOf(MEDICINE_SYSTEM_LABEL, lead.medicine_system),
		orderValue: labelOf(ORDER_VALUE_LABEL, lead.order_value),
		buyTimeline: labelOf(BUY_TIMELINE_LABEL, lead.buy_timeline)
	};
}

/** A profile field's choices for the form: "Not given" (Go's `''`), then the labels the lead shows. */
export const profileOptions = <K extends string>(
	labels: Readonly<Record<K, string>>
): Array<{ value: K | ''; label: string }> => [
	{ value: '', label: 'Not given' },
	...(Object.entries(labels) as Array<[K, string]>).map(([value, label]) => ({ value, label }))
];

// ── Display helpers ─────────────────────────────────────────────────

/** "City, State · PIN"; the PIN alone when the place is not given; empty when nothing is. */
export function locationLabel(lead: Pick<CrmLeadDto, 'city' | 'state' | 'pincode'>): string {
	const place = [lead.city, lead.state].filter((s): s is string => Boolean(s)).join(', ');
	return [place, lead.pincode].filter(Boolean).join(' · ');
}

/** The customer's billing details that are filled, for the detail; none for a lead with nothing to bill to. */
export function billingFacts(lead: CrmLeadDto): { label: string; value: string }[] {
	const address = [lead.address_line1, lead.address_line2].filter(Boolean).join(', ');
	const rows: [string, string | undefined][] = [
		['GSTIN', lead.gstin],
		['PAN', lead.pan_number],
		['Address', address],
		['Contact person', lead.contact_person],
		['Email', lead.email],
		['Drug licence numbers', lead.drug_licence_numbers]
	];
	return rows.flatMap(([label, value]) => (value ? [{ label, value }] : []));
}

/** An edit's body: a billing field goes only when it differs from what the lead holds (`''` clears it). */
export function leadPatch(values: CreateLeadRequest, lead: CrmLeadDto): UpdateLeadRequest {
	const patch: UpdateLeadRequest = { ...values };
	for (const key of [...LEAD_BILLING_FIELDS, 'channel', 'campaign'] as const)
		if (values[key] === undefined || values[key] === (lead[key] ?? '')) delete patch[key];
	return patch;
}

/** What a lead without a state says: a quotation's GST needs the customer's state (GOR-I1), so it is named, not hidden. */
export const STATE_NOT_SET = 'State not set';

/** The lead's GST state as "Madhya Pradesh (23)", or that it is not set. */
export const leadStateText = (lead: Pick<CrmLeadDto, 'state_code'>): string =>
	lead.state_code ? stateText(lead.state_code) : STATE_NOT_SET;

const NEVER_CONTACTED = 'Never contacted';

export interface LeadRowVm {
	id: string;
	title: string;
	sub: string;
	stage: LeadStage;
	stageLabel: string;
	stageVariant: BadgeVariant;
	temperature: LeadTemperature;
	temperatureLabel: string;
	/** The owner's name, or "Unassigned" for a lead in the pool. */
	owner: string;
	createdAt: string;
	/** "Contacted 2 days ago", or "Never contacted". */
	lastContacted: string;
	/** "Follow-up tomorrow" for the lead's next pending reminder; absent when it has none. */
	nextFollowUp?: string;
}

export function leadRow(
	lead: CrmLeadDto,
	nameOf: (membershipId: string) => string,
	now: Date = new Date()
): LeadRowVm {
	return {
		id: lead.id,
		title: lead.contact_name,
		sub: [phoneLabel(lead.phone_e164), locationLabel(lead)].filter(Boolean).join(' · '),
		stage: lead.stage,
		stageLabel: STAGE_LABEL[lead.stage],
		stageVariant: STAGE_VARIANT[lead.stage],
		temperature: lead.temperature,
		temperatureLabel: TEMPERATURE_LABEL[lead.temperature],
		owner: lead.assignee_membership_id ? nameOf(lead.assignee_membership_id) : 'Unassigned',
		createdAt: lead.created_at,
		lastContacted: lead.last_contacted_at
			? `Contacted ${relativeTime(lead.last_contacted_at, now)}`
			: NEVER_CONTACTED,
		nextFollowUp: lead.next_follow_up_at
			? `Follow-up ${relativeTime(lead.next_follow_up_at, now)}`
			: undefined
	};
}

/**
 * The row's one sub-line: the owner and the next follow-up first (a narrow pane cuts the end of it: the phone is one tap
 * away on the row), then when the lead was last contacted, then the phone and the place.
 */
export const leadRowSub = (
	r: Pick<LeadRowVm, 'owner' | 'nextFollowUp' | 'lastContacted' | 'sub'>
): string => [r.owner, r.nextFollowUp, r.lastContacted, r.sub].filter(Boolean).join(' · ');

// ── Views and the list query ────────────────────────────────────────

export type LeadView = 'all' | 'mine' | 'unassigned' | 'handover';
/** What the section nav lists: the lists of leads (`LeadView`) and the follow-ups worklist, a route of its own. */
export type LeadNavId = LeadView | 'followups';
export interface LeadViewDef {
	id: LeadNavId;
	label: string;
}

/** What the caller's permissions say about the views (`crm.leads.read_unassigned`; `read_team` or `read_all`). */
export interface LeadViewAccess {
	readUnassigned: boolean;
	readTeamOrAll: boolean;
}

/**
 * The views the section nav offers. A view the caller's permissions cannot read is not listed (hide, never
 * tease): the pool needs `crm.leads.read_unassigned`, the handover queue a team or company read tier.
 */
export function leadViews(access: LeadViewAccess): LeadViewDef[] {
	return [
		{ id: 'all', label: 'All leads' },
		{ id: 'mine', label: 'My leads' },
		{ id: 'followups', label: 'Follow-ups' },
		...(access.readUnassigned ? [{ id: 'unassigned' as const, label: 'Unassigned' }] : []),
		...(access.readTeamOrAll ? [{ id: 'handover' as const, label: 'Needs a new owner' }] : [])
	];
}

/**
 * What the filter bar can set, as it sits in the URL (a repeatable filter is a list of strings, the rest one string).
 * The owner, the team and the typed search are NOT here: a member's id, a name and a phone never go into the address
 * bar (CLAUDE.md rule 10), so they are page state, passed to `leadListParams` on their own.
 */
export type LeadFilterValues = {
	stage?: string[];
	temperature?: string[];
	source?: string[];
	state?: string[];
	city?: string[];
	district?: string[];
	pincode?: string[];
	business_type?: string[];
	medicine_system?: string[];
	product_range?: string[];
	dosage_form?: string[];
	created_from?: string;
	created_to?: string;
	converted_from?: string;
	converted_to?: string;
	last_contacted_from?: string;
	last_contacted_to?: string;
	not_contacted_since?: string;
	follow_up?: string;
	has_phone?: string;
	has_gst?: string;
	has_drug_licence?: string;
	/** a handover or bulk-call id ("the book X left", ADR 0077): a link, never a filter-bar field; shown as a chip */
	handover?: string;
	/** a customer gap an import left ("Complete your data" links here) */
	missing?: string;
};

/** Where a lead came from, as the filter offers it. */
export const LEAD_SOURCE_LABEL: Readonly<Record<LeadSourceValue, string>> = {
	purchased: 'Bought from the marketplace',
	manual: 'Added by us',
	imported: 'Imported from a workbook'
};

/** `v` when it is a key of `table` (a value the filter offers), else absent: a hand-edited link is never sent on. */
const keyOf = <T extends object>(
	table: T,
	v: string | undefined
): (keyof T & string) | undefined =>
	v !== undefined && Object.hasOwn(table, v) ? (v as keyof T & string) : undefined;

const clean = (v: string | undefined): string | undefined => v?.trim() || undefined;

/** A handover id Go accepts (a UUID, sent lower-case), else absent: a hand-edited link is never sent on. */
export const validHandoverId = (v: string | undefined): string | undefined => {
	const id = v?.trim().toLowerCase();
	return id && isUuid(id) ? id : undefined;
};

/**
 * The book a view shows ("the book X left", ADR 0077), the one rule for the query and the page (LVR-M14): a valid
 * hand-over id, never in the pool (a batch names who held the lead, the pool is who holds none: Go refuses both).
 */
export const bookIdOf = (view: LeadView, handover: string | undefined): string | undefined =>
	view === 'unassigned' ? undefined : validHandoverId(handover);

/** How many people hold the book's leads on screen now: the "Assign the whole book" dialog says each loses theirs. */
export function bookHolders(rows: ReadonlyArray<{ assignee_membership_id?: string }>): number {
	return new Set(rows.map((r) => r.assignee_membership_id).filter(Boolean)).size;
}

/**
 * The owner filter needs the member search (`GET /users/search`), which Go opens to `crm.leads.assign`. My leads and
 * Unassigned name their own owner (Go refuses `unassigned` with an `assignee`), so it is offered in the other views.
 */
export const offersOwnerFilter = (view: LeadView, mayAssign: boolean): boolean =>
	mayAssign && (view === 'all' || view === 'handover');

/** The page's own part of the leads query: what is never in the URL. */
export interface LeadPageFilters {
	/** the chosen owners' membership ids */
	owner?: string[];
	/** the chosen team lead's membership id */
	team?: string;
	/** the digits of a phone typed in the search box (`leadSearchParams`) */
	phone?: string;
	/** the contact name typed in the search box */
	name?: string;
}

/** The values of `valid` among `values`, once each, as a list; none: absent. */
const picked = <T extends string>(
	values: string[] | undefined,
	valid: (v: string) => v is T
): T[] | undefined => {
	const kept = (values ?? []).filter((v, i, all): v is T => valid(v) && all.indexOf(v) === i);
	return kept.length > 0 ? kept : undefined;
};
const oneOf =
	<T extends string>(options: readonly T[]) =>
	(v: string): v is T =>
		(options as readonly string[]).includes(v);
/** Free-entry values, trimmed, none empty. */
const typed = (values: string[] | undefined): string[] | undefined => {
	const kept = (values ?? [])
		.map((v) => v.trim())
		.filter((v, i, all) => v !== '' && all.indexOf(v) === i);
	return kept.length > 0 ? kept : undefined;
};
const dateOnly = (v: string | undefined) => (isDateOnly(v) ? v : undefined);
const yes = (v: string | undefined) => (v === 'true' ? true : undefined);

const STATE_CODES = GST_STATE_OPTIONS.map((o) => o.value as string);
export const FOLLOW_UP_LABEL: Record<NonNullable<ListLeadsParams['follow_up']>, string> = {
	overdue: 'Overdue',
	today: 'Today',
	week: 'This week',
	none: 'None'
};

/**
 * The Go query of a view plus its URL filters, the page's own (owners, team, the typed search) and the sort. A value
 * that is no option of its field is read as absent, so a hand-edited link never reaches Go as a refusal. Owners are
 * Go's `owner` and `team`: My leads names the caller, Unassigned is `owner=none` (neither takes a picked owner), the
 * handover queue is `assignee_status=left`.
 */
export function leadListParams(
	view: LeadView,
	f: LeadFilterValues,
	myMembershipId: string,
	{ owner, team, phone, name }: LeadPageFilters = {},
	sort?: string
): ListLeadsParams {
	const ownerParams: Pick<ListLeadsParams, 'owner' | 'team'> =
		view === 'mine'
			? { owner: [myMembershipId] }
			: view === 'unassigned'
				? { owner: ['none'] }
				: { owner: typed(owner), team: clean(team) };
	const params: ListLeadsParams = {
		stage: picked(f.stage, oneOf(leadStageSchema.options)),
		temperature: picked(f.temperature, oneOf(leadTemperatureSchema.options)),
		source: picked(f.source, oneOf(Object.keys(LEAD_SOURCE_LABEL) as LeadSourceValue[])),
		state: picked(f.state, oneOf(STATE_CODES)),
		city: typed(f.city),
		district: typed(f.district),
		pincode: typed(f.pincode)?.filter((p) => PIN_PATTERN.test(p)),
		business_type: picked(f.business_type, oneOf(['PCD', 'ThirdParty'] as const)),
		medicine_system: picked(f.medicine_system, oneOf(['Allopathic', 'Ayurvedic'] as const)),
		product_range: typed(f.product_range),
		dosage_form: typed(f.dosage_form),
		created_from: dateOnly(f.created_from),
		created_to: dateOnly(f.created_to),
		converted_from: dateOnly(f.converted_from),
		converted_to: dateOnly(f.converted_to),
		last_contacted_from: dateOnly(f.last_contacted_from),
		last_contacted_to: dateOnly(f.last_contacted_to),
		not_contacted_since: dateOnly(f.not_contacted_since),
		follow_up: keyOf(FOLLOW_UP_LABEL, f.follow_up),
		has_phone: yes(f.has_phone),
		has_gst: yes(f.has_gst),
		has_drug_licence: yes(f.has_drug_licence),
		...ownerParams,
		name: clean(name),
		phone: clean(phone),
		handover: bookIdOf(view, f.handover),
		missing: keyOf(CUSTOMER_WORDS, f.missing),
		assignee_status: view === 'handover' ? 'left' : undefined,
		sort: clean(sort)
	};
	return Object.fromEntries(
		Object.entries(params).filter(
			([, v]) => v !== undefined && !(Array.isArray(v) && v.length === 0)
		)
	);
}

// ── Calls and reminders ─────────────────────────────────────────────

export const CALL_OUTCOME_LABEL: Record<CallOutcome, string> = CALL_OUTCOMES;

const CALL_OUTCOME_ACCENT: Record<CallOutcome, TimelineItemAccent> = {
	connected: 'success',
	no_answer: 'warning',
	busy: 'warning',
	wrong_number: 'danger',
	not_interested: 'neutral',
	interested: 'success',
	callback_requested: 'info',
	converted: 'success',
	other: 'neutral'
};

/** A note on the lead's timeline; an imported note keeps the author's name as its workbook wrote it. */
export function noteEntry(note: LeadNote, nameOf: (membershipId: string) => string): TimelineEntry {
	return {
		id: note.id,
		title: note.by_name || nameOf(note.created_by_membership_id),
		time: formatDateTime(note.created_at),
		datetime: note.created_at,
		lines: [note.body]
	};
}

/** A call row on the lead's timeline; `nameOf` resolves who logged it. */
export function callEntry(
	call: CallLogDto,
	nameOf: (membershipId: string) => string
): TimelineEntry {
	const lines = [
		...(call.notes ? [call.notes] : []),
		...(call.callback_window_start_at
			? [`Callback ${relativeTime(call.callback_window_start_at)}`]
			: []),
		`By ${nameOf(call.logged_by_membership_id)}`
	];
	return {
		id: call.id,
		title: CALL_OUTCOME_LABEL[call.outcome as CallOutcome] ?? call.outcome,
		time: relativeTime(call.logged_at),
		datetime: call.logged_at,
		accent: CALL_OUTCOME_ACCENT[call.outcome as CallOutcome] ?? 'neutral',
		lines
	};
}

/** The picked day and slot (`2026-11-28`, `09:30`) in India (the business clock), as the RFC 3339 instant Go stores. */
export const reminderDueAt = (date: string, time: string): string => businessInstant(date, time);

export interface ReminderRowVm {
	id: string;
	kind: string;
	notes?: string;
	dueAt: string;
	/** Past due and still pending. */
	overdue: boolean;
	/** Sent or cancelled: nothing more to do. */
	closed: boolean;
	/** "Sent" or "Cancelled · reason"; empty while pending. */
	outcome: string;
	/** Who is reminded, and when the reminder belongs to a leaver, who stands in for them. */
	holder: string;
}

export function reminderRow(
	r: ReminderDto,
	nameOf: (membershipId: string) => string,
	now: Date = new Date()
): ReminderRowVm {
	const closed = r.state !== 'pending';
	const holder = r.responsible_membership_id
		? `${nameOf(r.assigned_to_membership_id)} · held by ${nameOf(r.responsible_membership_id)}`
		: nameOf(r.assigned_to_membership_id);
	return {
		id: r.id,
		kind: reminderTypeLabel(r.type),
		notes: r.notes,
		dueAt: r.due_at,
		overdue: !closed && new Date(r.due_at).getTime() < now.getTime(),
		closed,
		outcome:
			r.state === 'sent'
				? 'Sent'
				: r.state === 'cancelled'
					? `Cancelled${r.cancel_reason ? ` · ${r.cancel_reason}` : ''}`
					: '',
		holder
	};
}

// ── Bulk changes ────────────────────────────────────────────────────

/** Stage, temperature and follow-up changes take at most this many leads (Go: `too_many_leads`); reassigning takes more. */
export const BULK_CHANGE_LIMIT = 200;
export const BULK_REASSIGN_LIMIT = 500;

/** Why a selection is too big to send, or nothing when it is fine: refused before a request is made. */
export function bulkLimitError(count: number, limit: number): string | undefined {
	return count > limit ? `Select at most ${limit} leads` : undefined;
}

/** "26 changed, 4 skipped": what a bulk change did; the skipped part is left out when none was. */
export function bulkChangeSummary(result: Pick<BulkChangeResult, 'changed' | 'skipped'>): string {
	return bulkSummary(result.changed, result.skipped.length);
}

const SKIP_REASON: Record<BulkSkipCode, string> = {
	unchanged: 'Already set',
	lead_not_found: 'Not found, or not yours to change',
	lead_terminal: 'Already won or lost',
	stage_not_allowed: 'Cannot go back or skip a stage'
};

/** A skipped lead's reason, read by Go's code (never Go's text). */
export const skipReason = (code: BulkSkipCode): string => SKIP_REASON[code];

/** The toast of a bulk change: the summary, and when some leads were skipped, how many for each reason. */
export function bulkChangeToast(result: Pick<BulkChangeResult, 'changed' | 'skipped'>): string {
	return bulkToast(result.changed, result.skipped, skipReason);
}

/** The key of one bulk request, for its command id: the leads (in any order) and the fields sent with them. */
export function bulkRequestKey<T extends { lead_ids: readonly string[] }>(req: T): string {
	const { lead_ids, ...fields } = req;
	return requestKey(lead_ids, fields);
}

// ── Channel, licences, duplicates, undo ─────────────────────────────

export const CHANNEL_LABEL: Record<LeadChannel, string> = {
	walk_in: 'Walk-in',
	phone: 'Phone',
	whatsapp: 'WhatsApp',
	website: 'Website',
	referral: 'Referral',
	exhibition: 'Exhibition',
	field: 'Field',
	other: 'Other'
};
export const channelLabel = (channel: string | undefined) =>
	channel ? (CHANNEL_LABEL[channel as LeadChannel] ?? channel) : undefined;

const daysFrom = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

/** A licence's expiry against the company's `today` (both `YYYY-MM-DD`), as Go judges it at order confirm. */
export function licenceState(validTo: string | undefined, today: string) {
	if (!validTo) return { variant: 'neutral' as const, label: 'Expiry not known' };
	const days = daysFrom(today, validTo);
	if (days < 0) return { variant: 'danger' as const, label: 'Expired' };
	if (days <= 30)
		return {
			variant: 'warning' as const,
			label: `Expires in ${days} ${days === 1 ? 'day' : 'days'}`
		};
	return { variant: 'success' as const, label: 'Valid' };
}

/** Go takes back a conversion for 7 company days after it, one request at a time. */
export const canUndoConversion = (lead: CrmLeadDto, now: Date): boolean =>
	lead.stage === 'converted' &&
	!lead.conversion_undo &&
	Boolean(lead.converted_at) &&
	daysFrom(businessDay(new Date(lead.converted_at as string)), businessDay(now)) <= 7;

export const UNDO_FAILED_TEXT: Record<string, string> = {
	has_commerce: 'Could not undo: this customer already has quotations, orders or dues',
	account_not_ready: 'Could not undo: the customer account is not ready yet, try again in a minute'
};

export const DUPLICATE_REASON_LABEL: Record<string, string> = {
	phone: 'Same mobile',
	gstin: 'Same GSTIN',
	name_and_city: 'Similar name in the same city'
};

/** The set Go is sent: the licences in use, with one added or `replaced` swapped for `next`. */
export function licenceSet(
	current: LeadLicence[],
	replaced: LeadLicence | null,
	next: Pick<LeadLicenceBody, 'number' | 'forms' | 'valid_from' | 'valid_to'>
): LeadLicenceBody[] {
	// `active` is required by the contract and ignored by Go
	const body = (
		l: Pick<LeadLicenceBody, 'number' | 'forms' | 'valid_from' | 'valid_to'>
	): LeadLicenceBody => ({
		active: true,
		number: l.number,
		forms: l.forms,
		valid_from: l.valid_from || undefined,
		valid_to: l.valid_to || undefined
	});
	return [...current.filter((l) => l.number !== replaced?.number), next]
		.filter((l, i, all) => all.findLastIndex((o) => o.number === l.number) === i)
		.map(body);
}

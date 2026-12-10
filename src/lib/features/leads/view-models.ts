/**
 * Pure view-model helpers for the leads screens: DTO in, render-ready shape out. No fetch, no DOM, no stores.
 * Names arrive as a lookup (`nameOf`), never fetched here.
 */
import type { BadgeVariant } from '#lib/components/ui/badge/index.ts';
import type { TimelineItemAccent } from '#lib/components/ui/index.ts';
import { businessInstant } from '#lib/utils/business-time.ts';
import { relativeTime } from '#lib/utils/format.ts';
import { stateText } from '#lib/utils/gst-states.ts';
import { journeyStones, type Stone } from '#lib/utils/journey-stones.ts';
import type { TimelineEntry } from '#lib/utils/timeline-entry.ts';
import { isUuid } from '#lib/utils/uuid.ts';
import { LEAD_STAGE_LABEL, leadStageLabel } from '#lib/utils/wire-labels.ts';
import {
	CUSTOMER_MISSING_FILTERS,
	leadStageSchema,
	leadTemperatureSchema,
	type CustomerMissingFilter,
	type BusinessType,
	type BuyTimeline,
	type CallLogDto,
	type CallOutcome,
	type CrmLeadDto,
	type MedicineSystem,
	type OrderValue,
	type LeadStage,
	type LeadTemperature,
	type ListLeadsParams,
	type ReminderDto,
	type ReminderKind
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
	lost: 'danger'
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

/** The stones of the stage stepper. A lost lead shows every stone pending and one more, Lost, in error. */
export const stageStones = (stage: LeadStage): Stone<LeadStage>[] =>
	journeyStones(JOURNEY, stage, (s) => STAGE_LABEL[s], 'lost');

/** The open stages a lead may be moved to by hand. Converted and lost are terminal: they have routes of their own. */
export function stageTargets(stage: LeadStage): Array<(typeof OPEN_STAGES)[number]> {
	return (OPEN_STAGES as readonly LeadStage[]).includes(stage)
		? OPEN_STAGES.filter((s) => s !== stage)
		: [];
}

export const isTerminal = (stage: LeadStage): boolean => stage === 'converted' || stage === 'lost';

// ── Temperature ─────────────────────────────────────────────────────

export const TEMPERATURE_LABEL: Record<LeadTemperature, string> = {
	hot: 'Hot',
	warm: 'Warm',
	cold: 'Cold',
	dead: 'Dead'
};
export const TEMPERATURES = leadTemperatureSchema.options;

// ── Profile labels (Go's enums) ─────────────────────────────────────

export const BUSINESS_TYPE_LABEL: Readonly<Record<BusinessType, string>> = {
	PCD: 'PCD',
	ThirdParty: 'Third-party'
};
export const MEDICINE_SYSTEM_LABEL: Readonly<Record<MedicineSystem, string>> = {
	Allopathic: 'Allopathic',
	Ayurvedic: 'Ayurvedic'
};
const ORDER_VALUE_LABEL: Readonly<Record<OrderValue, string>> = {
	Below5000: 'Below ₹5,000',
	Upto25000: 'Up to ₹25,000',
	Upto50000: 'Up to ₹50,000',
	Above50000: 'Above ₹50,000'
};
const BUY_TIMELINE_LABEL: Readonly<Record<BuyTimeline, string>> = {
	WithinWeek: 'Within a week',
	Within15Days: 'Within 15 days',
	WithinMonth: 'Within a month'
};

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

/** What a lead without a state says: a quotation's GST needs the customer's state (GOR-I1), so it is named, not hidden. */
export const STATE_NOT_SET = 'State not set';

/** The lead's GST state as "Madhya Pradesh (23)", or that it is not set. */
export const leadStateText = (lead: Pick<CrmLeadDto, 'state_code'>): string =>
	lead.state_code ? stateText(lead.state_code) : STATE_NOT_SET;

/** An Indian mobile in groups ("+91 98765 43210"); any other number as given. */
/** An imported customer may have no phone (Go 5q): then empty, and the caller leaves it out. */
export function phoneLabel(e164: string | null): string {
	if (!e164) return '';
	const m = /^\+91(\d{5})(\d{5})$/.exec(e164);
	return m ? `+91 ${m[1]} ${m[2]}` : e164;
}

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
}

export function leadRow(lead: CrmLeadDto, nameOf: (membershipId: string) => string): LeadRowVm {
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
		createdAt: lead.created_at
	};
}

// ── Views and the list query ────────────────────────────────────────

export type LeadView = 'all' | 'mine' | 'unassigned' | 'handover';
export interface LeadViewDef {
	id: LeadView;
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
		...(access.readUnassigned ? [{ id: 'unassigned' as const, label: 'Unassigned' }] : []),
		...(access.readTeamOrAll ? [{ id: 'handover' as const, label: 'Needs a new owner' }] : [])
	];
}

/**
 * What the filter bar can set (all strings, as they sit in the URL). The owner and the name search are NOT here: a
 * member's id and a contact's name never go into the address bar (CLAUDE.md rule 10), so they are page state, passed
 * to `leadListParams` on their own.
 */
export interface LeadFilterValues {
	stage?: string;
	temperature?: string;
	source?: string;
	city?: string;
	/** the id of a handover or bulk call: "the book X left" (a UUID; anything else is read as absent) */
	handover?: string;
	/** a customer gap ("Complete your data"); anything Go does not take is read as absent */
	missing?: string;
}

/** A gap the `missing` filter takes, else absent. */
const customerMissingOf = (v: string | undefined): CustomerMissingFilter | undefined =>
	CUSTOMER_MISSING_FILTERS.find((m) => m.value === v)?.value;

/** Where a lead came from, as the filter offers it. */
export const LEAD_SOURCE_LABEL: Readonly<Record<LeadSourceValue, string>> = {
	purchased: 'Bought from the marketplace',
	manual: 'Added by us',
	imported: 'Imported from a workbook'
};
const isLeadSource = (v: string | undefined): v is LeadSourceValue =>
	v !== undefined && Object.hasOwn(LEAD_SOURCE_LABEL, v);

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
	/** the chosen owner's membership id */
	owner?: string;
	/** the contact name typed in the search box */
	name?: string;
}

/**
 * The Go query of a view plus its URL filters and the page's own (the owner, the name). A value that is no option of
 * its field is read as absent; the owner is sent only in a view that does not name its own.
 */
export function leadListParams(
	view: LeadView,
	f: LeadFilterValues,
	myMembershipId: string,
	{ owner, name }: LeadPageFilters = {}
): ListLeadsParams {
	const stage = leadStageSchema.safeParse(f.stage);
	const temperature = leadTemperatureSchema.safeParse(f.temperature);
	const source = isLeadSource(f.source) ? f.source : undefined;
	const params: ListLeadsParams = {
		stage: stage.success ? stage.data : undefined,
		temperature: temperature.success ? temperature.data : undefined,
		assignee: offersOwnerFilter(view, true) ? clean(owner) : undefined,
		source,
		city: clean(f.city),
		name: clean(name),
		handover: bookIdOf(view, f.handover),
		missing: customerMissingOf(f.missing)
	};
	if (view === 'mine') params.assignee = myMembershipId;
	if (view === 'handover') params.assignee_status = 'left';
	if (view === 'unassigned') params.unassigned = true;
	return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined));
}

// ── Calls and reminders ─────────────────────────────────────────────

export const CALL_OUTCOME_LABEL: Record<CallOutcome, string> = {
	connected: 'Connected',
	no_answer: 'No answer',
	busy: 'Busy',
	wrong_number: 'Wrong number',
	not_interested: 'Not interested',
	interested: 'Interested',
	callback_requested: 'Callback requested',
	converted: 'Converted',
	other: 'Other'
};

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

const REMINDER_KIND_LABEL: Record<ReminderKind, string> = {
	callback: 'Callback',
	mature_lead: 'Mature lead',
	manual: 'Manual'
};

/** The picked day and slot (`2026-11-28`, `09:30`) in India (the business clock), as the RFC 3339 instant Go stores. */
export const reminderDueAt = (date: string, time: string): string => businessInstant(date, time);

/** The half-hour slots of a working day a reminder can be set for. */
export const REMINDER_TIMES: ReadonlyArray<{ value: string; label: string }> = Array.from(
	{ length: 24 },
	(_, i) => {
		const minutes = 8 * 60 + i * 30;
		const h = Math.floor(minutes / 60);
		const m = minutes % 60;
		const value = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
		return {
			value,
			label: `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`
		};
	}
);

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
		kind: REMINDER_KIND_LABEL[r.type],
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

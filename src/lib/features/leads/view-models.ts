/**
 * Pure view-model helpers for the CRM Leads module.
 *
 * Layer rule (CLAUDE.md): view-models are pure, async-free, side-effect
 * free transforms from DTOs to render-ready shapes. No fetch, no DOM,
 * no stores — just data shaping.
 */
import type {
	BusinessType,
	BuyTimeline,
	CallLogDto,
	CallOutcome,
	CrmLeadDto,
	LeadStage,
	LeadTemperature,
	MedicineSystem,
	OrderValueBand,
	ReminderDto,
	ReminderKind
} from './schemas';
import type {
	StatusPillOption,
	KanbanColumnAccent,
	TimelineItemAccent
} from '#lib/components/ui/index.ts';
import { relativeTime } from '#lib/utils/format.ts';
import type { TimelineEntry } from '#lib/utils/timeline-entry.ts';

// ── Stage ───────────────────────────────────────────────────────────

export interface StageMeta {
	value: LeadStage;
	label: string;
	variant: StatusPillOption['variant'];
	accent: KanbanColumnAccent;
}

export const STAGE_META: ReadonlyArray<StageMeta> = [
	{ value: 'new', label: 'New', variant: 'info', accent: 'info' },
	{ value: 'contacted', label: 'Contacted', variant: 'brand', accent: 'primary' },
	{ value: 'interested', label: 'Interested', variant: 'warning', accent: 'warning' },
	{ value: 'negotiation', label: 'Negotiation', variant: 'warning', accent: 'warning' },
	{ value: 'converted', label: 'Converted', variant: 'success', accent: 'success' },
	{ value: 'lost', label: 'Lost', variant: 'danger', accent: 'danger' }
];

const STAGE_INDEX: Record<LeadStage, StageMeta> = STAGE_META.reduce(
	(acc, m) => {
		acc[m.value] = m;
		return acc;
	},
	{} as Record<LeadStage, StageMeta>
);

export function stageMeta(stage: LeadStage): StageMeta {
	return STAGE_INDEX[stage];
}

export const STAGE_OPTIONS: ReadonlyArray<StatusPillOption> = STAGE_META.map((m) => ({
	value: m.value,
	label: m.label,
	variant: m.variant
}));

// ── Temperature ─────────────────────────────────────────────────────

export interface TemperatureMeta {
	value: LeadTemperature;
	label: string;
	variant: StatusPillOption['variant'];
}

export const TEMPERATURE_META: ReadonlyArray<TemperatureMeta> = [
	{ value: 'hot', label: 'Hot', variant: 'danger' },
	{ value: 'warm', label: 'Warm', variant: 'warning' },
	{ value: 'cold', label: 'Cold', variant: 'info' },
	{ value: 'dead', label: 'Dead', variant: 'neutral' }
];

const TEMP_INDEX: Record<LeadTemperature, TemperatureMeta> = TEMPERATURE_META.reduce(
	(acc, m) => {
		acc[m.value] = m;
		return acc;
	},
	{} as Record<LeadTemperature, TemperatureMeta>
);

export function temperatureMeta(t: LeadTemperature): TemperatureMeta {
	return TEMP_INDEX[t];
}

export const TEMPERATURE_OPTIONS: ReadonlyArray<StatusPillOption> = TEMPERATURE_META.map((m) => ({
	value: m.value,
	label: m.label,
	variant: m.variant
}));

// ── Static enum labels ──────────────────────────────────────────────

export const BUSINESS_TYPE_LABEL: Record<BusinessType, string> = {
	pcd: 'PCD',
	third_party: 'Third-party'
};

export const MEDICINE_SYSTEM_LABEL: Record<MedicineSystem, string> = {
	allopathic: 'Allopathic',
	ayurvedic: 'Ayurvedic'
};

export const ORDER_VALUE_BAND_LABEL: Record<OrderValueBand, string> = {
	below_5000: 'Below ₹5,000',
	upto_25000: 'Up to ₹25,000',
	upto_50000: 'Up to ₹50,000',
	above_50000: 'Above ₹50,000'
};

export const BUY_TIMELINE_LABEL: Record<BuyTimeline, string> = {
	within_week: 'Within a week',
	within_15_days: 'Within 15 days',
	within_month: 'Within a month'
};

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

export const CALL_OUTCOME_ACCENT: Record<CallOutcome, TimelineItemAccent> = {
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

export const REMINDER_KIND_LABEL: Record<ReminderKind, string> = {
	callback: 'Callback',
	mature_lead: 'Mature lead',
	manual: 'Manual'
};

export interface MyReminderRow {
	id: string;
	leadId: string;
	kind: string;
	notes?: string;
	dueAt: string;
	overdue: boolean;
	/** The reminder is a leaver's, held for me as their manager (`responsible_membership_id`). */
	standingIn: boolean;
}

/** The reminders that remind me (`?responsible=me`), soonest first, overdue ones flagged. */
export function myReminderRows(
	reminders: ReadonlyArray<ReminderDto>,
	myMembershipId: string | undefined,
	now: Date = new Date()
): MyReminderRow[] {
	return reminders
		.map((r) => ({
			id: r.id,
			leadId: r.lead_id,
			kind: REMINDER_KIND_LABEL[r.type],
			notes: r.notes,
			dueAt: r.due_at,
			overdue: new Date(r.due_at).getTime() < now.getTime(),
			standingIn:
				r.responsible_membership_id === myMembershipId &&
				r.assigned_to_membership_id !== myMembershipId
		}))
		.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
}

/** A call row on the lead's timeline; `nameOf` resolves who logged it. */
export function callEntry(
	call: CallLogDto,
	nameOf: (membershipId: string) => string
): TimelineEntry {
	const accent = CALL_OUTCOME_ACCENT[call.outcome as CallOutcome] ?? 'neutral';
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
		accent,
		lines
	};
}

// ── Display helpers ─────────────────────────────────────────────────

/**
 * Composite location label — "City, State" with PIN trailing when both
 * city + state are present. Falls back to PIN-only when address is partial.
 */
export function locationLabel(lead: CrmLeadDto): string {
	const a = lead.address;
	const parts = [a.city, a.state].filter((s): s is string => s != null && s.length > 0);
	if (parts.length === 0) return a.pin_code;
	return `${parts.join(', ')} · ${a.pin_code}`;
}

/**
 * "Stale" = no contact in 7+ days AND lead is still in an open stage.
 * Used by the "Stale leads" saved view and by the table-row dot indicator.
 */
const STALE_DAYS = 7;
const OPEN_STAGES: ReadonlySet<LeadStage> = new Set<LeadStage>([
	'new',
	'contacted',
	'interested',
	'negotiation'
]);

export function isStale(lead: CrmLeadDto, now: Date = new Date()): boolean {
	if (!OPEN_STAGES.has(lead.stage)) return false;
	const reference = lead.last_contacted_at ?? lead.created_at;
	const refDate = new Date(reference);
	if (Number.isNaN(refDate.getTime())) return false;
	const diffDays = (now.getTime() - refDate.getTime()) / 86_400_000;
	return diffDays >= STALE_DAYS;
}

// ── Kanban column shape (stage groups) ──────────────────────────────

export interface KanbanColumn {
	id: LeadStage;
	label: string;
	accent: KanbanColumnAccent;
	cards: CrmLeadDto[];
	count: number;
}

export function groupByStage(leads: CrmLeadDto[]): KanbanColumn[] {
	const buckets: Record<LeadStage, CrmLeadDto[]> = {
		new: [],
		contacted: [],
		interested: [],
		negotiation: [],
		converted: [],
		lost: []
	};
	for (const l of leads) buckets[l.stage].push(l);
	return STAGE_META.map((m) => ({
		id: m.value,
		label: m.label,
		accent: m.accent,
		cards: buckets[m.value],
		count: buckets[m.value].length
	}));
}

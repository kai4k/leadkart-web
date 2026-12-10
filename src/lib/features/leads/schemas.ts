/**
 * Leads as Go sends them: the generated contract, unchanged (`CrmLeadDto`: `phone_e164`, `city`, `pincode`,
 * `assignee_membership_id`, ...). A lead has no editable address, no notes and no PAN/GSTIN on Go's side; the
 * screens show what the DTO carries and nothing else.
 *
 * The request schemas here are the FORMS: what a person types, mapped to Go's body by the gateway.
 */
import { z } from 'zod';
import {
	AssignLeadRequest,
	AssignLeadResponse,
	type CreateReminderRequest,
	CreateReminderResponse,
	CreateLeadResponse,
	CrmLeadDto,
	GstStateCode,
	type LeadAssignmentDto,
	type LeadCallDto,
	type LeadReminderAssignmentDto,
	ListLeadAssignmentsResponse,
	ListLeadCallsResponse,
	ListLeadReminderAssignmentsResponse,
	ListLeadsResponse,
	ListRemindersResponse as GoListRemindersResponse,
	LogCallRequest as GoLogCallRequest,
	LogCallResponse,
	type ReminderDto as GoReminderDto
} from '#lib/api/generated/contract/crm.ts';
import { PIN_PATTERN } from '#lib/utils/indian-formats.ts';

// ── The lead ────────────────────────────────────────────────────────

export const crmLeadDtoSchema = CrmLeadDto;
export type CrmLeadDto = z.output<typeof crmLeadDtoSchema>;

export const listLeadsResponseSchema = ListLeadsResponse;

export const leadStageSchema = CrmLeadDto.shape.stage;
export type LeadStage = z.output<typeof leadStageSchema>;

export const leadTemperatureSchema = CrmLeadDto.shape.temperature;
export type LeadTemperature = z.output<typeof leadTemperatureSchema>;

/** Go's lead profile enums: `''` is "not given" and is never offered as a choice. */
export type BusinessType = Exclude<NonNullable<CrmLeadDto['business_type']>, ''>;
export type MedicineSystem = Exclude<NonNullable<CrmLeadDto['medicine_system']>, ''>;
export type OrderValue = Exclude<NonNullable<CrmLeadDto['order_value']>, ''>;
export type BuyTimeline = Exclude<NonNullable<CrmLeadDto['buy_timeline']>, ''>;

/** `GET /crm/leads` filters (cursor and page size travel in `CursorParams`). */
export interface ListLeadsParams {
	stage?: LeadStage;
	temperature?: LeadTemperature;
	/** The leads one member holds, inside the caller's scope (outside it is 403). */
	assignee?: string;
	/** `left`: the handover queue, the leads of members who left. */
	assignee_status?: 'left';
	/** The pool, leads nobody holds yet (empty for a caller whose scope lacks the pool; not combinable with `assignee`). */
	unassigned?: boolean;
	/** Where the lead came from. */
	source?: LeadSource;
	city?: string;
	pincode?: string;
	business_type?: BusinessType;
	medicine_system?: MedicineSystem;
	/** Partial match on the contact's name (Go: `name`, pg_trgm). */
	name?: string;
	/** "The book X left": the leads one handover (or bulk call) moved, by its id (ADR 0077). Not with `unassigned`. */
	handover?: string;
	/** The customers missing this field (a gap `missing_fields` names; "Complete your data" links here). */
	missing?: CustomerMissingFilter;
}

/** The customer gaps Go's `missing` filter takes (an import left them out). */
export const CUSTOMER_MISSING_FILTERS = [
	{ value: 'phone', label: 'No mobile' },
	{ value: 'pincode', label: 'No PIN code' },
	{ value: 'address', label: 'No address' },
	{ value: 'state_code', label: 'No state' }
] as const;
export type CustomerMissingFilter = (typeof CUSTOMER_MISSING_FILTERS)[number]['value'];

/** `purchased` from the marketplace, `manual` typed in by the company. */
type LeadSource = CrmLeadDto['source'];

// ── Stage, temperature, lose ────────────────────────────────────────

/** Go's stage change moves between the open stages; converting and losing are their own routes. */
export type ChangeStageRequest = {
	new_stage: 'new' | 'contacted' | 'interested' | 'negotiation';
	reason?: string;
};

/** The reason is asked by `ReasonConfirmDialog` (required, audited). */
export type LoseLeadRequest = { reason: string };

// ── Create and edit ─────────────────────────────────────────────────

const PHONE_E164 = /^\+91[6-9][0-9]{9}$/;

const leadProfileFields = {
	contact_name: z.string().trim().min(1, 'form.required').max(200),
	phone_e164: z.string().regex(PHONE_E164, 'form.errors.mobileInvalid'),
	city: z.string().trim().max(120),
	district: z.string().trim().max(120),
	// GOR-I1: the state is picked from Go's one list, never typed; `''` is "not set" (left out on create, clears on edit)
	state_code: z.union([GstStateCode, z.literal('')]),
	pincode: z.string().regex(PIN_PATTERN, 'form.errors.pinInvalid'),
	business_type: z.enum(['PCD', 'ThirdParty', '']),
	medicine_system: z.enum(['Allopathic', 'Ayurvedic', ''])
};

/** `POST /crm/leads`: a lead the company found itself. Answers `201 { id }`. */
export const createLeadSchema = z.object(leadProfileFields);
export type CreateLeadRequest = z.output<typeof createLeadSchema>;
export const createLeadResponseSchema = CreateLeadResponse;

/** `PATCH /crm/leads/{id}`: the contact and profile of a lead; stage and owner have routes. */
export const updateLeadSchema = createLeadSchema.partial();
export type UpdateLeadRequest = z.output<typeof updateLeadSchema>;

// ── Reassignment ────────────────────────────────────────────────────

/** `POST /v1/crm/leads/{id}/assign` (allowed in every stage; a target who cannot take it is 422 `assignee_not_eligible`). */
export const reassignLeadSchema = AssignLeadRequest.extend({
	assignee_membership_id: z.string().min(1, 'form.errors.ownerRequired'),
	reason: z.string().max(500).optional()
}).strict();
export type ReassignLeadRequest = z.output<typeof reassignLeadSchema>;

/** `{ assignment_id, assignee_membership_id }`: the assignment, not the lead (the lead is re-read). */
export const assignLeadResponseSchema = AssignLeadResponse;
export type AssignLeadResult = z.output<typeof assignLeadResponseSchema>;

// ── Calls ───────────────────────────────────────────────────────────

export type CallLogDto = z.output<typeof LeadCallDto>;
export const listCallLogsResponseSchema = ListLeadCallsResponse;

/** Go's call outcomes (`LogCallRequest.outcome`). */
const callOutcomeSchema = GoLogCallRequest.shape.outcome;
export type CallOutcome = z.output<typeof callOutcomeSchema>;

/** `POST /crm/leads/{id}/calls` takes the outcome and notes; a callback is a reminder, made separately. */
export const logCallSchema = z.object({
	outcome: callOutcomeSchema,
	notes: z.string().max(2000).optional()
});
export type LogCallRequest = z.output<typeof logCallSchema>;
export const logCallResponseSchema = LogCallResponse;

// ── Reminders ───────────────────────────────────────────────────────

export type ReminderDto = z.output<typeof GoReminderDto>;
export type ReminderKind = ReminderDto['type'];
/** `GET /crm/reminders`: reminders on leads in the caller's scope (filters: assignee, responsible, lead_id, type). */
export const listRemindersResponseSchema = GoListRemindersResponse;
export type ListRemindersResponse = z.output<typeof listRemindersResponseSchema>;

/** The form: who is reminded, when (a calendar date and a time of day, in the person's own zone) and why. */
export const createReminderSchema = z.object({
	assigned_to_membership_id: z.string().min(1, 'form.errors.ownerRequired'),
	due_date: z.string().min(1, 'form.required'),
	due_time: z.string().regex(/^\d{2}:\d{2}$/, 'form.required'),
	notes: z.string().max(500).optional()
});
export type CreateReminderRequest = z.output<typeof CreateReminderRequest>;
export const createReminderResponseSchema = CreateReminderResponse;

// ── Assignment history ──────────────────────────────────────────────

export type LeadAssignment = z.output<typeof LeadAssignmentDto>;
export const listLeadAssignmentsResponseSchema = ListLeadAssignmentsResponse;
export const listLeadReminderAssignmentsResponseSchema = ListLeadReminderAssignmentsResponse;
export type LeadReminderAssignment = z.output<typeof LeadReminderAssignmentDto>;

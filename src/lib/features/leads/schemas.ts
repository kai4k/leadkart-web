/**
 * Leads CRM module schemas (BRD §6.3 — pharma SaaS shape).
 *
 * Source of truth: `docs/superpowers/specs/2026-05-23-crm-modules-contracts.md`.
 * Backend ADR 0038: mutations return the updated DTO (200 + body) — these
 * schemas mirror that envelope. Identity fields (contact_name, mobile_number,
 * address pin/city/district/state) are LOCKED at lead-purchase time; PATCH
 * accepts the editable subset only and the server enforces with 422 on
 * locked-field writes.
 *
 * UUID strings are NOT validated with `.uuid()` — Zod 4's strict UUIDv4
 * variant check rejects RFC-4122 v4 fixtures used in our e2e tests. The
 * Go API validates UUIDs server-side; we accept any string here.
 */
import { z } from 'zod';
import {
	AssignLeadRequest,
	AssignLeadResponse,
	LeadAssignmentDto,
	LeadCallDto,
	type LeadReminderAssignmentDto,
	ListLeadAssignmentsResponse,
	ListLeadCallsResponse,
	ListLeadReminderAssignmentsResponse,
	ListRemindersResponse as GoListRemindersResponse,
	LogCallRequest as GoLogCallRequest,
	LogCallResponse,
	ReminderDto as GoReminderDto
} from '#lib/api/generated/index.ts';
import { formEmailField } from '#lib/api/request-schema.ts';
import { GSTIN_PATTERN, PAN_PATTERN, PIN_PATTERN } from '#lib/utils/indian-formats.ts';

// ── Enums ───────────────────────────────────────────────────────────

export const leadStageSchema = z.enum([
	'new',
	'contacted',
	'interested',
	'negotiation',
	'converted',
	'lost'
]);
export type LeadStage = z.output<typeof leadStageSchema>;

export const leadTemperatureSchema = z.enum(['hot', 'warm', 'cold', 'dead']);
export type LeadTemperature = z.output<typeof leadTemperatureSchema>;

export const businessTypeSchema = z.enum(['pcd', 'third_party']);
export type BusinessType = z.output<typeof businessTypeSchema>;

export const medicineSystemSchema = z.enum(['allopathic', 'ayurvedic']);
export type MedicineSystem = z.output<typeof medicineSystemSchema>;

export const orderValueBandSchema = z.enum([
	'below_5000',
	'upto_25000',
	'upto_50000',
	'above_50000'
]);
export type OrderValueBand = z.output<typeof orderValueBandSchema>;

export const buyTimelineSchema = z.enum(['within_week', 'within_15_days', 'within_month']);
export type BuyTimeline = z.output<typeof buyTimelineSchema>;

/** Go's call outcomes (`LogCallRequest.outcome`). */
export const callOutcomeSchema = GoLogCallRequest.shape.outcome;
export type CallOutcome = z.output<typeof callOutcomeSchema>;

/** Go's reminder types (`ReminderDto.type`). */
export type ReminderKind = z.output<typeof GoReminderDto>['type'];

export const bulkActionSchema = z.enum([
	'reassign',
	'change_stage',
	'change_temperature',
	'add_note'
]);
export type BulkAction = z.output<typeof bulkActionSchema>;

// ── Regex (BRD §5 / §6.3) ───────────────────────────────────────────

// Indian mobile: +91 followed by 10 digits starting 6-9.
const MOBILE_RE = /^\+91[6-9][0-9]{9}$/;
// PIN code, GSTIN and PAN patterns: the one copy lives in `utils/indian-formats.ts` (the same rules Go enforces).
const PIN_RE = PIN_PATTERN;
const GSTIN_RE = GSTIN_PATTERN;
const PAN_RE = PAN_PATTERN;

export const mobileNumberSchema = z.string().regex(MOBILE_RE, 'form.errors.mobileInvalid');
export const pinCodeSchema = z.string().regex(PIN_RE, 'form.errors.pinInvalid');
export const gstinSchema = z.string().regex(GSTIN_RE, 'form.errors.gstinInvalid');
export const panSchema = z.string().regex(PAN_RE, 'form.errors.panInvalid');

// ── Address (DTO + edit) ────────────────────────────────────────────

export const leadAddressSchema = z.object({
	pin_code: pinCodeSchema,
	city: z.string(),
	district: z.string(),
	state: z.string(),
	street: z.string().max(500).nullable().optional()
});
export type LeadAddress = z.output<typeof leadAddressSchema>;

// ── Core DTO ────────────────────────────────────────────────────────

export const crmLeadDtoSchema = z.object({
	id: z.string(),
	tenant_id: z.string(),
	platform_lead_id: z.string(),
	purchased_at: z.string(),

	// Contact (locked)
	contact_name: z.string().min(1).max(200),
	mobile_number: mobileNumberSchema,
	email: z.string().nullable().optional(),

	// Address (pin/city/district/state locked; street editable)
	address: leadAddressSchema,

	// Compliance
	has_drug_licence: z.boolean(),
	has_gst: z.boolean(),
	gst_number: gstinSchema.nullable().optional(),
	gst_verified: z.boolean(),
	has_pan: z.boolean(),
	pan_number: panSchema.nullable().optional(),

	// Profile
	business_type: businessTypeSchema,
	medicine_system: medicineSystemSchema,
	product_ranges: z.array(z.string()).default([]),
	dosage_forms: z.array(z.string()).default([]),
	order_value_band: orderValueBandSchema,
	buy_timeline: buyTimelineSchema,

	// Pipeline
	stage: leadStageSchema,
	temperature: leadTemperatureSchema,
	last_contacted_at: z.string().nullable().optional(),
	next_followup_at: z.string().nullable().optional(),

	// Assignment: Go's name; absent for a lead in the unassigned pool
	assignee_membership_id: z.string().nullish(),

	// Free-form
	notes: z.string().max(4000).nullable().optional(),

	// Audit
	created_at: z.string(),
	updated_at: z.string()
});
export type CrmLeadDto = z.output<typeof crmLeadDtoSchema>;

// ── List envelope ───────────────────────────────────────────────────

export const listLeadsResponseSchema = z.object({
	items: z.array(crmLeadDtoSchema),
	has_more: z.boolean(),
	next_cursor: z.string().nullable().optional(),
	total_count: z.number().int().nullable().optional()
});
export type ListLeadsResponse = z.output<typeof listLeadsResponseSchema>;

// ── PATCH (editable subset) ─────────────────────────────────────────

export const updateLeadSchema = z
	.object({
		stage: leadStageSchema,
		temperature: leadTemperatureSchema,
		next_followup_at: z.string(),
		notes: z.string().max(4000),
		email: formEmailField.or(z.literal('')),
		street: z.string().max(500),
		has_drug_licence: z.boolean(),
		has_gst: z.boolean(),
		gst_number: gstinSchema,
		has_pan: z.boolean(),
		pan_number: panSchema,
		product_ranges: z.array(z.string()),
		dosage_forms: z.array(z.string()),
		order_value_band: orderValueBandSchema,
		buy_timeline: buyTimelineSchema
	})
	.partial();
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

// ── CallLog ─────────────────────────────────────────────────────────

/** A call on a lead as Go lists it (newest first, keyset paged). */
export const callLogDtoSchema = LeadCallDto;
export type CallLogDto = z.output<typeof callLogDtoSchema>;
export const listCallLogsResponseSchema = ListLeadCallsResponse;

/** `POST /crm/leads/{id}/calls` takes the outcome and notes; a callback is a reminder, made separately. */
export const logCallSchema = z.object({
	outcome: callOutcomeSchema,
	notes: z.string().max(2000).optional()
});
export type LogCallRequest = z.output<typeof logCallSchema>;
export const logCallResponseSchema = LogCallResponse;

// ── Reminder ────────────────────────────────────────────────────────

export const reminderDtoSchema = GoReminderDto;
export type ReminderDto = z.output<typeof reminderDtoSchema>;
/** `GET /v1/crm/reminders`: pending reminders on leads in the caller's scope (filters: assignee, responsible, lead_id, type). */
export const listRemindersResponseSchema = GoListRemindersResponse;
export type ListRemindersResponse = z.output<typeof listRemindersResponseSchema>;

// ── AssignmentHistory ───────────────────────────────────────────────

/** `GET /crm/leads/{id}/assignments` and `/reminder-assignments`: who held it, newest first, keyset paged. */
export const leadAssignmentDtoSchema = LeadAssignmentDto;
export type LeadAssignment = z.output<typeof leadAssignmentDtoSchema>;
export const listLeadAssignmentsResponseSchema = ListLeadAssignmentsResponse;
export const listLeadReminderAssignmentsResponseSchema = ListLeadReminderAssignmentsResponse;
export type LeadReminderAssignment = z.output<typeof LeadReminderAssignmentDto>;

// ── Bulk action ─────────────────────────────────────────────────────

export const bulkLeadActionSchema = z.object({
	ids: z.array(z.string()).min(1).max(500),
	action: bulkActionSchema,
	to_membership_id: z.string().optional(),
	stage: leadStageSchema.optional(),
	temperature: leadTemperatureSchema.optional(),
	note: z.string().max(2000).optional(),
	reason: z.string().max(500).optional()
});
export type BulkLeadActionRequest = z.output<typeof bulkLeadActionSchema>;

export const bulkActionResultSchema = z.object({
	affected: z.number().int(),
	errors: z
		.array(
			z.object({
				id: z.string().optional(),
				code: z.string(),
				message: z.string()
			})
		)
		.default([])
});
export type BulkActionResult = z.output<typeof bulkActionResultSchema>;

// ── Bulk upload ─────────────────────────────────────────────────────

export const bulkUploadErrorSchema = z.object({
	row_number: z.number().int().min(1),
	field: z.string(),
	code: z.string(),
	message: z.string()
});
export type BulkUploadError = z.output<typeof bulkUploadErrorSchema>;

export const bulkUploadPreviewSchema = z.object({
	total_rows: z.number().int(),
	rows: z.array(z.record(z.string(), z.unknown())).default([]),
	errors: z.array(bulkUploadErrorSchema).default([])
});
export type BulkUploadPreview = z.output<typeof bulkUploadPreviewSchema>;

export const bulkUploadResultSchema = z.object({
	inserted: z.number().int(),
	updated: z.number().int(),
	failed: z.number().int(),
	errors: z.array(bulkUploadErrorSchema).default([])
});
export type BulkUploadResult = z.output<typeof bulkUploadResultSchema>;

// ── List params ─────────────────────────────────────────────────────

export interface ListLeadsParams {
	cursor?: string;
	limit?: number;
	q?: string;
	stage?: LeadStage[];
	temperature?: LeadTemperature[];
	/** Go's `assignee` filter: the leads one member holds (within the caller's scope). */
	assignee?: string;
	pin_code?: string;
	city?: string;
	state?: string;
	product_range?: string[];
	dosage_form?: string[];
	business_type?: BusinessType;
	medicine_system?: MedicineSystem;
	order_value_band?: OrderValueBand;
	buy_timeline?: BuyTimeline;
	has_drug_licence?: boolean;
	has_gst?: boolean;
	gst_verified?: boolean;
	created_from?: string;
	created_to?: string;
	sort?: string;
}

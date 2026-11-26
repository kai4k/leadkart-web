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
	ListRemindersResponse as GoListRemindersResponse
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

export const callOutcomeSchema = z.enum([
	'connected',
	'busy',
	'no_answer',
	'switched_off',
	'wrong_number',
	'do_not_call'
]);
export type CallOutcome = z.output<typeof callOutcomeSchema>;

export const reminderKindSchema = z.enum(['callback', 'three_month_mature', 'manual']);
export type ReminderKind = z.output<typeof reminderKindSchema>;

export const reminderStatusSchema = z.enum(['pending', 'snoozed', 'completed', 'dismissed']);
export type ReminderStatus = z.output<typeof reminderStatusSchema>;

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

export const callLogDtoSchema = z.object({
	id: z.string(),
	lead_id: z.string(),
	called_at: z.string(),
	outcome: callOutcomeSchema,
	notes: z.string().max(2000).nullable().optional(),
	callback_at: z.string().nullable().optional(),
	callback_window_minutes: z.number().int().nullable().optional(),
	logged_by_membership_id: z.string(),
	created_at: z.string()
});
export type CallLogDto = z.output<typeof callLogDtoSchema>;

export const listCallLogsResponseSchema = z.object({
	items: z.array(callLogDtoSchema),
	has_more: z.boolean(),
	next_cursor: z.string().nullable().optional(),
	total_count: z.number().int().nullable().optional()
});
export type ListCallLogsResponse = z.output<typeof listCallLogsResponseSchema>;

export const logCallSchema = z.object({
	outcome: callOutcomeSchema,
	notes: z.string().max(2000).optional(),
	callback_at: z.string().optional(),
	callback_window_minutes: z.number().int().min(5).max(720).optional()
});
export type LogCallRequest = z.output<typeof logCallSchema>;

// ── Reminder ────────────────────────────────────────────────────────

export const reminderDtoSchema = z.object({
	id: z.string(),
	lead_id: z.string(),
	owner_membership_id: z.string(),
	due_at: z.string(),
	kind: reminderKindSchema,
	status: reminderStatusSchema,
	note: z.string().max(1000).nullable().optional(),
	completed_at: z.string().nullable().optional(),
	completed_by_membership_id: z.string().nullable().optional(),
	created_at: z.string()
});
export type ReminderDto = z.output<typeof reminderDtoSchema>;

export const listRemindersResponseSchema = z.object({
	items: z.array(reminderDtoSchema),
	has_more: z.boolean(),
	next_cursor: z.string().nullable().optional(),
	total_count: z.number().int().nullable().optional()
});
export type ListRemindersResponse = z.output<typeof listRemindersResponseSchema>;

/** `GET /v1/crm/reminders` as Go sends it (the per-lead list above is the legacy shape, rebuilt with the leads module). */
export const crossRemindersResponseSchema = GoListRemindersResponse;
export type CrossRemindersResponse = z.output<typeof crossRemindersResponseSchema>;

export const reminderActionSchema = z.enum(['complete', 'dismiss', 'snooze']);
export type ReminderAction = z.output<typeof reminderActionSchema>;

// ── AssignmentHistory ───────────────────────────────────────────────

export const assignmentHistoryDtoSchema = z.object({
	id: z.string(),
	lead_id: z.string(),
	from_membership_id: z.string().nullable().optional(),
	to_membership_id: z.string(),
	assigned_at: z.string(),
	assigned_by_membership_id: z.string(),
	reason: z.string().max(500).nullable().optional()
});
export type AssignmentHistoryDto = z.output<typeof assignmentHistoryDtoSchema>;

export const listAssignmentHistoryResponseSchema = z.object({
	items: z.array(assignmentHistoryDtoSchema),
	has_more: z.boolean(),
	next_cursor: z.string().nullable().optional(),
	total_count: z.number().int().nullable().optional()
});
export type ListAssignmentHistoryResponse = z.output<typeof listAssignmentHistoryResponseSchema>;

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

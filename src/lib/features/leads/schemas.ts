/**
 * Leads as Go sends them: the generated contract, unchanged (`CrmLeadDto`: `phone_e164`, `city`, `pincode`,
 * `assignee_membership_id`, ...). A lead has no editable address, no notes and no PAN/GSTIN on Go's side; the
 * screens show what the DTO carries and nothing else.
 *
 * The request schemas here are the FORMS: what a person types, mapped to Go's body by the gateway.
 */
import type { CUSTOMER_WORDS } from '#lib/components/feedback/customer-words.ts';
import { z } from 'zod';
import {
	AddLeadNoteResponse,
	AssignLeadRequest,
	AssignLeadResponse,
	BulkChangeResponse,
	type BulkAddRemindersRequest as GoBulkRemindersRequest,
	type BulkChangeStageRequest as GoBulkStageRequest,
	type BulkChangeTemperatureRequest as GoBulkTemperatureRequest,
	type CreateReminderRequest,
	CreateReminderResponse,
	CreateLeadResponse,
	CrmLeadDto,
	CreateLeadContactResponse,
	type DuplicateLeadDto,
	GstStateCode,
	type LeadContactDto,
	type LeadContactRequest,
	LeadContactsResponse,
	LeadDuplicatesResponse,
	type LeadLicenceDto,
	LeadLicencesResponse,
	type ReplaceLeadLicencesRequest,
	type LeadAssignmentDto,
	type LeadCallDto,
	type LeadNoteDto,
	ListLeadNotesResponse,
	type LeadReminderAssignmentDto,
	ListLeadAssignmentsResponse,
	ListLeadHistoryResponse,
	ListLeadCallsResponse,
	ListLeadReminderAssignmentsResponse,
	ListLeadsResponse,
	ListRemindersResponse as GoListRemindersResponse,
	LogCallRequest as GoLogCallRequest,
	LogCallResponse,
	ReminderDto as GoReminderDto,
	type RescheduleReminderRequest as GoRescheduleReminderRequest
} from '#lib/api/generated/contract/crm.ts';
import type { ReminderType } from '#lib/utils/reminder-type.ts';
import {
	checkDrugLicence,
	checkGstin,
	checkPan,
	PIN_PATTERN,
	tidyDrugLicence,
	tidyIdentifier
} from '#lib/utils/indian-formats.ts';
import { formEmailField, mobileField, optionalMobileField } from '#lib/api/form-field-rules.ts';

// ── The lead ────────────────────────────────────────────────────────

export const crmLeadDtoSchema = CrmLeadDto;
export type CrmLeadDto = z.output<typeof crmLeadDtoSchema>;

export const listLeadsResponseSchema = ListLeadsResponse;

export const leadStageSchema = CrmLeadDto.shape.stage;
export type LeadStage = z.output<typeof leadStageSchema>;

export const leadTemperatureSchema = CrmLeadDto.shape.temperature;
export type LeadTemperature = z.output<typeof leadTemperatureSchema>;

/** Go's lead profile enums: `''` is "not given" and is never offered as a choice. */
type BusinessType = Exclude<NonNullable<CrmLeadDto['business_type']>, ''>;
type MedicineSystem = Exclude<NonNullable<CrmLeadDto['medicine_system']>, ''>;

/**
 * `GET /crm/leads` params (cursor and page size travel in `CursorParams`). A repeatable filter is an array (OR within
 * one param, AND between params); `product_range` and `dosage_form` match ALL the values named. `name`, `phone` and
 * `gstin` are searched one at a time. Owners are `owner` (member ids, or `none` for the pool) and `team`; Go refuses
 * `assignee` and `unassigned` (400 `invalid_filter`).
 */
export interface ListLeadsParams {
	stage?: LeadStage[];
	temperature?: LeadTemperature[];
	source?: LeadSource[];
	city?: string[];
	district?: string[];
	/** GST state codes */
	state?: string[];
	pincode?: string[];
	business_type?: BusinessType[];
	medicine_system?: MedicineSystem[];
	product_range?: string[];
	dosage_form?: string[];
	/** matches ALL the tags named */
	tag?: string[];
	/** a prefix of the contact's name */
	name?: string;
	/** the digits typed: ten are an exact match, fewer a prefix */
	phone?: string;
	/** civil dates, `YYYY-MM-DD`, inclusive */
	created_from?: string;
	created_to?: string;
	converted_from?: string;
	converted_to?: string;
	last_contacted_from?: string;
	last_contacted_to?: string;
	/** the leads last contacted before this date, and the never-contacted */
	not_contacted_since?: string;
	follow_up?: 'overdue' | 'today' | 'week' | 'none';
	has_phone?: boolean;
	has_gst?: boolean;
	has_drug_licence?: boolean;
	/** member ids, or `none` for the unassigned pool */
	owner?: string[];
	/** a member: the leads of everyone under them, the member included */
	team?: string;
	/** `left`: the handover queue, the leads of members who left. */
	assignee_status?: 'left';
	/** "The book X left": the leads one handover (or bulk call) moved, by its id (ADR 0077). Not with `owner=none`. */
	handover?: string;
	/** The customers missing this field (a gap `missing_fields` names; "Complete your data" links here). */
	missing?: CustomerMissingFilter;
	/** `<key>:<dir>`, one of the list's offered sorts */
	sort?: string;
}

/** The customer gaps Go's `missing` filter takes (an import left them out): the customer's gap fields. */
type CustomerMissingFilter = keyof typeof CUSTOMER_WORDS;

/** `purchased` from the marketplace, `manual` typed in by the company. */
type LeadSource = CrmLeadDto['source'];

// ── Stage, temperature, lose ────────────────────────────────────────

/** Go's stage change moves between the open stages; converting and losing are their own routes. */
export type ChangeStageRequest = {
	new_stage: 'new' | 'contacted' | 'interested' | 'negotiation';
	reason?: string;
};

export type LostReasonCode = NonNullable<CrmLeadDto['lost_reason_code']>;
/** The words are required only when the code is `other` (Go refuses it otherwise). */
export type LoseLeadRequest = { reason_code: LostReasonCode; reason?: string };

// named, not quoted in the refine: the message-key gate reads every literal there as a message
const OTHER = 'other';

export const loseLeadSchema = z
	.object({
		// starts empty in the dialog: a reason nobody chose is not sent
		reason_code: z
			.string()
			.min(1, 'form.required')
			.pipe(
				z.enum([
					'price',
					'competitor',
					'no_requirement',
					'not_reachable',
					'wrong_contact',
					'credit_terms',
					'product_not_available',
					'duplicate',
					'other'
				])
			),
		reason: z.string().trim().max(500)
	})
	.refine((v) => v.reason_code !== OTHER || v.reason.length > 0, {
		path: ['reason'],
		message: 'form.required'
	});

// ── Bulk changes (Go 5at) ───────────────────────────────────────────

export const bulkChangeResponseSchema = BulkChangeResponse;
/** `{ batch_id, changed, skipped: [{ lead_id, code }] }`: the leads that changed and each one that did not, by code. */
export type BulkChangeResult = z.output<typeof BulkChangeResponse>;
export type BulkSkipCode = BulkChangeResult['skipped'][number]['code'];
export type BulkStageRequest = z.input<typeof GoBulkStageRequest>;
export type BulkTemperatureRequest = z.input<typeof GoBulkTemperatureRequest>;
export type BulkRemindersRequest = z.input<typeof GoBulkRemindersRequest>;

/** The bulk stage form: the stage, and why when it is lost (Go refuses a lost stage without a reason). */
const lostNeedsReason = (v: { stage: string; lost_reason?: string }) =>
	v.stage !== LOST_STAGE || Boolean(v.lost_reason);
const LOST_STAGE = 'lost';
export const bulkStageSchema = z
	.object({
		// starts empty in the dialog: a stage nobody chose is not sent
		stage: z
			.string()
			.min(1, 'form.required')
			.pipe(z.enum(['new', 'contacted', 'interested', 'negotiation', 'converted', 'lost'])),
		lost_reason: z.string().trim().max(500).optional()
	})
	.refine(lostNeedsReason, {
		path: ['lost_reason'],
		message: 'form.required'
	});
export const bulkTemperatureSchema = z.object({
	temperature: z
		.string()
		.min(1, 'form.required')
		.pipe(z.enum(['hot', 'warm', 'cold', 'dead']))
});

// ── Create and edit ─────────────────────────────────────────────────

const LEAD_CHANNELS = [
	'walk_in',
	'phone',
	'whatsapp',
	'website',
	'referral',
	'exhibition',
	'field',
	'other'
] as const;
export type LeadChannel = (typeof LEAD_CHANNELS)[number];

const billingText = z.string().trim().max(200).optional();
const taxId = z.string().transform(tidyIdentifier);

const leadProfileFields = {
	contact_name: z.string().trim().min(1, 'form.required').max(200),
	phone_e164: mobileField,
	city: z.string().trim().max(120),
	district: z.string().trim().max(120),
	// GOR-I1: the state is picked from Go's one list, never typed; `''` is "not set" (left out on create, clears on edit)
	state_code: z.union([GstStateCode, z.literal('')]),
	pincode: z.string().regex(PIN_PATTERN, 'form.errors.pinInvalid'),
	business_type: z.enum(['PCD', 'ThirdParty', '']),
	medicine_system: z.enum(['Allopathic', 'Ayurvedic', '']),
	// the customer's billing details; all optional, `''` clears one on edit. Format only: Go checks them against
	// each other (`gstin_state_mismatch`, `gstin_pan_mismatch`)
	gstin: taxId.refine((v) => !v || checkGstin(v) === null, 'form.errors.gstinInvalid').optional(),
	pan_number: taxId.refine((v) => !v || checkPan(v) === null, 'form.errors.panInvalid').optional(),
	address_line1: billingText,
	address_line2: billingText,
	contact_person: billingText,
	email: z.union([z.literal(''), formEmailField]).optional(),
	drug_licence_numbers: billingText,
	// how the lead reached the company; `''` is "not recorded" (left out on create, clears on edit)
	channel: z.enum([...LEAD_CHANNELS, '']).optional(),
	campaign: z.string().trim().max(80).optional(),
	tags: z.array(z.string().max(40, 'form.tooLong')).max(20, 'form.errors.tooMany').optional(),
	// by custom field id (lead settings); `''` clears a value
	custom_fields: z.record(z.string(), z.string().trim().max(200, 'form.tooLong')).optional()
};

/** The billing fields of a lead: an edit sends one only when it changed. */
export const LEAD_BILLING_FIELDS = [
	'gstin',
	'pan_number',
	'address_line1',
	'address_line2',
	'contact_person',
	'email',
	'drug_licence_numbers'
] as const;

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

/** `GET /crm/calls` (the company's calls). `lead_name` and `notes` are empty for a lead outside the caller's scope. */
export const listCompanyCallsResponseSchema = z.object({
	items: z.array(
		z.object({
			id: z.string(),
			lead_id: z.string(),
			lead_name: z.string(),
			outcome: z.string(),
			notes: z.string(),
			logged_by_name: z.string(),
			logged_at: z.string()
		})
	),
	has_more: z.boolean(),
	next_cursor: z.string()
});
export type CompanyCall = z.output<typeof listCompanyCallsResponseSchema>['items'][number];
export interface ListCompanyCallsParams {
	from: string;
	to: string;
	outcome?: string;
	logged_by?: string;
	sort?: string;
}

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

// ── Notes ───────────────────────────────────────────────────────────

export type LeadNote = z.output<typeof LeadNoteDto>;
export const listLeadNotesResponseSchema = ListLeadNotesResponse;

/** `POST /crm/leads/{id}/notes`: Go trims the text and takes 1 to 2000 characters. A note is never edited or removed. */
export const addNoteSchema = z.object({
	body: z.string().trim().min(1, 'form.required').max(2000)
});
export type AddNoteRequest = z.output<typeof addNoteSchema>;
export const addNoteResponseSchema = AddLeadNoteResponse;

// ── Reminders ───────────────────────────────────────────────────────

export type ReminderDto = z.output<typeof GoReminderDto>;
export const reminderDtoSchema = GoReminderDto;
/** `GET /crm/reminders`: reminders on leads in the caller's scope (filters: due, type, owner, team, phone, name, responsible, lead_id). */
export const listRemindersResponseSchema = GoListRemindersResponse;
export type ListRemindersResponse = z.output<typeof listRemindersResponseSchema>;

/** The form: who is reminded, when (a calendar date and a time of day, in the person's own zone) and why. */
export const createReminderSchema = z.object({
	assigned_to_membership_id: z.string().min(1, 'form.errors.ownerRequired'),
	due_date: z.string().min(1, 'form.required'),
	due_time: z.string().regex(/^\d{2}:\d{2}$/, 'form.required'),
	notes: z.string().max(500).optional()
});
/** The bulk follow-up form: the same day, time and note, for one owner per lead (Go picks it). */
export const bulkReminderSchema = createReminderSchema.pick({
	due_date: true,
	due_time: true,
	notes: true
});
/**
 * Go's reminder filters (the list holds the reminders on leads in the caller's scope; every filter only narrows it).
 * `owner` and `team` name the member a reminder reminds; `owner=none` is refused, and `assignee` is gone.
 */
export interface ReminderListParams {
	/** the business-day bucket: before now, from now to the end of the day, after it */
	due?: 'overdue' | 'today' | 'upcoming';
	/** inclusive civil dates (`YYYY-MM-DD`) on the company's day */
	due_from?: string;
	due_to?: string;
	type?: ReminderType[];
	owner?: string[];
	team?: string;
	/** the lead's phone or name as typed (one at a time; more than 500 leads is 422 `search_too_broad`) */
	phone?: string;
	name?: string;
	/** `me`: the reminders that remind the caller, plus a leaver's when the caller is their effective manager. */
	responsible?: 'me';
	lead_id?: string;
	/** `due:asc` (default, overdue first) or `due:desc` */
	sort?: string;
}

/** The reschedule form: the new day and time of day (the business clock) and the note. */
export const rescheduleReminderSchema = z.object({
	due_date: z.string().min(1, 'form.required'),
	due_time: z.string().regex(/^\d{2}:\d{2}$/, 'form.required'),
	notes: z.string().max(500).optional()
});

/** `POST /crm/reminders/{id}/reschedule`: the new time (RFC 3339) and, when sent, the new note. */
export type RescheduleReminderRequest = z.output<typeof GoRescheduleReminderRequest>;
export type CreateReminderRequest = z.output<typeof CreateReminderRequest>;
export const createReminderResponseSchema = CreateReminderResponse;

// ── Assignment history ──────────────────────────────────────────────

export type LeadAssignment = z.output<typeof LeadAssignmentDto>;
export const listLeadAssignmentsResponseSchema = ListLeadAssignmentsResponse;
export const listLeadHistoryResponseSchema = ListLeadHistoryResponse;
export const listLeadReminderAssignmentsResponseSchema = ListLeadReminderAssignmentsResponse;
export type LeadReminderAssignment = z.output<typeof LeadReminderAssignmentDto>;

// ── Contacts, licences, duplicates ──────────────────────────────────

export const leadContactsResponseSchema = LeadContactsResponse;
export const createLeadContactResponseSchema = CreateLeadContactResponse;
export type LeadContact = z.output<typeof LeadContactDto>;
export type LeadContactBody = z.input<typeof LeadContactRequest>;
export const leadLicencesResponseSchema = LeadLicencesResponse;
export type LeadLicence = z.output<typeof LeadLicenceDto>;
export type LeadLicenceBody = z.input<typeof ReplaceLeadLicencesRequest>['items'][number];
export const leadDuplicatesResponseSchema = LeadDuplicatesResponse;
export type LeadDuplicates = z.output<typeof LeadDuplicatesResponse>;
export type DuplicateLead = z.output<typeof DuplicateLeadDto>;
/** What a lead not yet saved is looked up by (`GET /crm/lead-duplicates`). */
export type DuplicateKeys = { phone?: string; gstin?: string; name?: string; city?: string };

export const leadContactSchema = z.object({
	name: z.string().trim().min(1, 'form.required').max(100),
	role: z.string().trim().max(60),
	phone_e164: optionalMobileField,
	email: z.union([z.literal(''), formEmailField])
});

export const leadLicenceSchema = z
	.object({
		number: z
			.string()
			.transform(tidyDrugLicence)
			.superRefine((v, ctx) => {
				if (v === '') ctx.addIssue({ code: 'custom', message: 'form.required' });
				else if (checkDrugLicence(v))
					ctx.addIssue({ code: 'custom', message: 'form.errors.drugLicenceInvalid' });
			}),
		forms: z.array(z.string()),
		valid_from: z.string().optional(),
		valid_to: z.string().optional()
	})
	.refine((v) => !v.valid_to || !v.valid_from || v.valid_to >= v.valid_from, {
		path: ['valid_to'],
		message: 'form.errors.beforeValidFrom'
	});

/**
 * Gateway for the CRM leads module (`/v1/crm/leads`, `/v1/crm/reminders`).
 *
 * Layer rule (CLAUDE.md): components NEVER fetch directly; they go through `queries.ts`. Every response is parsed
 * at this boundary against Go's generated contract. A write answers the lead as `GET` would (200) or `204` when
 * the caller may write but not read it (ADR 0074), so the lead writes return `CrmLeadDto | null`.
 */
import { api, type LoadTransport } from '#lib/api/client.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import { listWorkItemsResponseSchema, type WorkItem } from '#lib/features/tasks/schemas.ts';
import {
	assignLeadResponseSchema,
	createLeadResponseSchema,
	createLeadSchema,
	createReminderResponseSchema,
	crmLeadDtoSchema,
	listCallLogsResponseSchema,
	listLeadAssignmentsResponseSchema,
	listLeadReminderAssignmentsResponseSchema,
	listLeadsResponseSchema,
	listRemindersResponseSchema,
	logCallResponseSchema,
	type AssignLeadResult,
	type CallLogDto,
	type ChangeStageRequest,
	type CreateLeadRequest,
	type CreateReminderRequest,
	type CrmLeadDto,
	type LeadAssignment,
	type LeadReminderAssignment,
	type ListLeadsParams,
	type ListRemindersResponse,
	type LoseLeadRequest,
	type LogCallRequest,
	type ReassignLeadRequest,
	type ReminderDto,
	type UpdateLeadRequest
} from './schemas';

// ── Reads ───────────────────────────────────────────────────────────

/** The `GET /crm/leads` query: Go's names (`pincode`, `name`, `page_size`). */
function leadsQuery(params: ListLeadsParams & CursorParams = {}) {
	return {
		stage: params.stage,
		temperature: params.temperature,
		assignee: params.assignee,
		assignee_status: params.assignee_status,
		unassigned: params.unassigned || undefined,
		source: params.source,
		city: params.city,
		pincode: params.pincode,
		business_type: params.business_type,
		medicine_system: params.medicine_system,
		name: params.name,
		handover: params.handover,
		missing: params.missing,
		...cursorQuery(params)
	};
}

/** One keyset page of leads in the caller's scope (ADR 0075/0076), newest first. */
export async function listLeads(
	params: ListLeadsParams & CursorParams = {},
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<CrmLeadDto>> {
	return toPage(
		await api.get('/v1/crm/leads', listLeadsResponseSchema, {
			query: leadsQuery(params),
			signal,
			via
		}),
		'items'
	);
}

/** A lead outside the caller's scope is 404 `lead_not_found`, exactly as one that does not exist. */
export function getLead(id: string, signal?: AbortSignal): Promise<CrmLeadDto> {
	return api.get(`/v1/crm/leads/${seg(id)}`, crmLeadDtoSchema, { signal });
}

// ── Writes: each answers the lead, or null on a 204 ─────────────────

/** Move between the open stages (`POST /stage`). Converting and losing are `convertLead` and `loseLead`. */
export function changeStage(id: string, req: ChangeStageRequest): Promise<CrmLeadDto | null> {
	return api.postResource(`/v1/crm/leads/${seg(id)}/stage`, req, crmLeadDtoSchema);
}

export function changeTemperature(
	id: string,
	new_temperature: CrmLeadDto['temperature']
): Promise<CrmLeadDto | null> {
	return api.postResource(
		`/v1/crm/leads/${seg(id)}/temperature`,
		{ new_temperature },
		crmLeadDtoSchema
	);
}

/** Won: a terminal stage. */
export function convertLead(id: string): Promise<CrmLeadDto | null> {
	return api.postResource(`/v1/crm/leads/${seg(id)}/convert`, {}, crmLeadDtoSchema);
}

/** Lost, with the reason: a terminal stage. */
export function loseLead(id: string, req: LoseLeadRequest): Promise<CrmLeadDto | null> {
	return api.postResource(`/v1/crm/leads/${seg(id)}/lose`, req, crmLeadDtoSchema);
}

/**
 * Hand a lead to another member (`POST /assign`, any stage, ADR 0076 W6). Go checks the lead is in the caller's scope
 * first (404 `lead_not_found`), then the target (422 `assignee_not_eligible`). The answer is the assignment, not the
 * lead: the caller re-reads the lead.
 */
export function reassignLead(id: string, req: ReassignLeadRequest): Promise<AssignLeadResult> {
	return api.postJson(`/v1/crm/leads/${seg(id)}/assign`, req, assignLeadResponseSchema);
}

/** `POST /crm/leads`, a lead the company found itself (`source: manual`). `201 { id }`; a phone held once is 409 `duplicate_phone`. */
export function createLead(req: CreateLeadRequest): Promise<{ id: string }> {
	return api.postJson('/v1/crm/leads', createLeadBody(req), createLeadResponseSchema);
}

/**
 * Go's create takes the profile enums without the "not given" `''`, so a blank field is left out; and only the fields
 * of `CreateLeadRequest`: Go refuses any other field with 400 `invalid_body` (4t RG2-M3).
 */
const CREATE_LEAD_FIELDS: ReadonlySet<string> = new Set(Object.keys(createLeadSchema.shape));
const createLeadBody = (req: CreateLeadRequest) =>
	Object.fromEntries(
		Object.entries(req).filter(([key, value]) => CREATE_LEAD_FIELDS.has(key) && value !== '')
	);

/** `PATCH /crm/leads/{id}`, the contact and profile. 200 with the lead, 204 otherwise. */
export function updateLead(id: string, req: UpdateLeadRequest): Promise<CrmLeadDto | null> {
	return api.patchResource(`/v1/crm/leads/${seg(id)}`, req, crmLeadDtoSchema);
}

// ── Calls ───────────────────────────────────────────────────────────

/**
 * One keyset page of a lead's calls, newest first, in the caller's lead scope (404 `lead_not_found` outside it).
 * A `page_size` outside 1..200 is a 400 `invalid_page_size`; `cursorQuery` clamps, so only a hand-built call hits it.
 */
export async function listLeadCalls(
	leadId: string,
	params: CursorParams = {},
	signal?: AbortSignal
): Promise<Page<CallLogDto>> {
	return toPage(
		await api.get(`/v1/crm/leads/${seg(leadId)}/calls`, listCallLogsResponseSchema, {
			query: cursorQuery(params),
			signal
		}),
		'items'
	);
}

export function logCall(leadId: string, req: LogCallRequest): Promise<{ call_id: string }> {
	return api.postJson(`/v1/crm/leads/${seg(leadId)}/calls`, req, logCallResponseSchema);
}

// ── Reminders ───────────────────────────────────────────────────────

/** Go's reminder filters (the list holds the reminders on leads in the caller's scope). */
export interface CrossReminderParams {
	/** `me`: the reminders that remind the caller, plus a leaver's when the caller is their effective manager. */
	responsible?: 'me';
	/** Narrows to one member's reminders (outside the scope it just finds nothing). */
	assignee?: string;
	lead_id?: string;
	type?: 'callback' | 'mature_lead' | 'manual';
}

export function listReminders(
	params: CrossReminderParams & CursorParams = {},
	signal?: AbortSignal
): Promise<ListRemindersResponse> {
	return api.get('/v1/crm/reminders', listRemindersResponseSchema, {
		query: {
			responsible: params.responsible,
			assignee: params.assignee,
			lead_id: params.lead_id,
			type: params.type,
			...cursorQuery(params)
		},
		signal
	});
}

/** One page of the pending reminders of a lead: Go's list with `lead_id` (there is no per-lead reminders read). */
export async function listLeadReminders(
	leadId: string,
	params: CursorParams = {},
	signal?: AbortSignal
): Promise<Page<ReminderDto>> {
	return toPage(await listReminders({ lead_id: leadId, ...params }, signal), 'items');
}

/** The sent and cancelled reminders of a lead, newest closed first (`GET /crm/leads/{id}/closed-reminders`). */
export async function listLeadClosedReminders(
	leadId: string,
	params: CursorParams = {},
	signal?: AbortSignal
): Promise<Page<ReminderDto>> {
	return toPage(
		await api.get(`/v1/crm/leads/${seg(leadId)}/closed-reminders`, listRemindersResponseSchema, {
			query: cursorQuery(params),
			signal
		}),
		'items'
	);
}

/** `POST /crm/leads/{id}/reminders`: remind one member at a time. 201 `{ reminder_id }`. */
export function createReminder(
	leadId: string,
	req: CreateReminderRequest
): Promise<{ reminder_id: string }> {
	return api.postJson(`/v1/crm/leads/${seg(leadId)}/reminders`, req, createReminderResponseSchema);
}

/** Mark a pending reminder sent (terminal). */
export function markReminderSent(id: string): Promise<void> {
	return api.post(`/v1/crm/reminders/${seg(id)}/sent`);
}

/** Cancel a pending reminder (terminal, reason required). A reminder outside the scope is 404 before any 422. */
export function cancelReminder(id: string, reason: string): Promise<void> {
	return api.post(`/v1/crm/reminders/${seg(id)}/cancel`, { reason });
}

// ── Tasks of a lead ─────────────────────────────────────────────────

/** The open tasks about one lead (`GET /tasks/work-items?lead_id=&open=true`), in the caller's task scope. */
export async function listLeadTasks(
	leadId: string,
	params: CursorParams = {},
	signal?: AbortSignal
): Promise<Page<WorkItem>> {
	return toPage(
		await api.get('/v1/tasks/work-items', listWorkItemsResponseSchema, {
			query: { lead_id: leadId, open: true, ...cursorQuery(params) },
			signal
		}),
		'items'
	);
}

// ── Assignment history ──────────────────────────────────────────────

/** One keyset page of who held a lead, newest first. */
export async function listLeadAssignments(
	leadId: string,
	params: CursorParams = {},
	signal?: AbortSignal
): Promise<Page<LeadAssignment>> {
	return toPage(
		await api.get(`/v1/crm/leads/${seg(leadId)}/assignments`, listLeadAssignmentsResponseSchema, {
			query: cursorQuery(params),
			signal
		}),
		'items'
	);
}

/** One keyset page of who a lead's reminders were moved between, newest first. */
export async function listLeadReminderAssignments(
	leadId: string,
	params: CursorParams = {},
	signal?: AbortSignal
): Promise<Page<LeadReminderAssignment>> {
	return toPage(
		await api.get(
			`/v1/crm/leads/${seg(leadId)}/reminder-assignments`,
			listLeadReminderAssignmentsResponseSchema,
			{ query: cursorQuery(params), signal }
		),
		'items'
	);
}

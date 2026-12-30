/**
 * Gateway for the CRM leads module (`/v1/crm/leads`, `/v1/crm/reminders`).
 *
 * Layer rule (CLAUDE.md): components NEVER fetch directly; they go through `queries.ts`. Every response is parsed
 * at this boundary against Go's generated contract. A write answers the lead as `GET` would (200) or `204` when
 * the caller may write but not read it (ADR 0074), so the lead writes return `CrmLeadDto | null`.
 */
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { codeOnField } from '#lib/api/api-errors.ts';
import { requestExport, type ExportFormat } from '#lib/api/export-jobs.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import { toActivity } from '#lib/features/audit/schemas.ts';
import { listWorkItemsResponseSchema, type WorkItem } from '#lib/features/tasks/schemas.ts';
import {
	addNoteResponseSchema,
	assignLeadResponseSchema,
	bulkChangeResponseSchema,
	createLeadResponseSchema,
	createLeadContactResponseSchema,
	createLeadSchema,
	createReminderResponseSchema,
	crmLeadDtoSchema,
	leadContactsResponseSchema,
	leadDuplicatesResponseSchema,
	leadLicencesResponseSchema,
	listCallLogsResponseSchema,
	listCompanyCallsResponseSchema,
	listLeadAssignmentsResponseSchema,
	listLeadHistoryResponseSchema,
	listLeadNotesResponseSchema,
	listLeadReminderAssignmentsResponseSchema,
	listLeadsResponseSchema,
	listRemindersResponseSchema,
	logCallResponseSchema,
	reminderDtoSchema,
	type AddNoteRequest,
	type AssignLeadResult,
	type BulkChangeResult,
	type BulkRemindersRequest,
	type BulkStageRequest,
	type BulkTemperatureRequest,
	type CallLogDto,
	type CompanyCall,
	type ListCompanyCallsParams,
	type ChangeStageRequest,
	type CreateLeadRequest,
	type CreateReminderRequest,
	type CrmLeadDto,
	type DuplicateKeys,
	type LeadAssignment,
	type LeadContact,
	type LeadContactBody,
	type LeadDuplicates,
	type LeadLicence,
	type LeadLicenceBody,
	type LeadNote,
	type LeadReminderAssignment,
	type ListLeadsParams,
	type ListRemindersResponse,
	type LoseLeadRequest,
	type LogCallRequest,
	type ReassignLeadRequest,
	type ReminderDto,
	type ReminderListParams,
	type RescheduleReminderRequest,
	type UpdateLeadRequest
} from './schemas';

// ── Reads ───────────────────────────────────────────────────────────

/** The `GET /crm/leads` query: Go's names, each filter as the list built it (a repeatable one is an array). */
function leadsQuery({ cursor, page_size, ...filters }: ListLeadsParams & CursorParams) {
	return { ...filters, ...cursorQuery({ cursor, page_size }) };
}

/** One keyset page of leads in the caller's scope (ADR 0075/0076), in the order `sort` names. */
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

/** Lost, for a coded reason. */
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

// ── Contacts, licences, duplicates, merge, undo ─────────────────────

export async function listLeadContacts(id: string, signal?: AbortSignal): Promise<LeadContact[]> {
	const res = await api.get(`/v1/crm/leads/${seg(id)}/contacts`, leadContactsResponseSchema, {
		signal
	});
	return res.items;
}

export function addLeadContact(id: string, body: LeadContactBody): Promise<{ id: string }> {
	return api.postJson(`/v1/crm/leads/${seg(id)}/contacts`, body, createLeadContactResponseSchema);
}

export function updateLeadContact(
	id: string,
	contactId: string,
	body: LeadContactBody
): Promise<void> {
	return api.patch(`/v1/crm/leads/${seg(id)}/contacts/${seg(contactId)}`, body);
}

export function deactivateLeadContact(id: string, contactId: string): Promise<void> {
	return api.post(`/v1/crm/leads/${seg(id)}/contacts/${seg(contactId)}/deactivate`);
}

export async function listLeadLicences(id: string, signal?: AbortSignal): Promise<LeadLicence[]> {
	const res = await api.get(`/v1/crm/leads/${seg(id)}/licences`, leadLicencesResponseSchema, {
		signal
	});
	return res.items;
}

/** `items` is the whole ACTIVE set: Go deactivates a stored number that is not listed, and never removes one. */
export async function replaceLeadLicences(
	id: string,
	items: LeadLicenceBody[]
): Promise<LeadLicence[]> {
	const res = await api.putJson(
		`/v1/crm/leads/${seg(id)}/licences`,
		{ items },
		leadLicencesResponseSchema
	);
	return res.items;
}

export function listLeadDuplicates(id: string, signal?: AbortSignal): Promise<LeadDuplicates> {
	return api.get(`/v1/crm/leads/${seg(id)}/duplicates`, leadDuplicatesResponseSchema, { signal });
}

export function findLeadDuplicates(
	keys: DuplicateKeys,
	signal?: AbortSignal
): Promise<LeadDuplicates> {
	return api.get('/v1/crm/lead-duplicates', leadDuplicatesResponseSchema, { query: keys, signal });
}

/** The lead `id` survives; `loserId` moves to stage merged. */
export function mergeLead(id: string, loserId: string): Promise<CrmLeadDto | null> {
	return api.postResource(
		`/v1/crm/leads/${seg(id)}/merge`,
		{ loser_id: loserId },
		crmLeadDtoSchema
	);
}

/** Sets `conversion_undo: pending`; Orders answers later, so the lead is read again until it does. */
export function undoConversion(id: string): Promise<CrmLeadDto | null> {
	return api.postResource(`/v1/crm/leads/${seg(id)}/undo-convert`, {}, crmLeadDtoSchema);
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

// ── Notes ───────────────────────────────────────────────────────────

/** One keyset page of a lead's notes, newest first, in the caller's lead scope. */
export async function listLeadNotes(
	leadId: string,
	params: CursorParams = {},
	signal?: AbortSignal
): Promise<Page<LeadNote>> {
	return toPage(
		await api.get(`/v1/crm/leads/${seg(leadId)}/notes`, listLeadNotesResponseSchema, {
			query: cursorQuery(params),
			signal
		}),
		'items'
	);
}

export function addNote(leadId: string, req: AddNoteRequest): Promise<{ id: string }> {
	return api.postJson(`/v1/crm/leads/${seg(leadId)}/notes`, req, addNoteResponseSchema);
}

// ── Reminders ───────────────────────────────────────────────────────

export function listReminders(
	params: ReminderListParams & CursorParams = {},
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<ListRemindersResponse> {
	const { cursor, page_size, ...filters } = params;
	return api.get('/v1/crm/reminders', listRemindersResponseSchema, {
		query: { ...filters, ...cursorQuery({ cursor, page_size }) },
		signal,
		via
	});
}

/** One keyset page of the follow-ups worklist: each row names its lead (name, phone, city). */
export async function listFollowUps(
	params: ReminderListParams & CursorParams = {},
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<ReminderDto>> {
	return toPage(await listReminders(params, signal, via), 'items');
}

/**
 * `POST /crm/reminders/{id}/reschedule`: a pending reminder moves to `due_at` (after now) and, when `notes` is sent,
 * takes the new note. `200` answers the reminder as its row in the list; `204` is a caller who may not read it back.
 * A time that has passed is 422 `due_in_past`, put on the time field the form shows it on.
 */
export async function rescheduleReminder(
	id: string,
	req: RescheduleReminderRequest
): Promise<ReminderDto | null> {
	try {
		return await api.postResource(
			`/v1/crm/reminders/${seg(id)}/reschedule`,
			req,
			reminderDtoSchema
		);
	} catch (err) {
		throw codeOnField(err, 'due_in_past', 'due_time');
	}
}

/** One page of the pending reminders of a lead: Go's list with `lead_id` (there is no per-lead reminders read). */
export async function listLeadReminders(
	leadId: string,
	params: CursorParams = {},
	signal?: AbortSignal
): Promise<Page<ReminderDto>> {
	return toPage(await listReminders({ lead_id: leadId, ...params }, signal), 'items');
}

/** A lost lead back to contacted (`POST /reopen`). */
export function reopenLead(id: string): Promise<CrmLeadDto | null> {
	return api.postResource(`/v1/crm/leads/${seg(id)}/reopen`, {}, crmLeadDtoSchema);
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

/** One keyset page of the writes that named a lead (Go's audit trail), newest first. */
export async function listLeadRecordHistory(
	leadId: string,
	params: CursorParams = {},
	signal?: AbortSignal
) {
	const page = await api.get(
		`/v1/crm/leads/${seg(leadId)}/history`,
		listLeadHistoryResponseSchema,
		{ query: cursorQuery(params), signal }
	);
	return toPage({ ...page, events: page.events.map(toActivity) }, 'events');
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

// ── Bulk changes on the selected leads (Go 5at) ─────────────────────

const bulkCall = (path: string, body: unknown, commandId: string): Promise<BulkChangeResult> =>
	api.postJson(path, body, bulkChangeResponseSchema, { headers: { 'X-Command-Id': commandId } });

/** Move the leads to a stage (a lost stage carries its reason); each lead is its own change, a lead that cannot move is skipped by code. */
export function bulkStage(req: BulkStageRequest, commandId: string): Promise<BulkChangeResult> {
	return bulkCall('/v1/crm/leads/stage-changes', req, commandId);
}

export function bulkTemperature(
	req: BulkTemperatureRequest,
	commandId: string
): Promise<BulkChangeResult> {
	return bulkCall('/v1/crm/leads/temperature-changes', req, commandId);
}

/** One reminder per lead for its owner; Go requires the command id (the same one, sent again, adds nothing twice). */
export function bulkReminders(
	req: BulkRemindersRequest,
	commandId: string
): Promise<BulkChangeResult> {
	return bulkCall('/v1/crm/leads/reminder-additions', req, commandId);
}

/** The list's filters and sort, as a file (W1 exports). */
export const exportLeads = (params: ListLeadsParams, format: ExportFormat) =>
	requestExport('/v1/crm/leads/export', { ...params, format });

// ── Lists as files (ADR 0094): the list's own filters and the format; Go ignores the sort. ──

export const exportReminders = (filters: object, format: ExportFormat) =>
	requestExport('/v1/crm/reminders/export', { ...filters, format });

/** One keyset page of the calls logged on the days asked, by members in the caller's lead scope. */
export async function listCompanyCalls(
	params: ListCompanyCallsParams & CursorParams,
	signal?: AbortSignal
): Promise<Page<CompanyCall>> {
	const { cursor, page_size, ...filters } = params;
	return toPage(
		await api.get('/v1/crm/calls', listCompanyCallsResponseSchema, {
			query: { ...filters, ...cursorQuery({ cursor, page_size }) },
			signal
		}),
		'items'
	);
}

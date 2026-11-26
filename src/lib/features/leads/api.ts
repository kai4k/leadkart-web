/**
 * Gateway for the CRM Leads module (`/v1/crm/leads`).
 *
 * Layer rule (CLAUDE.md): components NEVER fetch directly. They go
 * through this gateway via TanStack hooks in queries.ts. All responses
 * are Zod-parsed at the boundary via `parseResponse`.
 *
 * BFF cookie-auth: `api.*` already routes through `/api/*` (SvelteKit
 * proxy) which injects Bearer + `X-Tenant-Id` server-side from the
 * scope cookie. Multipart uploads bypass the JSON helper because the
 * body must be `FormData`; the proxy still forwards both untouched.
 */
import { seg } from '#lib/utils/path-segment.ts';
import { api, apiLegacy, parseResponse } from '#lib/api/client.ts';
import { CSV_TYPE, downloadBlob } from '#lib/utils/download.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import {
	crmLeadDtoSchema,
	listLeadsResponseSchema,
	listCallLogsResponseSchema,
	listRemindersResponseSchema,
	listLeadAssignmentsResponseSchema,
	listLeadReminderAssignmentsResponseSchema,
	logCallResponseSchema,
	assignLeadResponseSchema,
	bulkActionResultSchema,
	bulkUploadPreviewSchema,
	bulkUploadResultSchema,
	type CrmLeadDto,
	type ListLeadsResponse,
	type ListLeadsParams,
	type UpdateLeadRequest,
	type ReassignLeadRequest,
	type AssignLeadResult,
	type LogCallRequest,
	type CallLogDto,
	type ListRemindersResponse,
	type ReminderDto,
	type LeadAssignment,
	type LeadReminderAssignment,
	type BulkLeadActionRequest,
	type BulkActionResult,
	type BulkUploadPreview,
	type BulkUploadResult
} from './schemas';

// ── List ────────────────────────────────────────────────────────────

function buildListQuery(params: ListLeadsParams = {}): string {
	const qs = new URLSearchParams();
	if (params.cursor) qs.set('cursor', params.cursor);
	if (params.limit != null) qs.set('limit', String(params.limit));
	if (params.q) qs.set('q', params.q);
	for (const s of params.stage ?? []) qs.append('stage', s);
	for (const t of params.temperature ?? []) qs.append('temperature', t);
	if (params.assignee) qs.set('assignee', params.assignee);
	if (params.pin_code) qs.set('pin_code', params.pin_code);
	if (params.city) qs.set('city', params.city);
	if (params.state) qs.set('state', params.state);
	for (const r of params.product_range ?? []) qs.append('product_range', r);
	for (const d of params.dosage_form ?? []) qs.append('dosage_form', d);
	if (params.business_type) qs.set('business_type', params.business_type);
	if (params.medicine_system) qs.set('medicine_system', params.medicine_system);
	if (params.order_value_band) qs.set('order_value_band', params.order_value_band);
	if (params.buy_timeline) qs.set('buy_timeline', params.buy_timeline);
	if (params.has_drug_licence != null) qs.set('has_drug_licence', String(params.has_drug_licence));
	if (params.has_gst != null) qs.set('has_gst', String(params.has_gst));
	if (params.gst_verified != null) qs.set('gst_verified', String(params.gst_verified));
	if (params.created_from) qs.set('created_from', params.created_from);
	if (params.created_to) qs.set('created_to', params.created_to);
	if (params.sort) qs.set('sort', params.sort);
	const q = qs.toString();
	return q ? `/v1/crm/leads?${q}` : '/v1/crm/leads';
}

export async function listLeads(params: ListLeadsParams = {}): Promise<ListLeadsResponse> {
	const raw = await apiLegacy.get<unknown>(buildListQuery(params));
	return parseResponse(listLeadsResponseSchema, raw);
}

export async function getLead(id: string): Promise<CrmLeadDto> {
	const raw = await apiLegacy.get<unknown>(`/v1/crm/leads/${seg(id)}`);
	return parseResponse(crmLeadDtoSchema, raw);
}

export async function updateLead(id: string, req: UpdateLeadRequest): Promise<CrmLeadDto> {
	const raw = await apiLegacy.patch<unknown>(`/v1/crm/leads/${seg(id)}`, req);
	return parseResponse(crmLeadDtoSchema, raw);
}

/**
 * Hand a lead to another member (`POST /assign`, any stage, ADR 0076 W6). Go checks the lead is in the caller's scope
 * first (404 `lead_not_found`), then the target (422 `assignee_not_eligible`). The answer is the assignment, not the
 * lead: the caller re-reads the lead.
 */
export function reassignLead(id: string, req: ReassignLeadRequest): Promise<AssignLeadResult> {
	return api.postJson(`/v1/crm/leads/${seg(id)}/assign`, req, assignLeadResponseSchema);
}

// ── CallLogs ────────────────────────────────────────────────────────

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

/** Mark a pending reminder sent (terminal). */
export function markReminderSent(id: string): Promise<void> {
	return api.post(`/v1/crm/reminders/${seg(id)}/sent`);
}

/** Cancel a pending reminder (terminal, reason required). A reminder outside the scope is 404 before any 422. */
export function cancelReminder(id: string, reason: string): Promise<void> {
	return api.post(`/v1/crm/reminders/${seg(id)}/cancel`, { reason });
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

// ── Bulk action ─────────────────────────────────────────────────────

export async function bulkLeadAction(req: BulkLeadActionRequest): Promise<BulkActionResult> {
	const raw = await apiLegacy.post<unknown>('/v1/crm/leads/bulk-action', req);
	return parseResponse(bulkActionResultSchema, raw);
}

// ── Multipart bulk upload ───────────────────────────────────────────

export async function bulkUploadPreview(file: File): Promise<BulkUploadPreview> {
	const fd = new FormData();
	fd.append('file', file);
	return api.postForm('/v1/crm/leads/bulk-upload/preview', fd, bulkUploadPreviewSchema);
}

export async function bulkUploadCommit(
	file: File,
	upsertBy: 'mobile_number' | 'none' = 'none'
): Promise<BulkUploadResult> {
	const fd = new FormData();
	fd.append('file', file);
	fd.append('upsert_by', upsertBy);
	return api.postForm('/v1/crm/leads/bulk-upload/commit', fd, bulkUploadResultSchema);
}

/**
 * CSV export with the same filter set as `listLeads`, saved as a file through the one download
 * helper. Not a link: a plain navigation cannot carry the context header the BFF requires on every
 * call. The Blob is `text/csv` whatever the response said.
 */
export async function exportLeads(params: ListLeadsParams = {}): Promise<void> {
	const csv = await api.getBlob('/v1/crm/leads/export', CSV_TYPE, {
		query: {
			q: params.q,
			stage: params.stage,
			temperature: params.temperature,
			assignee: params.assignee
		}
	});
	downloadBlob(csv, 'leads.csv');
}

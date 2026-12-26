/**
 * TanStack Query hooks for the leads screens.
 *
 * A write answers the lead (200) or nothing (204, ADR 0074): `createResourceMutation` puts the answer into the
 * detail cache (`writes`), re-reads the same key on a 204, and invalidates the lists that show the lead. Nothing
 * here writes `await mutate(); await refetch()` (`check-no-mutate-then-refetch`).
 */
import { createQuery, useQueryClient, type InfiniteData } from '@tanstack/svelte-query';
import type { LoadTransport } from '#lib/api/client.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import type { Page } from '#lib/api/pagination.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import { bulkChangeToast, bulkRequestKey } from './view-models';
import type { CommandIds } from '#lib/utils/command-ids.ts';
import type {
	AddNoteRequest,
	BulkChangeResult,
	BulkRemindersRequest,
	BulkStageRequest,
	BulkTemperatureRequest,
	ChangeStageRequest,
	CompanyCall,
	ListCompanyCallsParams,
	CreateLeadRequest,
	CreateReminderRequest,
	CrmLeadDto,
	DuplicateKeys,
	LeadContactBody,
	LeadLicenceBody,
	LeadTemperature,
	ListLeadsParams,
	LogCallRequest,
	LoseLeadRequest,
	ReassignLeadRequest,
	ReminderDto,
	ReminderListParams,
	RescheduleReminderRequest,
	UpdateLeadRequest
} from './schemas';

export const leadsKeys = {
	all: queryRoots.crmLeads,
	lists: () => [...leadsKeys.all, 'list'] as const,
	list: (params: ListLeadsParams) => [...leadsKeys.lists(), params] as const,
	detail: (id: string) => [...leadsKeys.all, 'detail', id] as const,
	calls: (id: string) => [...leadsKeys.all, 'calls', id] as const,
	notes: (id: string) => [...leadsKeys.all, 'notes', id] as const,
	/** Every reminder read (one lead's pending or closed, or Home's "mine"): one prefix to refresh after a reminder changes. */
	remindersRoot: () => [...leadsKeys.all, 'reminders'] as const,
	/** The follow-ups worklist's pages, one entry per set of params. */
	followUps: (params: ReminderListParams) =>
		[...leadsKeys.remindersRoot(), 'follow-ups', params] as const,
	followUpsRoot: () => [...leadsKeys.remindersRoot(), 'follow-ups'] as const,
	reminders: (id: string) => [...leadsKeys.remindersRoot(), 'lead', id] as const,
	closedReminders: (id: string) => [...leadsKeys.remindersRoot(), 'closed', id] as const,
	tasks: (id: string) => [...leadsKeys.all, 'tasks', id] as const,
	/** Who held the lead / who its reminders were moved between. */
	history: (id: string) => [...leadsKeys.all, 'history', id] as const,
	reminderHistory: (id: string) => [...leadsKeys.all, 'reminder-history', id] as const,
	record: (id: string) => [...leadsKeys.all, 'record', id] as const,
	contacts: (id: string) => [...leadsKeys.all, 'contacts', id] as const,
	licences: (id: string) => [...leadsKeys.all, 'licences', id] as const,
	duplicates: (id: string) => [...leadsKeys.all, 'duplicates', id] as const,
	duplicateCheck: (keys: DuplicateKeys) => [...leadsKeys.all, 'duplicate-check', keys] as const
};

// ── Reads ───────────────────────────────────────────────────────────

/** One view's list read: its key and its page read (the list's query, and the first screen the load reads). */
export const leadsListRead = (params: ListLeadsParams, via?: LoadTransport) => ({
	queryKey: leadsKeys.list(params),
	queryFn: ({ cursor, signal }: { cursor: string | undefined; signal: AbortSignal }) =>
		api.listLeads({ ...params, cursor }, signal, via)
});

/** The leads of one view, loaded as the list scrolls (keyset, newest first); `enabled` holds it back. */
export function leadsList(
	getParams: () => ListLeadsParams,
	enabled: () => boolean = () => true
): InfiniteList<CrmLeadDto> {
	return createInfiniteList<CrmLeadDto>({
		read: () => leadsListRead(getParams()),
		enabled
	});
}

/** The follow-ups worklist's read: its key and its page read (the list's query, and the first screen the load reads). */
export const followUpsRead = (params: ReminderListParams, via?: LoadTransport) => ({
	queryKey: leadsKeys.followUps(params),
	queryFn: ({ cursor, signal }: { cursor: string | undefined; signal: AbortSignal }) =>
		api.listFollowUps({ ...params, cursor }, signal, via)
});

/**
 * The follow-ups, loaded as the list scrolls. A page may be short or empty and still carry `has_more` (Go filters a
 * page after it reads it): the list goes on loading and never reads such a page as the end.
 */
export function followUpsList(
	getParams: () => ReminderListParams,
	enabled: () => boolean = () => true
): InfiniteList<ReminderDto> {
	return createInfiniteList<ReminderDto>({
		read: () => followUpsRead(getParams()),
		enabled,
		continuesAfter: () => true
	});
}

export function leadDetailQuery(getId: () => string) {
	return createQuery(() => ({
		queryKey: leadsKeys.detail(getId()),
		queryFn: ({ signal }) => api.getLead(getId(), signal),
		enabled: Boolean(getId()),
		// Orders answers an undo of a conversion later: read again until it has
		refetchInterval: (query) => (query.state.data?.conversion_undo === 'pending' ? 4000 : false)
	}));
}

/** A lead's keyset-paged reads: one entry each (query key, gateway call). */
const LEAD_LISTS = {
	calls: { key: leadsKeys.calls, read: api.listLeadCalls },
	notes: { key: leadsKeys.notes, read: api.listLeadNotes },
	assignments: { key: leadsKeys.history, read: api.listLeadAssignments },
	reminderAssignments: { key: leadsKeys.reminderHistory, read: api.listLeadReminderAssignments },
	record: { key: leadsKeys.record, read: api.listLeadRecordHistory },
	/** The pending reminders (Go's `GET /crm/reminders?lead_id=`). */
	reminders: { key: leadsKeys.reminders, read: api.listLeadReminders },
	/** The sent and cancelled reminders (`GET /crm/leads/{id}/closed-reminders`). */
	closedReminders: { key: leadsKeys.closedReminders, read: api.listLeadClosedReminders },
	/** The open tasks about the lead (`GET /tasks/work-items?lead_id=&open=true`). */
	tasks: { key: leadsKeys.tasks, read: api.listLeadTasks }
} as const;

type LeadListKind = keyof typeof LEAD_LISTS;
type LeadListRow<K extends LeadListKind> = Awaited<
	ReturnType<(typeof LEAD_LISTS)[K]['read']>
>['items'][number];

/**
 * One lead's paged read, loaded as the list scrolls. `active` holds the request back until the person opens the
 * tab that shows it, so a lead page asks only for what is on screen.
 */
export function leadList<K extends LeadListKind>(
	kind: K,
	getId: () => string,
	active: () => boolean = () => true
): InfiniteList<LeadListRow<K>> {
	const { key, read } = LEAD_LISTS[kind] as {
		key: (id: string) => readonly unknown[];
		read: (id: string, p: { cursor?: string }, s: AbortSignal) => Promise<Page<LeadListRow<K>>>;
	};
	return createInfiniteList<LeadListRow<K>>({
		read: () => ({
			queryKey: key(getId()),
			queryFn: ({ cursor, signal }) => read(getId(), { cursor }, signal)
		}),
		enabled: () => active() && Boolean(getId())
	});
}

// ── Writes ──────────────────────────────────────────────────────────

/** Every write that changes a lead refreshes the lists that show it. */
const lists = () => [leadsKeys.lists()];

/** Stage, temperature, convert, lose, edit: the lead is written into its detail entry, or re-read on a 204. */
function leadWrite<V extends { id: string }>(
	fn: (vars: V) => Promise<CrmLeadDto | null>,
	successToast: string,
	/** a form or dialog shows the failure itself; a stone or a select leaves it to the global toast */
	inlineErrors: boolean
) {
	return createResourceMutation({
		fn,
		writes: (vars: V, lead) => [[leadsKeys.detail(vars.id), lead]],
		invalidate: (v: V) => [...lists(), leadsKeys.record(v.id)],
		successToast,
		inlineErrors
	});
}

export function changeStageMutation() {
	return leadWrite(
		(v: { id: string; req: ChangeStageRequest }) => api.changeStage(v.id, v.req),
		'Stage updated',
		false
	);
}

export function changeTemperatureMutation() {
	return leadWrite(
		(v: { id: string; temperature: LeadTemperature }) => api.changeTemperature(v.id, v.temperature),
		'Temperature updated',
		false
	);
}

export function convertLeadMutation() {
	return leadWrite((v: { id: string }) => api.convertLead(v.id), 'Lead converted', false);
}

export function loseLeadMutation() {
	return leadWrite(
		(v: { id: string; req: LoseLeadRequest }) => api.loseLead(v.id, v.req),
		'Lead marked lost',
		true
	);
}

export function reopenLeadMutation() {
	return leadWrite((v: { id: string }) => api.reopenLead(v.id), 'Lead reopened', false);
}

/** `PATCH /crm/leads/{id}`: the lead as `GET` returns it, or `204`. */
export function updateLeadMutation() {
	return leadWrite(
		(v: { id: string; req: UpdateLeadRequest }) => api.updateLead(v.id, v.req),
		'Lead updated',
		true
	);
}

/** A create answers `{ id }`, never the lead. */
export function createLeadMutation() {
	return createResourceMutation({
		fn: (req: CreateLeadRequest) => api.createLead(req),
		invalidate: lists,
		successToast: 'Lead added',
		inlineErrors: true
	});
}

export function reassignLeadMutation() {
	return createResourceMutation({
		fn: (v: { id: string; req: ReassignLeadRequest }) => api.reassignLead(v.id, v.req),
		// Go answers the assignment ({ assignment_id, assignee_membership_id }), not the lead: every read of it is re-read,
		// the lead's reminders and tasks move with it (ADR 0076 L4, G4e)
		invalidate: (v) => [
			leadsKeys.detail(v.id),
			leadsKeys.history(v.id),
			leadsKeys.record(v.id),
			leadsKeys.remindersRoot(),
			leadsKeys.reminderHistory(v.id),
			leadsKeys.tasks(v.id),
			leadsKeys.lists(),
			// open tasks follow the lead (Go moves them), so any task read elsewhere is stale too
			queryRoots.tasks
		],
		successToast: 'Lead reassigned',
		inlineErrors: true
	});
}

export function logCallMutation() {
	return createResourceMutation({
		fn: (v: { id: string; req: LogCallRequest }) => api.logCall(v.id, v.req),
		invalidate: (v) => [leadsKeys.calls(v.id), leadsKeys.detail(v.id)],
		successToast: 'Call logged',
		inlineErrors: true
	});
}

export function addNoteMutation() {
	return createResourceMutation({
		fn: (v: { id: string; req: AddNoteRequest }) => api.addNote(v.id, v.req),
		invalidate: (v) => [leadsKeys.notes(v.id)],
		successToast: 'Note added',
		inlineErrors: true
	});
}

export function createReminderMutation() {
	return createResourceMutation({
		fn: (v: { id: string; req: CreateReminderRequest }) => api.createReminder(v.id, v.req),
		invalidate: () => [leadsKeys.remindersRoot()],
		successToast: 'Reminder set',
		inlineErrors: true
	});
}

/**
 * A reminder is marked sent ("Done"), or cancelled with a reason (Go has no snooze). Both answer 204: every reminder
 * read is re-read, and the lead's next follow-up with them (its lists and, when the caller names it, its record).
 */
export function reminderMutation() {
	return createResourceMutation({
		fn: (vars: { id: string; leadId?: string; cancel?: { reason: string } }): Promise<void> =>
			vars.cancel ? api.cancelReminder(vars.id, vars.cancel.reason) : api.markReminderSent(vars.id),
		invalidate: (vars) => [
			leadsKeys.remindersRoot(),
			leadsKeys.lists(),
			...(vars.leadId ? [leadsKeys.detail(vars.leadId)] : [])
		],
		successToast: (vars) => (vars.cancel ? 'Reminder cancelled' : 'Reminder marked sent'),
		inlineErrors: true
	});
}

/** Put a rescheduled reminder where the worklist shows it, so the row moves its time before the re-read lands. */
const patchFollowUp = (qc: ReturnType<typeof useQueryClient>, row: ReminderDto) =>
	qc.setQueriesData<InfiniteData<Page<ReminderDto>>>(
		{ queryKey: leadsKeys.followUpsRoot() },
		(old) =>
			old && {
				...old,
				pages: old.pages.map((p) => ({
					...p,
					items: p.items.map((r) => (r.id === row.id ? row : r))
				}))
			}
	);

/**
 * Move a pending reminder to a new time (and note). Go answers the reminder as its worklist row (200): it is written
 * into the open pages as the answer arrives, then the reminder reads and the lead's next follow-up are re-read.
 */
export function rescheduleReminderMutation() {
	const qc = useQueryClient();
	return createResourceMutation({
		fn: async (v: { id: string; leadId: string; req: RescheduleReminderRequest }) => {
			const row = await api.rescheduleReminder(v.id, v.req);
			if (row) patchFollowUp(qc, row);
			return row;
		},
		invalidate: (v) => [leadsKeys.remindersRoot(), leadsKeys.lists(), leadsKeys.detail(v.leadId)],
		// a reminder that was done or cancelled meanwhile: the worklist shows what is left
		invalidateOnError: (_v, err) =>
			(err as { code?: string }).code === 'reminder_not_pending' ? [leadsKeys.remindersRoot()] : [],
		successToast: 'Follow-up moved',
		inlineErrors: true
	});
}

// ── Bulk changes on the selected leads ──────────────────────────────

/**
 * One bulk change: the lists re-read once, one toast naming changed and skipped; a refused call stays in the dialog.
 * Its command id belongs to the request (`bulkRequestKey`), not to a dialog opening: the same body sent again after a
 * failure is the same command, and the id is dropped only after a 2xx.
 */
function bulkChangeMutation<TReq extends { lead_ids: readonly string[] }>(
	send: (req: TReq, commandId: string) => Promise<BulkChangeResult>
) {
	return createResourceMutation({
		fn: (v: { req: TReq; commandIds: CommandIds }) =>
			v.commandIds.run(bulkRequestKey(v.req), (commandId) => send(v.req, commandId)),
		invalidate: () => [leadsKeys.all],
		successToast: (_v, data) => bulkChangeToast(data),
		successToastVariant: (_v, data) => (data.skipped.length > 0 ? 'warning' : 'success'),
		inlineErrors: true
	});
}

export const bulkStageMutation = () => bulkChangeMutation<BulkStageRequest>(api.bulkStage);
export const bulkTemperatureMutation = () =>
	bulkChangeMutation<BulkTemperatureRequest>(api.bulkTemperature);
export const bulkReminderMutation = () =>
	bulkChangeMutation<BulkRemindersRequest>(api.bulkReminders);

export { exportLeads } from './api';

export { exportReminders } from './api';

/** The company's calls, loaded as the list scrolls. */
export function companyCallsList(
	getParams: () => ListCompanyCallsParams
): InfiniteList<CompanyCall> {
	return createInfiniteList<CompanyCall>({
		read: () => ({
			queryKey: [...leadsKeys.all, 'company-calls', getParams()],
			queryFn: ({ cursor, signal }) => api.listCompanyCalls({ ...getParams(), cursor }, signal)
		})
	});
}

// ── Contacts, licences, duplicates, merge, undo ─────────────────────

export function leadContactsQuery(getId: () => string) {
	return createQuery(() => ({
		queryKey: leadsKeys.contacts(getId()),
		queryFn: ({ signal }) => api.listLeadContacts(getId(), signal)
	}));
}

export function leadLicencesQuery(getId: () => string) {
	return createQuery(() => ({
		queryKey: leadsKeys.licences(getId()),
		queryFn: ({ signal }) => api.listLeadLicences(getId(), signal)
	}));
}

export function leadDuplicatesQuery(getId: () => string) {
	return createQuery(() => ({
		queryKey: leadsKeys.duplicates(getId()),
		queryFn: ({ signal }) => api.listLeadDuplicates(getId(), signal)
	}));
}

/** What a new lead's mobile or GSTIN already matches; asked only once one of them is whole. */
export function duplicateCheckQuery(getKeys: () => DuplicateKeys) {
	return createQuery(() => {
		const keys = getKeys();
		return {
			queryKey: leadsKeys.duplicateCheck(keys),
			queryFn: ({ signal }) => api.findLeadDuplicates(keys, signal),
			enabled: Boolean(keys.phone || keys.gstin)
		};
	});
}

const contactKeys = (leadId: string) => [
	leadsKeys.contacts(leadId),
	leadsKeys.duplicates(leadId),
	leadsKeys.record(leadId)
];

export function saveLeadContactMutation() {
	return createResourceMutation({
		fn: async (v: { leadId: string; contactId?: string; body: LeadContactBody }): Promise<void> => {
			if (v.contactId) await api.updateLeadContact(v.leadId, v.contactId, v.body);
			else await api.addLeadContact(v.leadId, v.body);
		},
		invalidate: (v) => contactKeys(v.leadId),
		successToast: 'Contact saved',
		inlineErrors: true
	});
}

export function deactivateLeadContactMutation() {
	return createResourceMutation({
		fn: (v: { leadId: string; contactId: string }) =>
			api.deactivateLeadContact(v.leadId, v.contactId),
		invalidate: (v) => contactKeys(v.leadId),
		successToast: 'Contact deactivated'
	});
}

export function replaceLeadLicencesMutation() {
	return createResourceMutation({
		fn: (v: { leadId: string; items: LeadLicenceBody[] }) =>
			api.replaceLeadLicences(v.leadId, v.items),
		invalidate: (v) => [
			leadsKeys.licences(v.leadId),
			leadsKeys.detail(v.leadId),
			leadsKeys.record(v.leadId),
			...lists()
		],
		successToast: 'Licences saved',
		inlineErrors: true
	});
}

export function mergeLeadMutation() {
	return createResourceMutation({
		fn: (v: { id: string; loserId: string }) => api.mergeLead(v.id, v.loserId),
		// both leads, their reminders, contacts and lists change
		invalidate: () => [leadsKeys.all],
		successToast: 'Leads merged'
	});
}

export function undoConversionMutation() {
	return leadWrite((v: { id: string }) => api.undoConversion(v.id), 'Undo requested', false);
}

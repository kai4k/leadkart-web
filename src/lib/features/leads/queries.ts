/**
 * TanStack Query hooks for the leads screens.
 *
 * A write answers the lead (200) or nothing (204, ADR 0074): `createResourceMutation` puts the answer into the
 * detail cache (`writes`), re-reads the same key on a 204, and invalidates the lists that show the lead. Nothing
 * here writes `await mutate(); await refetch()` (`check-no-mutate-then-refetch`).
 */
import { createQuery } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import type { Page } from '#lib/api/pagination.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type {
	ChangeStageRequest,
	CreateLeadRequest,
	CreateReminderRequest,
	CrmLeadDto,
	LeadTemperature,
	ListLeadsParams,
	LogCallRequest,
	LoseLeadRequest,
	ReassignLeadRequest,
	UpdateLeadRequest
} from './schemas';

export const leadsKeys = {
	all: queryRoots.crmLeads,
	lists: () => [...leadsKeys.all, 'list'] as const,
	list: (params: ListLeadsParams) => [...leadsKeys.lists(), params] as const,
	detail: (id: string) => [...leadsKeys.all, 'detail', id] as const,
	calls: (id: string) => [...leadsKeys.all, 'calls', id] as const,
	/** Every reminder read (one lead's pending or closed, or "mine"): one prefix to refresh after a reminder changes. */
	remindersRoot: () => [...leadsKeys.all, 'reminders'] as const,
	reminders: (id: string) => [...leadsKeys.remindersRoot(), 'lead', id] as const,
	closedReminders: (id: string) => [...leadsKeys.remindersRoot(), 'closed', id] as const,
	myReminders: (pageSize: number) => [...leadsKeys.remindersRoot(), 'mine', pageSize] as const,
	tasks: (id: string) => [...leadsKeys.all, 'tasks', id] as const,
	/** Who held the lead / who its reminders were moved between. */
	history: (id: string) => [...leadsKeys.all, 'history', id] as const,
	reminderHistory: (id: string) => [...leadsKeys.all, 'reminder-history', id] as const
};

// ── Reads ───────────────────────────────────────────────────────────

/** The leads of one view, loaded as the list scrolls (keyset, newest first); `enabled` holds it back. */
export function leadsList(
	getParams: () => ListLeadsParams,
	enabled: () => boolean = () => true
): InfiniteList<CrmLeadDto> {
	return createInfiniteList<CrmLeadDto>({
		queryKey: () => leadsKeys.list(getParams()),
		queryFn: ({ cursor, signal }) => api.listLeads({ ...getParams(), cursor }, signal),
		enabled
	});
}

export function leadDetailQuery(getId: () => string) {
	return createQuery(() => ({
		queryKey: leadsKeys.detail(getId()),
		queryFn: ({ signal }) => api.getLead(getId(), signal),
		enabled: Boolean(getId())
	}));
}

/** A lead's keyset-paged reads: one entry each (query key, gateway call). */
const LEAD_LISTS = {
	calls: { key: leadsKeys.calls, read: api.listLeadCalls },
	assignments: { key: leadsKeys.history, read: api.listLeadAssignments },
	reminderAssignments: { key: leadsKeys.reminderHistory, read: api.listLeadReminderAssignments },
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
		queryKey: () => key(getId()),
		queryFn: ({ cursor, signal }) => read(getId(), { cursor }, signal),
		enabled: () => active() && Boolean(getId())
	});
}

/** The reminders that remind the caller (`?responsible=me`), the first `pageSize` of them (soonest first). */
export function myRemindersQuery(pageSize: number) {
	return createQuery(() => ({
		queryKey: leadsKeys.myReminders(pageSize),
		queryFn: ({ signal }) => api.listReminders({ responsible: 'me', page_size: pageSize }, signal)
	}));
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
		invalidate: lists,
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

export function createReminderMutation() {
	return createResourceMutation({
		fn: (v: { id: string; req: CreateReminderRequest }) => api.createReminder(v.id, v.req),
		invalidate: () => [leadsKeys.remindersRoot()],
		successToast: 'Reminder set',
		inlineErrors: true
	});
}

/** A reminder is marked sent, or cancelled with a reason (Go has no snooze). Both answer 204: every reminder read is re-read. */
export function reminderMutation() {
	return createResourceMutation({
		fn: (vars: { id: string; cancel?: { reason: string } }): Promise<void> =>
			vars.cancel ? api.cancelReminder(vars.id, vars.cancel.reason) : api.markReminderSent(vars.id),
		invalidate: () => [leadsKeys.remindersRoot()],
		successToast: (vars) => (vars.cancel ? 'Reminder cancelled' : 'Reminder marked sent'),
		inlineErrors: true
	});
}

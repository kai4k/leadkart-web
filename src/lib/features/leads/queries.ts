/**
 * TanStack Query hooks for the CRM Leads module.
 *
 * Pattern notes:
 *   - leadsInfiniteQuery wraps `createInfiniteList` so the page can drop a
 *     sentinel + render `list.items` directly.
 *   - Mutations (per ADR 0038) return the updated DTO; we `setQueryData`
 *     to seed the cache BEFORE invalidating the list, so the row updates
 *     in place without an extra round-trip.
 *   - changeStage / changeTemperature are optimistic via the shared
 *     `useOptimisticMutation` hook — snapshot detail cache, project the
 *     new value, roll back on error, toast on success with Undo.
 */
import { createQuery, createMutation, useQueryClient } from '@tanstack/svelte-query';
import * as api from './api';
import { toast } from '#lib/components/ui/index.ts';
import { createResourceMutation, INLINE_ERRORS_META } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, useOptimisticMutation, type InfiniteList } from '#lib/hooks/index.ts';
import type { Page } from '#lib/api/pagination.ts';
import type {
	CrmLeadDto,
	ListLeadsParams,
	UpdateLeadRequest,
	ReassignLeadRequest,
	LogCallRequest,
	BulkLeadActionRequest,
	LeadStage,
	LeadTemperature
} from './schemas';
import type { CrossReminderParams } from './api';

/** Shape TanStack stores for a `createInfiniteQuery` of leads. */
type LeadsInfiniteCache = {
	pages: Page<CrmLeadDto>[];
	pageParams: unknown[];
};

/**
 * Apply `mapRow` to every page in a cached infinite-list envelope so an
 * optimistic mutation reflects in the kanban / table in place — no
 * flicker while the list refetches.
 *
 * Tolerant of:
 *   - cached value being a plain list envelope `{ items, has_more, ... }`
 *     (the leads list goes through `createInfiniteList` so this branch
 *     normally won't fire, but the runtime guard keeps the projector
 *     safe across any future caller).
 *   - cached value being a TanStack infinite-cache wrapper.
 */
function projectLeadsListCache(cache: unknown, mapRow: (lead: CrmLeadDto) => CrmLeadDto): unknown {
	if (!cache || typeof cache !== 'object') return cache;
	const c = cache as Partial<LeadsInfiniteCache> & Partial<Page<CrmLeadDto>>;
	if (Array.isArray(c.pages)) {
		return {
			...c,
			pages: c.pages.map((p) => ({ ...p, items: p.items.map(mapRow) }))
		};
	}
	if (Array.isArray(c.items)) {
		return { ...c, items: c.items.map(mapRow) };
	}
	return cache;
}

const leadsKeys = {
	all: queryRoots.crmLeads,
	lists: () => [...leadsKeys.all, 'list'] as const,
	list: (params: ListLeadsParams) => [...leadsKeys.lists(), params] as const,
	detail: (id: string) => [...leadsKeys.all, 'detail', id] as const,
	calls: (id: string) => [...leadsKeys.all, 'calls', id] as const,
	/** Every reminder read (one lead's, or "mine"): one prefix to refresh after a reminder changes. */
	remindersRoot: () => [...leadsKeys.all, 'reminders'] as const,
	reminders: (id: string) => [...leadsKeys.remindersRoot(), 'lead', id] as const,
	myReminders: (params: CrossReminderParams) =>
		[...leadsKeys.remindersRoot(), 'mine', params] as const,
	/** Who held the lead / who its reminders were moved between. */
	history: (id: string) => [...leadsKeys.all, 'history', id] as const,
	reminderHistory: (id: string) => [...leadsKeys.all, 'reminder-history', id] as const
};

// ── Queries ─────────────────────────────────────────────────────────

export function leadsInfiniteQuery(getParams: () => ListLeadsParams): InfiniteList<CrmLeadDto> {
	return createInfiniteList<CrmLeadDto>({
		queryKey: () => leadsKeys.list(getParams()),
		queryFn: ({ cursor }) =>
			api.listLeads({ ...getParams(), cursor }).then((r) => ({
				items: r.items,
				has_more: r.has_more,
				next_cursor: r.next_cursor ?? undefined
			}))
	});
}

export function leadDetailQuery(id: string) {
	return createQuery(() => ({
		queryKey: leadsKeys.detail(id),
		queryFn: () => api.getLead(id),
		enabled: Boolean(id)
	}));
}

/** A lead's keyset-paged reads: one entry each (query key, gateway call). */
const LEAD_LISTS = {
	calls: { key: leadsKeys.calls, read: api.listLeadCalls },
	assignments: { key: leadsKeys.history, read: api.listLeadAssignments },
	reminderAssignments: { key: leadsKeys.reminderHistory, read: api.listLeadReminderAssignments },
	/** The pending reminders (Go's `GET /crm/reminders?lead_id=`). */
	reminders: { key: leadsKeys.reminders, read: api.listLeadReminders }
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

/** The reminders that remind the caller (`?responsible=me`), first page: a person's own pending list is short. */
export function myRemindersQuery() {
	return createQuery(() => ({
		queryKey: leadsKeys.myReminders({ responsible: 'me' }),
		queryFn: ({ signal }) => api.listReminders({ responsible: 'me' }, signal)
	}));
}

// ── Mutations ───────────────────────────────────────────────────────

export function updateLeadMutation() {
	const qc = useQueryClient();
	return createMutation(() => ({
		mutationFn: ({ id, req }: { id: string; req: UpdateLeadRequest }) => api.updateLead(id, req),
		meta: INLINE_ERRORS_META,
		onSuccess: (lead) => {
			qc.setQueryData(leadsKeys.detail(lead.id), lead);
			void qc.invalidateQueries({ queryKey: leadsKeys.lists() });
			toast.success('Lead updated');
		}
	}));
}

/**
 * Optimistic stage change — used by the kanban drag handler AND the
 * table-row inline picker. Snapshots the detail cache, projects the
 * new stage, rolls back on error, and toasts with an Undo button that
 * fires the reverse PATCH.
 */
export function changeStageMutation() {
	const qc = useQueryClient();
	return useOptimisticMutation<
		{ id: string; stage: LeadStage; previous: LeadStage },
		CrmLeadDto,
		{ prevDetail?: CrmLeadDto }
	>({
		fn: ({ id, stage }) => api.updateLead(id, { stage }),
		// Cancel BOTH the row's detail query AND every list query — a
		// late list refetch would otherwise overwrite the optimistic
		// kanban projection mid-flip.
		cancelKeys: () => [[...leadsKeys.all, 'detail'], leadsKeys.lists()],
		onMutate: ({ id }) => ({
			prevDetail: qc.getQueryData<CrmLeadDto>(leadsKeys.detail(id))
		}),
		applyOptimistic: ({ id, stage }, ctx) => {
			if (ctx.prevDetail) {
				qc.setQueryData<CrmLeadDto>(leadsKeys.detail(id), { ...ctx.prevDetail, stage });
			}
		},
		projectInLists: {
			queryKey: () => [leadsKeys.lists()],
			project: (cache, { id, stage }) =>
				projectLeadsListCache(cache, (lead) => (lead.id === id ? { ...lead, stage } : lead))
		},
		rollback: ({ id }, ctx) => {
			if (ctx.prevDetail) qc.setQueryData(leadsKeys.detail(id), ctx.prevDetail);
		},
		invalidate: () => [leadsKeys.lists()],
		successToast: (_vars, lead) => `Stage changed · ${lead.stage}`,
		undo: async (vars, lead) => {
			await api.updateLead(lead.id, { stage: vars.previous });
			void qc.invalidateQueries({ queryKey: leadsKeys.all });
		}
	});
}

export function changeTemperatureMutation() {
	const qc = useQueryClient();
	return useOptimisticMutation<
		{ id: string; temperature: LeadTemperature; previous: LeadTemperature },
		CrmLeadDto,
		{ prevDetail?: CrmLeadDto }
	>({
		fn: ({ id, temperature }) => api.updateLead(id, { temperature }),
		// Cancel BOTH the row's detail query AND every list query.
		cancelKeys: () => [[...leadsKeys.all, 'detail'], leadsKeys.lists()],
		onMutate: ({ id }) => ({
			prevDetail: qc.getQueryData<CrmLeadDto>(leadsKeys.detail(id))
		}),
		applyOptimistic: ({ id, temperature }, ctx) => {
			if (ctx.prevDetail) {
				qc.setQueryData<CrmLeadDto>(leadsKeys.detail(id), { ...ctx.prevDetail, temperature });
			}
		},
		projectInLists: {
			queryKey: () => [leadsKeys.lists()],
			project: (cache, { id, temperature }) =>
				projectLeadsListCache(cache, (lead) => (lead.id === id ? { ...lead, temperature } : lead))
		},
		rollback: ({ id }, ctx) => {
			if (ctx.prevDetail) qc.setQueryData(leadsKeys.detail(id), ctx.prevDetail);
		},
		invalidate: () => [leadsKeys.lists()],
		successToast: (_vars, lead) => `Temperature changed · ${lead.temperature}`,
		undo: async (vars, lead) => {
			await api.updateLead(lead.id, { temperature: vars.previous });
			void qc.invalidateQueries({ queryKey: leadsKeys.all });
		}
	});
}

export function reassignLeadMutation() {
	const qc = useQueryClient();
	return createMutation(() => ({
		mutationFn: ({ id, req }: { id: string; req: ReassignLeadRequest }) =>
			api.reassignLead(id, req),
		meta: INLINE_ERRORS_META,
		// Go answers the assignment ({ assignment_id, assignee_membership_id }), not the lead: re-read the lead.
		onSuccess: (_assignment, { id }) => {
			void qc.invalidateQueries({ queryKey: leadsKeys.detail(id) });
			void qc.invalidateQueries({ queryKey: leadsKeys.history(id) });
			// the lead's reminders move with it (ADR 0076 L4): their reads and their trail change too
			void qc.invalidateQueries({ queryKey: leadsKeys.remindersRoot() });
			void qc.invalidateQueries({ queryKey: leadsKeys.reminderHistory(id) });
			void qc.invalidateQueries({ queryKey: leadsKeys.lists() });
			// open tasks follow the lead (Go moves them), so any task read is stale too
			void qc.invalidateQueries({ queryKey: queryRoots.tasks });
			toast.success('Lead reassigned');
		}
	}));
}

export function logCallMutation() {
	const qc = useQueryClient();
	return createMutation(() => ({
		mutationFn: ({ id, req }: { id: string; req: LogCallRequest }) => api.logCall(id, req),
		meta: INLINE_ERRORS_META,
		onSuccess: (_call, vars) => {
			void qc.invalidateQueries({ queryKey: leadsKeys.calls(vars.id) });
			void qc.invalidateQueries({ queryKey: leadsKeys.detail(vars.id) });
			toast.success('Call logged');
		}
	}));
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

export function bulkLeadActionMutation() {
	const qc = useQueryClient();
	return createMutation(() => ({
		mutationFn: (req: BulkLeadActionRequest) => api.bulkLeadAction(req),
		onSuccess: (result, vars) => {
			void qc.invalidateQueries({ queryKey: leadsKeys.all });
			const noun = vars.ids.length === 1 ? 'lead' : 'leads';
			const verb =
				vars.action === 'reassign'
					? 'reassigned'
					: vars.action === 'change_stage'
						? 'updated'
						: vars.action === 'change_temperature'
							? 'updated'
							: 'updated';
			toast.success(`${result.affected} ${noun} ${verb}`);
		}
	}));
}

export function bulkUploadPreviewMutation() {
	return createMutation(() => ({
		mutationFn: (file: File) => api.bulkUploadPreview(file)
	}));
}

export function bulkUploadCommitMutation() {
	const qc = useQueryClient();
	return createMutation(() => ({
		mutationFn: ({ file, upsertBy }: { file: File; upsertBy: 'mobile_number' | 'none' }) =>
			api.bulkUploadCommit(file, upsertBy),
		onSuccess: (result) => {
			void qc.invalidateQueries({ queryKey: leadsKeys.all });
			toast.success(`${result.inserted + result.updated} leads imported`);
		}
	}));
}

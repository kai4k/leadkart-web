/**
 * TanStack Query hooks for the leaver handover. The answer of a bulk assignment is `{ assigned, skipped,
 * remaining }`, not a lead, so every lead read is re-read afterwards (rule 11 has nothing to write into).
 */
import { createQuery } from '@tanstack/svelte-query';
import { describeError } from '#lib/api/api-errors.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { invalidateIfMoved, transferNamed } from '#lib/api/bulk-transfer.ts';
import type { HandoverVars } from '#lib/components/data/handover-config.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import { bulkAssignAll, bulkAssignBook, distribute } from './service';
import type { BulkAssignResult, HandoverLead } from './schemas';

const handoverKeys = {
	all: [...queryRoots.crmLeads, 'handover'] as const,
	leads: (assignee: string) => [...handoverKeys.all, 'leads', assignee] as const,
	summary: (assignee: string) => [...handoverKeys.all, 'summary', assignee] as const
};

/** Every page of the leads assigned to `getAssignee()` (read reactively), loaded as the list scrolls. */
export function handoverLeadsInfiniteQuery(getAssignee: () => string): InfiniteList<HandoverLead> {
	return createInfiniteList<HandoverLead>({
		read: () => ({
			queryKey: handoverKeys.leads(getAssignee()),
			queryFn: ({ cursor, signal }) => api.listLeadsOf(getAssignee(), { cursor }, signal)
		}),
		enabled: () => Boolean(getAssignee())
	});
}

export function handoverSummaryQuery(getAssignee: () => string) {
	return createQuery(() => {
		const id = getAssignee();
		return {
			queryKey: handoverKeys.summary(id),
			queryFn: ({ signal }: { signal: AbortSignal }) => api.handoverSummary(id, signal),
			enabled: Boolean(id)
		};
	});
}

/**
 * Hand a handover's whole book to a new owner (ADR 0077): `vars.from` is the handover id here, not a member. The
 * lists re-read as for any bulk assignment (open tasks follow their lead).
 */
export function bookAssignMutation() {
	return createResourceMutation({
		// the dialog is opened with no ticked ids, so `from` is always the handover id (an empty one is Go's 400)
		fn: (vars: HandoverVars): Promise<BulkAssignResult> =>
			bulkAssignBook({
				from_batch_id: vars.from ?? '',
				to_assignee_membership_id: vars.to,
				reason: vars.reason
			}),
		invalidate: () => [queryRoots.crmLeads, queryRoots.tasks],
		invalidateOnError: invalidateIfMoved([queryRoots.crmLeads, queryRoots.tasks]),
		successToast: '',
		inlineErrors: true
	});
}

/** Reassign a leaver's leads (named, or everything of `from`): `inlineErrors` (the dialog renders a 422 itself). */
export function bulkAssignMutation() {
	return createResourceMutation({
		fn: (vars: HandoverVars): Promise<BulkAssignResult> =>
			vars.ids
				? transferNamed(
						(ids) =>
							api.bulkAssign({
								to_assignee_membership_id: vars.to,
								reason: vars.reason,
								lead_ids: ids
							}),
						vars.ids
					)
				: bulkAssignAll({
						from_assignee_membership_id: vars.from,
						to_assignee_membership_id: vars.to,
						reason: vars.reason
					}),
		// open tasks follow their lead (Go moves them), so the tasks panel on the same page is re-read too
		invalidate: () => [queryRoots.crmLeads, queryRoots.tasks],
		// batches that ran before an error stay moved: re-read what is on screen
		invalidateOnError: invalidateIfMoved([queryRoots.crmLeads, queryRoots.tasks]),
		successToast: '',
		inlineErrors: true
	});
}

/** Hand the selected unassigned leads out over several members (one `bulk-assign` write each): the lists re-read. */
export function distributeMutation() {
	return createResourceMutation({
		fn: (vars: { ids: readonly string[]; members: readonly string[]; reason: string }) =>
			distribute(vars.ids, vars.members, vars.reason, describeError),
		invalidate: () => [queryRoots.crmLeads, queryRoots.tasks],
		successToast: '',
		inlineErrors: true
	});
}

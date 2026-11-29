/**
 * TanStack Query hooks for the leaver handover. The answer of a bulk assignment is `{ assigned, skipped,
 * remaining }`, not a lead, so every lead read is re-read afterwards (rule 11 has nothing to write into).
 */
import { createQuery } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { invalidateIfMoved, transferNamed } from '#lib/api/bulk-transfer.ts';
import type { HandoverVars } from '#lib/components/data/handover-config.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import { bulkAssignAll } from './service';
import type { BulkAssignResult, HandoverLead } from './schemas';

const handoverKeys = {
	all: [...queryRoots.crmLeads, 'handover'] as const,
	leads: (assignee: string) => [...handoverKeys.all, 'leads', assignee] as const,
	summary: (assignee: string) => [...handoverKeys.all, 'summary', assignee] as const
};

/** Every page of the leads assigned to `getAssignee()` (read reactively), loaded as the list scrolls. */
export function handoverLeadsInfiniteQuery(getAssignee: () => string): InfiniteList<HandoverLead> {
	return createInfiniteList<HandoverLead>({
		queryKey: () => handoverKeys.leads(getAssignee()),
		queryFn: ({ cursor, signal }) => api.listLeadsOf(getAssignee(), { cursor }, signal),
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

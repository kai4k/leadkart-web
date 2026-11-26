/**
 * TanStack Query hooks for the leaver handover. The answer of a bulk assignment is `{ assigned, skipped,
 * remaining }`, not a lead, so every lead read is re-read afterwards (rule 11 has nothing to write into).
 */
import { createQuery } from '@tanstack/svelte-query';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import { bulkAssignAll } from './service';
import { leadIdChunks } from './view-models';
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

/** What to move: the named leads, or everything of `from`. */
export type HandoverVars = { to: string; reason: string } & (
	| { leadIds: readonly string[]; from?: undefined }
	| { from: string; leadIds?: undefined }
);

/** Named leads go in batches of 500 (one transaction each); a batch that fails stops the rest and is thrown. */
async function assignNamed(vars: {
	to: string;
	reason: string;
	leadIds: readonly string[];
}): Promise<BulkAssignResult> {
	let total: BulkAssignResult = { batch_id: '', assigned: 0, skipped: [], remaining: 0 };
	for (const chunk of leadIdChunks(vars.leadIds)) {
		const batch = await api.bulkAssign({
			to_assignee_membership_id: vars.to,
			reason: vars.reason,
			lead_ids: chunk
		});
		total = {
			batch_id: batch.batch_id,
			assigned: total.assigned + batch.assigned,
			skipped: [...total.skipped, ...batch.skipped],
			remaining: batch.remaining
		};
	}
	return total;
}

/** Reassign a leaver's leads: `inlineErrors` (the dialog renders a 422 `assignee_not_eligible` itself). */
export function bulkAssignMutation() {
	return createResourceMutation({
		fn: (vars: HandoverVars): Promise<BulkAssignResult> =>
			vars.leadIds
				? assignNamed({ to: vars.to, reason: vars.reason, leadIds: vars.leadIds })
				: bulkAssignAll({
						from_assignee_membership_id: vars.from,
						to_assignee_membership_id: vars.to,
						reason: vars.reason
					}),
		invalidate: () => [queryRoots.crmLeads],
		successToast: '',
		inlineErrors: true
	});
}

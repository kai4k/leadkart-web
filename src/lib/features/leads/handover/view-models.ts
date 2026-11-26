/** Pure display shapes for the leaver handover. No async, no DOM. */
import {
	MAX_BULK_ASSIGN,
	type BulkAssignResult,
	type HandoverLead,
	type HandoverSummary
} from './schemas';

export { MAX_BULK_ASSIGN };

const STAGE_LABEL: Readonly<Record<string, string>> = {
	new: 'New',
	contacted: 'Contacted',
	interested: 'Interested',
	negotiation: 'Negotiation',
	converted: 'Converted',
	lost: 'Lost'
};
const STAGE_ORDER = Object.keys(STAGE_LABEL);

/** The summary as rows: stages in funnel order, empty ones left out, with the total and the reminders waiting. */
export function handoverCounts(summary: HandoverSummary): {
	total: number;
	stages: Array<{ stage: string; label: string; count: number }>;
	pendingReminders: number;
} {
	const stages = Object.entries(summary.leads_by_stage)
		.filter(([, count]) => count > 0)
		.sort(([a], [b]) => stageRank(a) - stageRank(b))
		.map(([stage, count]) => ({ stage, label: STAGE_LABEL[stage] ?? stage, count }));
	return {
		total: stages.reduce((n, s) => n + s.count, 0),
		stages,
		pendingReminders: summary.pending_reminders
	};
}
const stageRank = (stage: string): number => {
	const i = STAGE_ORDER.indexOf(stage);
	return i === -1 ? STAGE_ORDER.length : i;
};

/** Selected lead ids in the batches Go takes in one transaction. */
export function leadIdChunks(ids: readonly string[]): string[][] {
	const chunks: string[][] = [];
	for (let i = 0; i < ids.length; i += MAX_BULK_ASSIGN)
		chunks.push(ids.slice(i, i + MAX_BULK_ASSIGN));
	return chunks;
}

const SKIPPED_WHY: Readonly<Record<string, string>> = {
	lead_not_found: 'No longer in your scope.'
};

export interface BulkAssignSummary {
	message: string;
	variant: 'success' | 'warning';
	skipped: Array<{ name: string; why: string }>;
}

const leads = (n: number) => `${n} ${n === 1 ? 'lead' : 'leads'}`;

/** What a (possibly summed) bulk assignment did: counts, each skipped lead by name with why, and what still waits. */
export function bulkAssignSummary(
	result: BulkAssignResult,
	rows: ReadonlyArray<Pick<HandoverLead, 'id' | 'contact_name'>>
): BulkAssignSummary {
	const skipped = result.skipped.map((s) => ({
		name: rows.find((r) => r.id === s.lead_id)?.contact_name ?? s.lead_id,
		why: SKIPPED_WHY[s.code] ?? 'Could not be reassigned.'
	}));
	const parts = [`${leads(result.assigned)} reassigned`];
	if (skipped.length > 0) parts.push(`${skipped.length} skipped`);
	if (result.remaining > 0) parts.push(`${result.remaining} still waiting`);
	return {
		message: parts.join(', '),
		variant: skipped.length > 0 || result.remaining > 0 ? 'warning' : 'success',
		skipped
	};
}

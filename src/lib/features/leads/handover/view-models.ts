/** Pure display shapes for the leaver handover. No async, no DOM. */
import type { BadgeVariant } from '#lib/components/ui/badge/index.ts';
import { plural } from '#lib/utils/format.ts';
import { transferSummary, type TransferSummary } from '#lib/utils/transfer-summary.ts';
import { locationLabel, STAGE_LABEL, stageLabel, stageVariant } from '../view-models';
import type { BulkAssignResult, HandoverLead, HandoverSummary } from './schemas';

/** The funnel order (the label table's key order). */
const STAGE_ORDER: readonly string[] = Object.keys(STAGE_LABEL);

/** The summary as rows: stages in funnel order, empty ones left out, with the total and the reminders waiting. */
export function handoverCounts(summary: HandoverSummary): {
	total: number;
	stages: Array<{ stage: string; label: string; count: number }>;
	pendingReminders: number;
} {
	const stages = Object.entries(summary.leads_by_stage)
		.filter(([, count]) => count > 0)
		.sort(([a], [b]) => stageRank(a) - stageRank(b))
		.map(([stage, count]) => ({ stage, label: stageLabel(stage), count }));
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

/** The "waiting on a new owner" card: a headline and one badge per stage; null when no lead waits. */
export function handoverWaiting(
	summary: HandoverSummary
): { headline: string; badges: Array<{ key: string; label: string }> } | null {
	const c = handoverCounts(summary);
	if (c.total === 0) return null;
	const reminders =
		c.pendingReminders > 0
			? ` and ${plural(c.pendingReminders, 'pending reminder', 'pending reminders')}`
			: '';
	return {
		headline: `${plural(c.total, 'lead', 'leads')}${reminders}`,
		badges: c.stages.map((s) => ({ key: s.stage, label: `${s.label} ${s.count}` }))
	};
}

/** A leaver's lead in the handover table: the stage in words and colour, and the place, as the lead list shows them. */
export function handoverLeadRow(lead: HandoverLead): {
	stageLabel: string;
	stageVariant: BadgeVariant;
	place: string;
} {
	return {
		stageLabel: STAGE_LABEL[lead.stage],
		stageVariant: stageVariant(lead.stage),
		place: locationLabel(lead)
	};
}

export type BulkAssignSummary = TransferSummary;

/** What a (possibly summed) bulk assignment did, each skipped lead named as the person saw it on screen. */
export function bulkAssignSummary(
	result: BulkAssignResult,
	rows: ReadonlyArray<Pick<HandoverLead, 'id' | 'contact_name'>>
): BulkAssignSummary {
	const names = new Map(rows.map((r) => [r.id, r.contact_name]));
	return transferSummary(
		result,
		{ one: 'lead', other: 'leads' },
		(s) => s.lead_id,
		(id) => names.get(id) ?? id
	);
}

/** "7 leads: 4 to Neha, 3 to Raj" and what was refused, for the distribution's result (the shared `TransferResult`). */
export function distributionSummary(
	shares: ReadonlyArray<{
		memberId: string;
		leadIds: string[];
		result?: BulkAssignResult;
		error?: string;
	}>,
	memberName: (membershipId: string) => string,
	leadName: (leadId: string) => string
): TransferSummary {
	const moved = shares.map((s) => ({ name: memberName(s.memberId), n: s.result?.assigned ?? 0 }));
	const total = moved.reduce((n, m) => n + m.n, 0);
	const given = moved.filter((m) => m.n > 0).map((m) => `${m.n} to ${m.name}`);
	const refused = shares.flatMap((s) =>
		s.error ? [{ name: memberName(s.memberId), why: s.error }] : []
	);
	// a lead Go skipped keeps its own reason (the shared words for a skipped lead)
	const leadSkips = transferSummary(
		{ assigned: 0, skipped: shares.flatMap((s) => s.result?.skipped ?? []), remaining: 0 },
		{ one: 'lead', other: 'leads' },
		(k) => k.lead_id,
		leadName
	).skipped;
	const skipped = [...refused, ...leadSkips];
	return {
		message:
			total === 0
				? 'No lead was handed out'
				: `${plural(total, 'lead', 'leads')} handed out${given.length > 0 ? `: ${given.join(', ')}` : ''}`,
		variant: skipped.length > 0 ? 'warning' : 'success',
		skipped
	};
}

/** Pure view-models of the activity targets: the metrics, the quarter's period and the plans a save sends. */
import { ActivityTargetValues } from '#lib/api/generated/contract/analytics.ts';
import { quarterOf } from '#lib/utils/business-calendar.ts';
import { formatCount, formatMoney } from '#lib/utils/format.ts';
import type { ActivityMember, ActivityPlan } from './schemas.ts';

export type Metric = keyof typeof ActivityTargetValues.shape;
export const METRICS = ActivityTargetValues.keyof().options;

export const TARGET_METRICS: Record<Metric, { label: string; format: (value: number) => string }> =
	{
		calls: { label: 'activityTargets.metric.calls', format: formatCount },
		connected_calls: { label: 'activityTargets.metric.connected_calls', format: formatCount },
		new_customers: { label: 'activityTargets.metric.new_customers', format: formatCount },
		collections_paise: { label: 'activityTargets.metric.collections_paise', format: formatMoney },
		quotations: { label: 'activityTargets.metric.quotations', format: formatCount },
		orders: { label: 'activityTargets.metric.orders', format: formatCount }
	};

/** `YYYY-Qn` of the month's quarter; `YYYY` is the financial year's first year. */
export function quarterPeriod(month: string): string {
	const { fyStart, quarter } = quarterOf(month);
	return `${fyStart}-Q${quarter}`;
}

export const metricValue = (metric: Metric, value: number): string =>
	TARGET_METRICS[metric].format(value);

/** How many of the member's set targets are reached. */
export function targetsMet(member: ActivityMember): { met: number; set: number } {
	const set = METRICS.filter((m) => member.targets[m] !== undefined);
	const met = set.filter((m) => (member.achieved[m] ?? 0) >= (member.targets[m] ?? 0));
	return { met: met.length, set: set.length };
}

/** What was typed, by member then metric (`null` clears a target). */
export type Edits = Record<string, Partial<Record<Metric, number | null>>>;

export function valueOf(member: ActivityMember, metric: Metric, edits: Edits): number | null {
	const typed = edits[member.membership_id]?.[metric];
	return typed !== undefined ? typed : (member.targets[metric] ?? null);
}

/** Only the members and metrics that differ from what is stored, each with the version it was read at. */
export function changedPlans(members: readonly ActivityMember[], edits: Edits): ActivityPlan[] {
	return members.flatMap((member) => {
		const changed = METRICS.filter(
			(m) => valueOf(member, m, edits) !== (member.targets[m] ?? null)
		);
		if (changed.length === 0) return [];
		return {
			membership_id: member.membership_id,
			version: member.version,
			targets: Object.fromEntries(changed.map((m) => [m, valueOf(member, m, edits)]))
		};
	});
}

/** "Copy last month": fills only the cells that are empty now. */
export function copyLastMonth(
	members: readonly ActivityMember[],
	last: readonly ActivityMember[],
	edits: Edits
): Edits {
	const out: Edits = { ...edits };
	const byId = new Map(last.map((m) => [m.membership_id, m.targets]));
	for (const member of members) {
		for (const metric of METRICS) {
			const value = byId.get(member.membership_id)?.[metric];
			if (value === undefined || valueOf(member, metric, edits) !== null) continue;
			out[member.membership_id] = { ...out[member.membership_id], [metric]: value };
		}
	}
	return out;
}

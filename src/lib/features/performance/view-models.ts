/** Pure view-models of the activity targets: the metrics, the quarter's period and the plans a save sends. */
import { quarterOf } from '#lib/utils/business-calendar.ts';
import { formatCount, formatMoney } from '#lib/utils/format.ts';
import type { ActivityMember, ActivityPlan } from './schemas.ts';

export const METRICS = [
	'calls',
	'connected_calls',
	'new_customers',
	'collections_paise',
	'quotations',
	'orders'
] as const;
export type Metric = (typeof METRICS)[number];

/** `YYYY-Qn` of the month's quarter; `YYYY` is the financial year's first year. */
export function quarterPeriod(month: string): string {
	const { fyStart, quarter } = quarterOf(month);
	return `${fyStart}-Q${quarter}`;
}

export const metricValue = (metric: Metric, value: number): string =>
	metric === 'collections_paise' ? formatMoney(value) : formatCount(value);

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

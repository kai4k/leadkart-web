/**
 * Pure transforms for the scope tiers of record visibility (ADR 0076): what a role's read permissions let its
 * holders see of leads, quotations, orders, tasks and people records. `read` is the holder's own records, `read_team` adds
 * everyone under them in the reporting line, `read_all` is the whole company. No async, no DOM.
 */
import { PERMISSION_CATALOGUE } from './permissions-catalogue';

export type ScopeTier = 'own' | 'team' | 'all';
export type ScopeReach = ScopeTier | 'none';

/** The plain words for a reach, as the grid and the summary say it. */
export const SCOPE_TIER_LABEL: Readonly<Record<ScopeReach, string>> = {
	none: 'No access',
	own: 'Own records',
	team: 'Own and team',
	all: 'Whole company'
};

const WIDER = { read_team: 'team', read_all: 'all' } as const;

/** The families the catalogue gives a team or company-wide read (`crm.leads`, `orders.orders`, ...), in catalogue order. */
const SCOPED_FAMILIES: readonly string[] = [
	...new Set(
		PERMISSION_CATALOGUE.flatMap(({ name }) => {
			const cut = name.lastIndexOf('.');
			return name.slice(cut + 1) in WIDER ? [name.slice(0, cut)] : [];
		})
	)
];

/** What the grid calls a family, by the resource it names (the family's last segment); one with no entry is shown by that segment. */
const RESOURCE_LABEL: Readonly<Record<string, string>> = {
	leads: 'Leads',
	quotations: 'Quotations',
	orders: 'Orders',
	work_items: 'Tasks',
	attendance: 'Attendance',
	leave: 'Leave',
	reports: 'Daily reports',
	reviews: 'Monthly reviews'
};

/**
 * The family and tier a permission name stands for, or null when it is not a scoped read. A plain `read` is the own
 * tier only where the family has a wider one (inventory's `read` is not a tier of anything).
 */
export function scopeTierOf(name: string): { family: string; tier: ScopeTier } | null {
	const cut = name.lastIndexOf('.');
	const suffix = name.slice(cut + 1);
	const family = name.slice(0, cut);
	if (!SCOPED_FAMILIES.includes(family)) return null;
	if (suffix === 'read') return { family, tier: 'own' };
	if (suffix in WIDER) return { family, tier: WIDER[suffix as keyof typeof WIDER] };
	return null;
}

/** `tenant.admin` implies every non-reserved name of its company and `*` is the super admin's: both see everything. */
const SEES_EVERYTHING: ReadonlySet<string> = new Set(['tenant.admin', '*']);
/** Go's lead scope also lets a LeadKart platform user holding it see everything (leadscope: all-scope). */
const PLATFORM_SEES_EVERYTHING = 'platform.tenants.view';

/** Whose role is read: LeadKart's own company's (`platformCompany`), where the platform names reach. */
export interface ScopeContext {
	platformCompany?: boolean;
}

function seesEverything(held: readonly string[], ctx: ScopeContext): boolean {
	return held.some(
		(name) =>
			SEES_EVERYTHING.has(name) ||
			(ctx.platformCompany === true && name === PLATFORM_SEES_EVERYTHING)
	);
}

/** How far the held permissions reach in one family: the widest tier held (Go resolves the widest). */
export function scopeReach(
	family: string,
	held: readonly string[],
	ctx: ScopeContext = {}
): ScopeReach {
	if (seesEverything(held, ctx)) return 'all';
	let reach: ScopeReach = 'none';
	for (const name of held) {
		const found = scopeTierOf(name);
		if (found?.family !== family) continue;
		if (found.tier === 'all') return 'all';
		if (found.tier === 'team' || reach === 'none') reach = found.tier;
	}
	return reach;
}

export interface ScopeRow {
	family: string;
	label: string;
	reach: ScopeReach;
}

/** One row per scoped family: what the role's holders see there, for the role's summary. */
export function scopeSummary(held: readonly string[], ctx: ScopeContext = {}): ScopeRow[] {
	return SCOPED_FAMILIES.map((family) => {
		const resource = family.slice(family.lastIndexOf('.') + 1);
		return {
			family,
			label: RESOURCE_LABEL[resource] ?? resource,
			reach: scopeReach(family, held, ctx)
		};
	});
}

/**
 * Whether the holders see the leads nobody holds yet (V5's pool): `crm.leads.read_unassigned`, or a reach of the
 * whole company (Go's `SeesUnassigned`: all-scope or the pool's permission).
 */
export function seesUnassignedLeads(held: readonly string[], ctx: ScopeContext = {}): boolean {
	return held.includes('crm.leads.read_unassigned') || scopeReach('crm.leads', held, ctx) === 'all';
}

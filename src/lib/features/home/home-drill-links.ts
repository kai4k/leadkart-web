/**
 * Where a Home number leads (`drill` of the summary): the app's list with that list's own query parameters. Member ids
 * are never in the address: they travel as page state (`homeMembers`), which the list turns into its member filter.
 * A list the caller may not open, or one the web does not have, gives no link.
 */
import { getContext, setContext } from 'svelte';
import { goto } from '$app/navigation';
import { resolve } from '$app/paths';
import type { ResolvedPathname } from '$app/types';
import { canSee, NAV_ROUTES } from '#lib/config/nav.ts';
import type { Capabilities } from '#lib/features/auth/index.ts';
import type { z } from 'zod';
import type { HomeDrill as GoHomeDrill } from '#lib/api/generated/contract/home.ts';

export type HomeDrill = z.output<typeof GoHomeDrill>;

export interface DrillLink {
	readonly href: string;
	readonly state?: Partial<App.PageState>;
}

/** Go's report names that have a web page. */
const REPORTS = {
	collections: 'reportsCollections',
	'sales-lines': 'reportsSalesLines',
	'sales-registers': 'reportsSalesRegister',
	leaderboard: 'reportsLeaderboard'
} as const;

/** The route each drill app opens (its own rule gates the link), and the path under it. */
function target(app: string, filters: Record<string, string[]>) {
	switch (app) {
		case 'leads': {
			const pool = filters.owner?.includes('none');
			if (pool) delete filters.owner;
			return {
				route: NAV_ROUTES.leads,
				path: pool
					? resolve('/(app)/leads/[view=leadview]/[[id=uuid]]', { view: 'unassigned' })
					: resolve('/(app)/leads')
			};
		}
		case 'follow_ups':
			return {
				route: NAV_ROUTES.leads,
				path: resolve('/(app)/leads/followups/[[id=uuid]]', {})
			};
		case 'calls':
			return { route: NAV_ROUTES.leadsCalls, path: resolve('/(app)/leads/calls') };
		case 'orders':
			return {
				route: NAV_ROUTES.orders,
				path: resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', { kind: 'orders' })
			};
		case 'reports': {
			const key = REPORTS[filters.report?.[0] as keyof typeof REPORTS];
			delete filters.report;
			return key ? { route: NAV_ROUTES[key], path: NAV_ROUTES[key].href } : undefined;
		}
		default:
			return undefined;
	}
}

export function drillLink(
	drill: HomeDrill | undefined,
	caps: Capabilities | null | undefined,
	inTenantContext: boolean
): DrillLink | undefined {
	if (!drill?.app) return undefined;
	const filters = { ...drill.filters };
	const to = target(drill.app, filters);
	if (!to || !canSee(caps, to.route, inTenantContext)) return undefined;
	const query = new URLSearchParams(
		Object.entries(filters).flatMap(([key, values]) => values.map((v) => [key, v]))
	).toString();
	const members = drill.page_state?.members;
	return {
		href: query ? `${to.path}?${query}` : to.path,
		...(members?.length ? { state: { homeMembers: members } } : {})
	};
}

type Resolve = (drill: HomeDrill | undefined) => DrillLink | undefined;
const KEY = Symbol('home-drill');

/** The Home screen provides it once; every card below reads it. */
export function provideDrill(read: Resolve): void {
	setContext(KEY, read);
}

export function useDrill(): Resolve {
	return getContext<Resolve>(KEY) ?? (() => undefined);
}

/**
 * The click of a link that opens its list with page state: a plain click goes with the state; a modified click (a new
 * tab) is the plain link. A link with no state needs no handler.
 */
export function handOver(link: DrillLink): ((e: MouseEvent) => void) | undefined {
	const { href, state } = link;
	if (!state) return undefined;
	return (e) => {
		if (e.defaultPrevented || e.button !== 0) return;
		if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		e.preventDefault();
		void goto(href as ResolvedPathname, { state });
	};
}

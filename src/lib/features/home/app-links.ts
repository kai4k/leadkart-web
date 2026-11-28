/**
 * Where a Home row leads: the app's entry, but only for an app the caller may open. An app they may not open
 * has no link at all (the row is plain), so Home never offers a door that is shut. Pure, so the Home screen reads
 * it once and hands it down through context.
 */
import { getContext, setContext } from 'svelte';
import { resolve } from '$app/paths';
import { appHref, canSee, NAV_ROUTES, visibleApps, type AppKey } from '#lib/config/nav.ts';
import type { Capabilities } from '#lib/features/auth/index.ts';

/** What a Home row or footer can lead to: an app's entry, or the approver's queue (the Team app's "To approve"). */
export type HomeLinkKey = AppKey | 'approvals';
export type AppLinks = Partial<Record<HomeLinkKey, string>>;

export function appLinksOf(
	caps: Capabilities | null | undefined,
	inTenantContext: boolean
): AppLinks {
	const links: AppLinks = {};
	for (const app of visibleApps(caps, inTenantContext)) {
		links[app.key] = appHref(app, caps, inTenantContext);
	}
	// the queue of requests awaiting the caller's decision: the catalogue's own rule for the Permission requests route
	// (its context and access: the page is open to every member of their own company, and Go answers
	// `tenant_scope_not_supported` inside another company's scope), the `queue` box of it
	if (canSee(caps, NAV_ROUTES.permissionRequests, inTenantContext)) {
		links.approvals = resolve('/(app)/permission-requests/[box=requestbox]/[[id=uuid]]', {
			box: 'queue'
		});
	}
	return links;
}

const KEY = Symbol('home-app-links');

/** The Home screen provides the links once; every widget below reads them. */
export function provideAppLinks(read: () => AppLinks): void {
	setContext(KEY, read);
}

export function useAppLinks(): () => AppLinks {
	return getContext<() => AppLinks>(KEY) ?? (() => ({}));
}

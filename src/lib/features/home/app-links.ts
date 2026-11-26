/**
 * Where a Home row leads: the app's entry, but only for an app the caller may open. An app they may not open
 * has no link at all (the row is plain), so Home never offers a door that is shut. Pure, so the Home screen reads
 * it once and hands it down through context.
 */
import { getContext, setContext } from 'svelte';
import { appHref, visibleApps, type AppKey } from '#lib/config/nav.ts';
import type { Capabilities } from '#lib/features/auth/index.ts';

export type AppLinks = Partial<Record<AppKey, string>>;

export function appLinksOf(
	caps: Capabilities | null | undefined,
	inTenantContext: boolean
): AppLinks {
	const links: AppLinks = {};
	for (const app of visibleApps(caps, inTenantContext)) {
		links[app.key] = appHref(app, caps, inTenantContext);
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

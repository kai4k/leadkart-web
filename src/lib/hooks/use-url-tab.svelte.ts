/**
 * `useUrlTab` — URL-synced tab state for detail pages.
 *
 * Linear / Notion canon: the active tab lives in `?tab=` so deep
 * links (`/orders/abc?tab=payments`) and the browser back button
 * restore the correct view. When the active tab equals the
 * default, the param is omitted from the URL to keep clean URLs
 * for shareable links.
 *
 * Usage:
 *
 *   const tab = useUrlTab('items', ['items', 'revisions', 'payments']);
 *   <Tabs.Root value={tab.value} onValueChange={tab.set}> ... </Tabs.Root>
 *
 * Invalid `?tab=` values (unknown / typo) fall back to the
 * default — defensive against stale links when tab IDs change.
 */
import { goto } from '$app/navigation';
import { page } from '$app/state';
import type { ResolvedPathname } from '$app/types';
import { SvelteURL } from 'svelte/reactivity';

/** The search param a detail pane's tab lives in. It is the record's, never the list's (`listQuery`). */
export const URL_TAB_PARAM = 'tab';

export interface UseUrlTab {
	/** Current tab value, projected from `?tab=` (or the default). */
	readonly value: string;
	/** Switch tab. Updates the URL via `replace` (no history pollution). */
	set(next: string): void;
}

/**
 * @param defaultTab — value to use when `?tab=` is absent or invalid
 * @param valid — optional whitelist of accepted tab values
 */
export function useUrlTab(defaultTab: string, valid?: readonly string[]): UseUrlTab {
	function set(next: string): void {
		const url = new SvelteURL(page.url.href);
		if (next === defaultTab) url.searchParams.delete(URL_TAB_PARAM);
		else url.searchParams.set(URL_TAB_PARAM, next);
		// the entry's history state (the record open in the pane) stays with it
		void goto(`${url.pathname}${url.search}` as ResolvedPathname, {
			replace: true,
			reset: false,
			state: page.state
		});
	}

	return {
		get value(): string {
			const raw = page.url.searchParams.get(URL_TAB_PARAM);
			if (!raw) return defaultTab;
			if (valid && !valid.includes(raw)) return defaultTab;
			return raw;
		},
		set
	};
}

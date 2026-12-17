/**
/**
 * `createNewParam`: the New menu's way into an app's create sheet (`nav.ts` `create` entries, and `n`, land on the
 * app's list with `?new=1`, `openCreate`). It follows the URL, not the mount: SvelteKit keeps the page component on a
 * same-route navigation (`n` inside Leads, New lead from Leads), so every time `?new=1` appears the create opens
 * (`open`, when `may` lets this person make it) and the one-shot parameter leaves the address (a shallow
 * `replaceState`: no navigation, so no page load re-runs and no history entry; focus, scroll and page state kept).
 * A reload, Back or Forward never finds it again, and closing the sheet, or a create that opens the new record,
 * never races a navigation of its own.
 */
import { goto, replaceState } from '$app/navigation';
import { page } from '$app/state';
import type { ResolvedPathname } from '$app/types';
import { untrack } from 'svelte';
import { SvelteURL } from 'svelte/reactivity';

const NEW_PARAM = 'new';

/** The address the person sees: a shallow `replaceState` moves it without moving `page.url` (the loaded URL). */
const addressNow = (): Pick<typeof page.url, 'href' | 'pathname' | 'searchParams'> =>
	page.shallow?.url ?? page.url;

/** Moves the address to `path` (a page this route already serves) without a navigation. */
function shallow(path: string): Promise<void> {
	// eslint-disable-next-line svelte/no-navigation-without-resolve -- the page's own path, not a link to another
	return replaceState(path, page.state);
}

/**
 * @param open opens the app's create sheet
 * @param may whether this person may make the record (the app's own create button's rule)
 */
export function createNewParam(open: () => void, may: () => boolean): void {
	$effect(() => {
		if (addressNow().searchParams.get(NEW_PARAM) !== '1') return;
		untrack(() => {
			if (may()) open();
			const url = new SvelteURL(addressNow().href);
			url.searchParams.delete(NEW_PARAM);
			void shallow(`${url.pathname}${url.search}`);
		});
	});
}

/**
 * Goes to a create entry (`nav.ts` `create.href`, `?new=1` on the app's list). On the entry's own page it is a shallow
 * `replaceState` of the current address plus `?new=1` (filters kept): no navigation, so the page's load and its first
 * screen do not run again, and no history entry, so Back once leaves the page. From another page it is a navigation.
 */
export function openCreate(href: string): void {
	const target = new SvelteURL(href, page.url.href);
	if (target.pathname === addressNow().pathname) {
		const here = new SvelteURL(addressNow().href);
		here.searchParams.set(NEW_PARAM, '1');
		void shallow(`${here.pathname}${here.search}`);
		return;
	}
	// not-a-guard: the entry is one visibleCreates offered this viewer
	void goto(href as ResolvedPathname);
}

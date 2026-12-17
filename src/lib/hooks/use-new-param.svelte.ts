/**
 * `createNewParam`: the New menu's way into an app's create sheet (`nav.ts` `create` entries, and `n`, land on the
 * app's list with `?new=1`). It follows the URL, not the mount: SvelteKit keeps the page component on a same-route
 * navigation (`n` inside Leads, New lead from Leads), so every time `?new=1` appears the create opens (`open`, when
 * `may` lets this person make it) and the one-shot parameter leaves the address (a replace navigation, focus, scroll
 * and page state kept). A reload, Back or Forward never finds it again, and closing the sheet, or a create that opens
 * the new record, never races a navigation of its own.
 */
import { goto } from '$app/navigation';
import { page } from '$app/state';
import type { ResolvedPathname } from '$app/types';
import { untrack } from 'svelte';
import { SvelteURL } from 'svelte/reactivity';

const NEW_PARAM = 'new';

/**
 * @param open opens the app's create sheet
 * @param may whether this person may make the record (the app's own create button's rule)
 */
export function createNewParam(open: () => void, may: () => boolean): void {
	$effect(() => {
		if (page.url.searchParams.get(NEW_PARAM) !== '1') return;
		untrack(() => {
			if (may()) open();
			const url = new SvelteURL(page.url.href);
			url.searchParams.delete(NEW_PARAM);
			// not-a-guard: the same page, without the one-shot ?new=1
			void goto(`${url.pathname}${url.search}` as ResolvedPathname, {
				replace: true,
				reset: false,
				state: page.state
			});
		});
	});
}

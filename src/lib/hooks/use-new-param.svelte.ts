/**
 * `createNewParam`: the New menu's way into an app's create sheet (`nav.ts` `create` entries land on the app's list
 * with `?new=1`). Read once, when the page is set up: `asked` opens the sheet. Once the page runs in the browser the
 * one-shot `?new=1` leaves the address (a replace navigation, focus and scroll kept), so a reload or Back does not open
 * the sheet again, and closing it, or a create that opens the new record, never races a navigation of its own.
 */
import { goto } from '$app/navigation';
import { page } from '$app/state';
import type { ResolvedPathname } from '$app/types';
import { untrack } from 'svelte';
import { SvelteURL } from 'svelte/reactivity';

const NEW_PARAM = 'new';

export interface NewParam {
	/** the page was opened from the New menu */
	readonly asked: boolean;
}

export function createNewParam(): NewParam {
	const asked = page.url.searchParams.get(NEW_PARAM) === '1';
	if (asked)
		$effect(() =>
			untrack(() => {
				if (!page.url.searchParams.has(NEW_PARAM)) return;
				const url = new SvelteURL(page.url.href);
				url.searchParams.delete(NEW_PARAM);
				// not-a-guard: the same page, without the one-shot ?new=1
				void goto(`${url.pathname}${url.search}` as ResolvedPathname, {
					replace: true,
					reset: false,
					state: page.state
				});
			})
		);
	return { asked };
}

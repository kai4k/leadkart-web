/**
 * The members a Home figure hands to a lead list (`page.state.homeMembers`, never the URL): put into the list's member
 * filter once, then taken off the history entry, so removing the chip is not undone.
 */
import { untrack } from 'svelte';
import { replaceState } from '$app/navigation';
import { page } from '$app/state';
import type { ResolvedPathname } from '$app/types';

/** `apply` answers false while the list offers this member no member filter. */
export function takeHomeMembers(apply: (ids: string[]) => boolean): void {
	$effect(() => {
		const ids = page.state.homeMembers;
		if (!ids?.length) return;
		untrack(() => {
			if (!apply(ids)) return;
			void replaceState(`${page.url.pathname}${page.url.search}` as ResolvedPathname, {
				...page.state,
				homeMembers: undefined
			});
		});
	});
}

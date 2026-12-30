/**
 * The plain parts of `createInfiniteList` (`use-infinite-list.svelte.ts`): the prefetch margin, the scroll back to the
 * top, and the budget of cursor restarts. No runes and no query client: the list closes over them.
 */
import { ApiError } from '#lib/api/api-errors.ts';

/**
 * The `--infinite-list-prefetch` token (a rem length) in px, from the root font size: an IntersectionObserver reads
 * px or %, never rem. Without the token (no stylesheet) the margin is 0.
 */
export function prefetchMargin(): string {
	const style = getComputedStyle(document.documentElement);
	const rem = parseFloat(style.getPropertyValue('--infinite-list-prefetch'));
	return Number.isFinite(rem) ? `${rem * parseFloat(style.fontSize)}px` : '0%';
}

/** Scrolls the list's scroller (its `root`, else the nearest scrolling ancestor of `from`) back to its top. */
export function scrollToTop(from: HTMLElement | null): void {
	for (let el = from; el; el = el.parentElement) {
		const overflow = getComputedStyle(el).overflowY;
		if ((overflow === 'auto' || overflow === 'scroll') && el.scrollHeight > el.clientHeight) {
			el.scrollTop = 0;
			return;
		}
	}
}

/** Requests in a row a list makes by itself past a short page, before it asks to "Keep searching". */
export const SEARCH_REQUESTS = 5;

const INVALID_CURSOR = 'invalid_cursor';

/**
 * The restart budget of a list whose Go answered `400 invalid_cursor`. One restart per list identity (the query key:
 * filters, sort, search): it comes back only when a page AFTER the first lands (the restarted list reads on) or the
 * identity changes, never on the restarted first page itself, or a Go that refuses a different cursor each time would
 * restart the list at every scroll. A cursor refused once is never restarted for again. Read only inside the read,
 * never rendered, so plain values.
 */
export function createRestartBudget() {
	let identity: string | undefined;
	let restarted: string | undefined;

	const refused = new Set<string>();
	return {
		/** The identity now read: another one has its own budget. */
		read(key: string): void {
			if (key === identity) return;
			identity = key;
			restarted = undefined;
		},
		/** A page landed: after the first, the restart is paid back. */
		landed(key: string, cursor: string | undefined): void {
			if (cursor !== undefined && restarted === key) restarted = undefined;
		},
		/** Whether `err`, on the page at `cursor`, is a refusal this identity may still restart on (and takes the budget). */
		restart(key: string, cursor: string | undefined, err: unknown): boolean {
			const at = `${key} ${cursor}`;
			if (
				cursor === undefined ||
				!(err instanceof ApiError && err.code === INVALID_CURSOR) ||
				restarted === key ||
				refused.has(at)
			)
				return false;
			restarted = key;
			refused.add(at);
			return true;
		}
	};
}

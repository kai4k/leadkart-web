/**
 * createPaneSelection: the record open in an app's detail pane (or, in one pane, its milk sheet) as a history entry,
 * so the system Back closes the sheet and Forward opens it again, the way a phone user expects (SvelteKit shallow
 * routing: `goto(url, { shallow: true, state })` and `page.state`; `pushState` / `replaceState` are deprecated in
 * SvelteKit 3). One mechanism for every list → detail app.
 *
 * Two kinds of app share it:
 *   - **state** (`createPaneSelection(key)`): the open id lives only in `page.state`, never in the URL. People,
 *     members and companies (CLAUDE.md rule 10: their identifiers stay out of the address bar).
 *   - **path** (`createPaneSelection(key, { id, path })`): the open id is the route's own `[[id]]` (leads, orders,
 *     stock, roles, permission requests may be linked); the hook adds only the history bookkeeping.
 *
 * The history model (`page.state.pane = { key, id?, depth, rooted?, list? }`: `depth` = the entries this pane added,
 * `rooted` = the entry under them is the bare list, `list` = that list's query string when the pane opened):
 *   open(id)   from the list: a new entry when nothing is open, the same entry swapped when a record already is
 *              (picking rows in a split view does not pile up entries)
 *   drill(id)  from inside the open record (a direct report): always a new entry, so Back returns to the first
 *   close()    back over every entry the pane added (to the list), while the list's query is still the one it
 *              opened over; after a filter, list tab or page change it is rewritten closed in place instead, so
 *              the choice made meanwhile is kept. An entry the pane did not add (a link, the command palette, a
 *              reload) is rewritten closed in place too, so close never leaves the app
 *
 * The list's query is `listQuery()`: the URL's query without the params the open record owns (the detail tab that
 * `useUrlTab` writes). A tab changed inside the record is therefore no list change, and the hook drops it from
 * every URL it moves to, so a closed list and the next record opened carry none.
 *
 * The URL filters, the URL tab and the list pagination keep `page.state` when they rewrite the URL, so changing a
 * filter does not close the open record.
 *
 * open, drill, close and a row link click ask the active leave guards first (`confirmLeave`): the open record is
 * remounted or dropped by them, and `beforeNavigate` never sees a `goto` or a shallow Back. Declining changes nothing.
 */
import { goto } from '$app/navigation';
import { page } from '$app/state';
import type { ResolvedPathname } from '$app/types';
import { SvelteURLSearchParams } from 'svelte/reactivity';
import { confirmLeave } from './use-leave-guard.svelte';
import { URL_TAB_PARAM } from './use-url-tab.svelte';

/** What `page.state.pane` holds (declared on `App.PageState` in `src/app.d.ts`). */
export interface PaneState {
	/** which app's pane the entry belongs to: a state from another app is not this pane's */
	key: string;
	/** the open record (state apps only; a path app's id is its route param) */
	id?: string;
	/** how many history entries this pane added; 0 when the entry came from elsewhere */
	depth: number;
	/** the entry `depth` steps back is this app's list with nothing open (false under a palette entry) */
	rooted?: boolean;
	/** the list's query (`listQuery()`) when the pane opened over it: close goes back only while it is unchanged */
	list?: string;
}

export interface PaneSelection {
	/** the open record, or `null` when the list stands alone */
	readonly id: string | null;
	/** `AppFrame`'s `bind:detailOpen`: false closes the pane (the sheet's Back control, Escape) */
	detailOpen: boolean;
	/**
	 * open a record picked from the list. `ask: false` only for the app opening what its own save just made (a create
	 * sheet's `onCreated`, while the sheet's form still counts as dirty): nothing is left unsaved to ask about
	 */
	open(id: string, options?: { ask?: boolean }): void;
	/** open a record reached from inside the open one: Back returns to the one before */
	drill(id: string): void;
	/** back to the list */
	close(): void;
	/**
	 * A list row's link click (path apps keep real links: a new tab, a copied link): a plain click opens the record
	 * through `open`, any modified click is left to the browser.
	 */
	linkClick(id: string): (event: MouseEvent) => void;
}

export interface PathPane {
	/** the route's open id (its `[[id]]` param), `undefined` on the list */
	id: () => string | undefined;
	/** the path of the list (`id` undefined) or of one record, with whatever query string travels with it */
	path: (id?: string) => string;
}

/**
 * The `page.state` an entry from elsewhere opens a state app with (the command palette's person hit): the pane did
 * not add the entry, so closing rewrites it rather than going back off the page.
 */
export function paneEntryState(key: string, id: string): App.PageState {
	return { pane: { key, id, depth: 0 } };
}

/**
 * Open a record of a STATE app from elsewhere (the command palette's person hit, an inbox notice about a member): to
 * `path` with the record as `paneEntryState(key, id)`, never its id in the URL. `goto` is invisible to the leave
 * guard, so unsaved input is asked about first (`confirmLeave`); declining stays put and answers false. `onGo` runs
 * once the user has agreed, before the navigation (a palette closes itself).
 */
export async function gotoPaneEntry(
	path: ResolvedPathname,
	key: string,
	id: string,
	onGo?: () => void
): Promise<boolean> {
	if (!confirmLeave()) return false;
	onGo?.();
	// not-a-guard: the record was offered by a read the caller may already make
	await goto(path, { state: paneEntryState(key, id) }); // lint-allow navigation-without-resolve -- paths come from the pane owner, already resolved
	return true;
}

/**
 * The click of a real link to a state app's list (`<a href={path}>`) that opens one record there: a plain click goes
 * through [gotoPaneEntry]; a modified click is the browser's (a new tab opens the list, since the record travels in
 * history state only).
 */
export function paneEntryClick(
	path: ResolvedPathname,
	key: string,
	id: string
): (event: MouseEvent) => void {
	return (event) => {
		if (!plainClick(event)) return;
		event.preventDefault();
		void gotoPaneEntry(path, key, id);
	};
}

/** The params the open record owns, never the list: its tab (`useUrlTab`) and the batch a register row opened. */
const DETAIL_PARAMS: readonly string[] = [URL_TAB_PARAM, 'batch'];

/**
 * The list's own query string (`?a=1`, or `''`): `search` (the current URL's by default) without the params the
 * open record owns. A list → detail app builds its list and record paths from it, so a tab never travels.
 */
export function listQuery(search: string = page.url.search): string {
	const keep = new SvelteURLSearchParams(search);
	for (const param of DETAIL_PARAMS) keep.delete(param);
	const query = keep.toString();
	return query ? `?${query}` : '';
}

/** `to` with the record-owned params dropped from its query */
function withoutDetailParams(to: string): ResolvedPathname {
	const at = to.indexOf('?');
	return (at < 0 ? to : `${to.slice(0, at)}${listQuery(to.slice(at))}`) as ResolvedPathname;
}

const here = () => `${page.url.pathname}${page.url.search}`;

function plainClick(event: MouseEvent): boolean {
	return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

export function createPaneSelection(key: string, pathPane?: PathPane): PaneSelection {
	const mine = $derived(page.state.pane?.key === key ? page.state.pane : undefined);
	const depth = $derived(mine?.depth ?? 0);
	const rooted = $derived(mine?.rooted === true);
	const list = $derived(mine?.list);
	const id = $derived(pathPane ? (pathPane.id() ?? null) : (mine?.id ?? null));

	/** move to `next` open (or closed: `undefined`), as a new entry or in place */
	function show(next: string | undefined, pane: Omit<PaneState, 'key' | 'id'>, replace: boolean) {
		const { pane: _previous, ...rest } = page.state;
		const state: App.PageState =
			next === undefined
				? rest
				: { ...rest, pane: { key, ...(pathPane ? {} : { id: next }), ...pane } };
		// lint-allow navigation-without-resolve -- paths come from the pane owner, already resolved
		void goto(withoutDetailParams(pathPane ? pathPane.path(next) : here()), {
			state,
			replace,
			...(pathPane ? {} : { shallow: true })
		});
	}

	// Every move below is a `goto` or a shallow Back, which the leave guard's `beforeNavigate` never questions: unsaved
	// input in the open record (a form, an activation's temporary passwords) is asked about first (`confirmLeave`), and
	// "stay" leaves everything where it is.

	function open(next: string, { ask = true }: { ask?: boolean } = {}): void {
		if (id === next || (ask && !confirmLeave())) return;
		// from the bare list: one entry over it; a record already open: swapped in place
		if (id === null) show(next, { depth: 1, rooted: true, list: listQuery() }, false);
		else show(next, { depth, rooted, list }, true);
	}

	function drill(next: string): void {
		if (id === next || !confirmLeave()) return;
		if (id === null) show(next, { depth: 1, rooted: true, list: listQuery() }, false);
		else show(next, { depth: depth + 1, rooted, list }, false);
	}

	function close(): void {
		if (id === null) return;
		// back over the entries this pane added, to its list, while the list's query is still the one it opened over
		// (a filter, list tab or page changed meanwhile would come back undone; the record's own tab is no list
		// change); anything else is rewritten closed in place
		const back = depth > 0 && rooted && list === listQuery();
		// a path app's Back is a real navigation (`popstate`): the leave guard asks there itself, so not twice
		if (!(back && pathPane) && !confirmLeave()) return;
		if (back) history.go(-depth);
		else show(undefined, { depth: 0 }, true);
	}

	return {
		get id() {
			return id;
		},
		get detailOpen() {
			return id !== null;
		},
		set detailOpen(next: boolean) {
			if (!next) close();
		},
		open,
		drill,
		close,
		linkClick(next: string) {
			return (event: MouseEvent) => {
				if (!plainClick(event)) return;
				event.preventDefault();
				open(next);
			};
		}
	};
}

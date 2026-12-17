/**
 * `createListSort`: the order of a list, mirrored in the URL's `sort` (the one sort contract, spec §5, pre-flight
 * A X1). Go reads `sort=<key>:<dir>` against the list's closed set of offered sorts (ADR 0038 phase 2: anything else
 * is `400 invalid_sort`), so the web offers exactly that set, as a `ListSortSpec` in the list's config.
 *
 * - The URL is the source: a value the spec does not offer (a hand-edited or stale link) reads as the default, and is
 *   never sent. The default is never written to the URL, so a bare list URL is the default order.
 * - `set` writes the URL in ONE `replace` navigation that keeps focus, scroll and the history state (the record open in
 *   the pane). The list's params carry `sort`, so a new sort is a new query key: the list restarts from its first
 *   page. `filtersScopeKey` leaves `sort` out, so a bulk selection survives it.
 * - `spec` may be a function: a view or a URL filter served by its own statement offers fewer sorts (Go's
 *   `x-view-sorts`), and the menu and the reading narrow with it.
 * - `applied(serverSort)`: a page's echoed `sort` (every list answers the sort it used, spec §4.8). When it is offered
 *   and differs from what the URL reads, the menu shows Go's and the URL drops its own value (one replace), so the
 *   address bar never claims an order the rows are not in.
 *
 * Svelte canon: a factory closing over `$state`; getters over the URL. Call it during component setup.
 */
import { goto } from '$app/navigation';
import { page } from '$app/state';
import type { ResolvedPathname } from '$app/types';
import { SvelteURL } from 'svelte/reactivity';

export type ListSortDir = 'asc' | 'desc';

export interface ListSortOption {
	/** `<key>:<dir>`, exactly as Go offers it */
	value: `${string}:${ListSortDir}`;
	/** what the menu says ("Newest first"), from `en.json` */
	label: string;
}

export interface ListSortSpec {
	options: readonly ListSortOption[];
	/** the first option unless set */
	default?: string;
}

export interface ListSort {
	/** the sort the list reads: the URL's when offered, else the default (or the one Go applied) */
	readonly value: string;
	/** the option's label of `value` */
	readonly label: string;
	/** the options offered now (a view or filter may narrow them) */
	readonly spec: ListSortSpec;
	/** writes `sort` in one replace navigation; the default drops the param; a value not offered is ignored */
	set(value: string): void;
	/** the sort Go answered with: shown when it differs from the URL's, and the URL drops its value */
	applied(serverSort: string | undefined): void;
}

/** The query key of a list's sort. */
const SORT_PARAM = 'sort';

function offers(spec: ListSortSpec, value: string | null | undefined): value is string {
	return typeof value === 'string' && spec.options.some((o) => o.value === value);
}

/** The spec's default: its `default` when it is an option, else the first option. */
function defaultListSort(spec: ListSortSpec): string {
	return offers(spec, spec.default) ? spec.default : (spec.options[0]?.value ?? '');
}

/** The sort a URL holds for `spec`: pure, so a first-screen load reads the same order as the list. */
export function readListSort(spec: ListSortSpec, params: Pick<URLSearchParams, 'get'>): string {
	const raw = params.get(SORT_PARAM);
	return offers(spec, raw) ? raw : defaultListSort(spec);
}

export function createListSort(spec: ListSortSpec | (() => ListSortSpec)): ListSort {
	const specOf = typeof spec === 'function' ? spec : () => spec;
	// the sort Go answered with when it differs from the URL's (cleared by the person's own pick), and the search it
	// holds for: another history entry (Back to one holding its own sort) is read from its URL again
	let served = $state<{ sort: string; at: string } | undefined>(undefined);

	const urlValue = () => readListSort(specOf(), page.url.searchParams);
	const current = () => {
		const s = specOf();
		const kept = served?.at === page.url.search ? served.sort : undefined;
		return offers(s, kept) ? kept : urlValue();
	};

	function write(value: string | undefined): void {
		const url = new SvelteURL(page.url.href);
		if (value === undefined) url.searchParams.delete(SORT_PARAM);
		else url.searchParams.set(SORT_PARAM, value);
		if (url.search === page.url.search) return;
		void goto(`${url.pathname}${url.search}` as ResolvedPathname, {
			reset: false,
			replace: true,
			state: page.state
		});
	}

	return {
		get value() {
			return current();
		},
		get label() {
			const value = current();
			return specOf().options.find((o) => o.value === value)?.label ?? '';
		},
		get spec() {
			return specOf();
		},
		set(value) {
			const s = specOf();
			if (!offers(s, value)) return;
			served = undefined;
			write(value === defaultListSort(s) ? undefined : value);
		},
		applied(serverSort) {
			const s = specOf();
			if (!offers(s, serverSort) || serverSort === urlValue()) {
				served = undefined;
				return;
			}
			const next = new SvelteURL(page.url.href);
			next.searchParams.delete(SORT_PARAM);
			served = { sort: serverSort, at: next.search };
			write(undefined);
		}
	};
}

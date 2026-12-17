/**
 * Saved views over a list's state (`createListState`): what the list holds now, as a view stores it, and a view put
 * back on the list (its URL filters and sort in ONE replace navigation, then its member page filters and layout).
 * The caller's default view fills a bare list URL once per mount, never a URL someone opened with filters or a sort.
 */
import { goto } from '$app/navigation';
import { page } from '$app/state';
import type { ResolvedPathname } from '$app/types';
import type { ListState } from '#lib/hooks/use-list-state.svelte.ts';
import type { PageFiltersBase } from '#lib/hooks/use-page-filters.svelte.ts';
import type { UrlFiltersBase } from '#lib/hooks/use-url-filters.svelte.ts';
import {
	SAVED_PAGE_KEYS,
	type SavedPageKey,
	type SavedViewDto,
	type SavedViewPayload
} from './schemas';
import { defaultView, isBareListUrl, savedViewSearch, type ListSnapshot } from './view-models';

/** A list's layout switch, when it has one (`ListToolbar`'s `layout`), and its register's shown columns. */
export interface SavedViewLayout {
	readonly value: 'list' | 'register';
	set(value: 'list' | 'register'): void;
	/** the register's shown column ids (`ListRegister`'s `visibleColumns`), when the list has a register */
	readonly columns?: { readonly value: string[]; set(ids: string[]): void };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- any list's state: the menu reads only its keys
export type AnyListState = ListState<UrlFiltersBase, any>;

/** The member page keys the list declares (`member: true`): the only page state a view keeps. */
export function savedPageKeys(state: AnyListState): SavedPageKey[] {
	const schema: Record<string, { member?: boolean }> = state.config.page ?? {};
	return SAVED_PAGE_KEYS.filter((key) => schema[key]?.member === true);
}

const sortDefault = (state: AnyListState) =>
	state.sort.spec.default ?? state.sort.spec.options[0]?.value ?? '';

export function listSnapshot(state: AnyListState, layout?: SavedViewLayout): ListSnapshot {
	return {
		url: { ...state.filters.filters },
		page: { ...((state.page?.memberValues ?? {}) as PageFiltersBase) },
		sort: state.sort.value,
		defaultSort: sortDefault(state),
		...(layout ? { layout: layout.value } : {}),
		...(layout?.columns ? { columns: [...layout.columns.value] } : {})
	};
}

export function applySavedView(
	state: AnyListState,
	payload: SavedViewPayload,
	layout?: SavedViewLayout
): void {
	const search = savedViewSearch(page.url.searchParams, Object.keys(state.config.url), payload);
	void goto(`${page.url.pathname}${search}` as ResolvedPathname, {
		reset: false,
		replace: true,
		state: page.state
	});
	if (state.page) {
		state.page.clearAll();
		state.page.setMany(payload.page);
	}
	if (layout && payload.layout) layout.set(payload.layout);
	if (layout?.columns && payload.columns) layout.columns.set(payload.columns);
}

/** Applies the caller's default view once, when the list opened on a bare URL with no page filter set. */
export function useDefaultSavedView(
	list: () => AnyListState,
	views: () => readonly SavedViewDto[] | undefined,
	layout: () => SavedViewLayout | undefined = () => undefined
): void {
	let settled = false;
	$effect(() => {
		const loaded = views();
		if (settled || loaded === undefined) return;
		settled = true;
		const chosen = defaultView(loaded);
		if (!chosen) return;
		const state = list();
		const bare =
			isBareListUrl(page.url.searchParams, Object.keys(state.config.url)) &&
			!(state.page?.hasActive ?? false);
		if (bare) applySavedView(state, chosen.payload, layout());
	});
}

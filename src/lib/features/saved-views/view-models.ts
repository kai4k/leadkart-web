/**
 * Saved views, pure: what a view stores from a list's state, which views the menu shows in which group, and whether a
 * list URL is bare (no filters, no sort: the only URL a default view may fill). No fetch, no state.
 */
import {
	SAVED_PAGE_KEYS,
	type SavedPageKey,
	type SavedViewDto,
	type SavedViewPayload
} from './schemas';

type Value = string | string[] | undefined;

const present = (v: Value): v is string | string[] =>
	v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0);

/** What a list holds now, as the menu hands it over. */
export interface ListSnapshot {
	/** the URL filters (the list's schema keys only) */
	url: Record<string, Value>;
	/** the page filters' member values (`PageFilters.memberValues`) */
	page: Record<string, Value>;
	/** the sort the list reads, and its default (the default is not stored) */
	sort: string;
	defaultSort: string;
	layout?: 'list' | 'register';
	columns?: string[];
}

/**
 * The payload a view stores. `page` keeps only the member keys (`owner`, `team`, `requester`, `assignee`) that the
 * list's Go spec declares (`pageKeys`); a typed name or phone is never saved (rule 10), whatever the list hands in.
 */
export function toSavedPayload(
	list: ListSnapshot,
	pageKeys: readonly SavedPageKey[]
): SavedViewPayload {
	const url: SavedViewPayload['url'] = {};
	for (const [key, v] of Object.entries(list.url)) if (present(v)) url[key] = v;
	const page: SavedViewPayload['page'] = {};
	for (const key of pageKeys) {
		const v = list.page[key];
		if ((SAVED_PAGE_KEYS as readonly string[]).includes(key) && present(v)) page[key] = v;
	}
	return {
		v: 1,
		url,
		page,
		...(list.sort && list.sort !== list.defaultSort ? { sort: list.sort } : {}),
		...(list.layout ? { layout: list.layout } : {}),
		...(list.columns ? { columns: list.columns } : {})
	};
}

export interface SavedViewRow {
	id: string;
	name: string;
	isDefault: boolean;
	visibility: SavedViewDto['visibility'];
	/** the caller made it: they may update, share, make default or archive it; a team view of another is read-only */
	editable: boolean;
	payload: SavedViewPayload;
}

/** The menu's groups: the caller's own views, then the team's (a team view of another is read-only). */
export function savedViewGroups(
	views: readonly SavedViewDto[],
	me: string
): { mine: SavedViewRow[]; team: SavedViewRow[] } {
	const row = (v: SavedViewDto): SavedViewRow => ({
		id: v.id,
		name: v.name,
		isDefault: v.is_default,
		visibility: v.visibility,
		editable: v.membership_id === me,
		payload: v.payload
	});
	return {
		mine: views.filter((v) => v.membership_id === me).map(row),
		team: views.filter((v) => v.membership_id !== me).map(row)
	};
}

/** The caller's default view of the list, if one is chosen. */
export function defaultView(views: readonly SavedViewDto[]): SavedViewDto | undefined {
	return views.find((v) => v.is_default);
}

/** A list URL with none of the list's filter keys and no sort: the only URL a default view applies to. */
export function isBareListUrl(
	params: Pick<URLSearchParams, 'has'>,
	filterKeys: readonly string[]
): boolean {
	return !params.has('sort') && filterKeys.every((k) => !params.has(k));
}

/**
 * The list URL a view opens: the current URL without the list's filter keys and its sort, then the view's URL filters
 * and sort (none: the list's default order). One URL, so applying a view is one replace navigation.
 */
export function savedViewSearch(
	current: Pick<URLSearchParams, 'toString'>,
	filterKeys: readonly string[],
	payload: SavedViewPayload
): string {
	const next = new URLSearchParams(current.toString());
	for (const key of [...filterKeys, 'sort']) next.delete(key);
	for (const [key, v] of Object.entries(payload.url)) {
		if (!filterKeys.includes(key)) continue;
		for (const one of Array.isArray(v) ? v : [v]) next.append(key, one);
	}
	if (payload.sort) next.set('sort', payload.sort);
	const s = next.toString();
	return s ? `?${s}` : '';
}

/** Pure shapes of saved views: what is stored, what applying one writes, and how the menu groups them. */
import type { SavedView, SavedViewPayload, ViewTarget } from './schemas';

const asList = (value: unknown): string[] => {
	const list = Array.isArray(value) ? value : [value];
	return list.filter((v): v is string => typeof v === 'string' && v !== '');
};

function pick(
	keys: readonly string[] | undefined,
	from: Readonly<Record<string, unknown>>,
	as: Readonly<Record<string, string>> = {}
): Record<string, string[]> | undefined {
	const out: Record<string, string[]> = {};
	for (const key of keys ?? []) {
		const list = asList(from[key]);
		if (list.length > 0) out[as[key] ?? key] = list;
	}
	return Object.keys(out).length > 0 ? out : undefined;
}

const storable = (value: string, max: number): boolean =>
	/^(0|[1-9]\d*)$/.test(value) && Number(value) <= max;

/** The keys holding a number Go refuses to store: each would refuse the whole save. */
const unstorable = (
	{ max = {} }: NonNullable<ViewTarget['saved']>,
	url: ViewTarget['url']
): string[] =>
	Object.entries(max)
		.filter(([key, most]) => asList(url[key]).some((value) => !storable(value, most)))
		.map(([key]) => key);

/** Only the keys the list declares are read, so typed text and phone numbers are never stored. */
export function buildPayload(t: ViewTarget): SavedViewPayload {
	const left = unstorable(t.saved, t.url);
	const keys = t.saved.url?.filter((key) => !left.includes(key));
	const url = pick(keys, t.url, t.saved.as);
	const pages = pick(t.saved.page, t.page);
	const sort = t.saved.sort !== false && t.sort !== t.defaultSort ? t.sort : undefined;
	return {
		v: 1,
		layout: t.layout,
		...(sort ? { sort } : {}),
		...(url ? { url } : {}),
		...(pages ? { page: pages } : {}),
		...(t.layout === 'register' && t.columns.length > 0 ? { columns: [...t.columns] } : {})
	};
}

export interface ApplyPlan {
	/** the list's address: the view's filters and sort, anything a view never holds kept */
	search: URLSearchParams;
	page: Record<string, string | string[]>;
	layout: SavedViewPayload['layout'];
	columns: string[] | undefined;
}

/** A view is the whole state: every filter of the list it does not name is cleared, stored by Go or not. */
export function applyPlan(
	payload: SavedViewPayload,
	t: ViewTarget,
	current: Pick<URLSearchParams, 'toString'>
): ApplyPlan {
	const search = new URLSearchParams(current.toString());
	search.delete('sort');
	for (const key of [...Object.keys(t.urlSchema), ...(t.saved.url ?? [])]) search.delete(key);
	for (const key of t.saved.url ?? []) {
		for (const value of payload.url?.[t.saved.as?.[key] ?? key] ?? []) search.append(key, value);
	}
	if (payload.sort) search.set('sort', payload.sort);

	const pages: Record<string, string | string[]> = {};
	for (const [key, list] of Object.entries(payload.page ?? {})) {
		const field = t.pageSchema[key];
		const [first] = list;
		if (!field || !t.saved.page?.includes(key) || first === undefined) continue;
		pages[key] = field.type === 'string[]' ? list : first;
	}
	return { search, page: pages, layout: payload.layout, columns: payload.columns };
}

interface KeptSource {
	fields: readonly { key: string; label: string; urlKeys?: { from: string; to: string } }[];
	/** the member filters' own schema: names one the list adds to its bar itself */
	page?: Readonly<Record<string, { label?: string }>>;
	saved?: ViewTarget['saved'];
	/** the URL filters' own schema: words a filter left out of the save */
	url?: Readonly<Record<string, { label: string }>>;
}

const inWords = (parts: readonly string[]): string =>
	parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;

/** What saving a view of this list keeps, in the words of the save dialog; `values` are the URL filters set now. */
export function keptText(
	source: KeptSource,
	sorts: number,
	hasLayout: boolean,
	values: ViewTarget['url'] = {}
): string {
	const labels = unstorable(source.saved ?? {}, values).map(
		(key) => source.url?.[key]?.label ?? key
	);
	const kept = keptKeys(source, sorts, hasLayout);
	if (labels.length === 0) return kept;
	const [is, it] = labels.length > 1 ? ['are', 'them'] : ['is', 'it'];
	return `${kept} ${inWords(labels)} ${is} too large to save, so applying the view clears ${it}.`;
}

function keptKeys(
	{ fields, page = {}, saved = {} }: KeptSource,
	sorts: number,
	hasLayout: boolean
): string {
	const stored = new Set([...(saved.url ?? []), ...(saved.page ?? [])]);
	const kept = fields.filter((f) =>
		[
			f.key,
			`${f.key}_from`,
			`${f.key}_to`,
			`${f.key}_min`,
			`${f.key}_max`,
			f.urlKeys?.from,
			f.urlKeys?.to
		].some((key) => key !== undefined && stored.has(key))
	);
	const all = kept.length === fields.length;
	const rest = [
		...(saved.sort !== false && sorts > 1 ? ['sort'] : []),
		...(hasLayout ? ['layout'] : [])
	];
	if (all) {
		const words = inWords([...(fields.length > 0 ? ['filters'] : []), ...rest]);
		return words
			? `Keeps the ${words}. Search text is never saved.`
			: 'Keeps only the name. Search text is never saved.';
	}
	const unlisted = (saved.page ?? [])
		.filter((key) => !fields.some((f) => f.key === key))
		.flatMap((key) => page[key]?.label ?? []);
	const labels = [...kept.map((f) => f.label), ...unlisted];
	const named = labels.length > 0 ? [`these filters: ${labels.join(', ')}`] : [];
	const words = inWords(
		[...rest, ...named].map((p, i) => (i === 0 && rest.length > 0 ? `the ${p}` : p))
	);
	return `${words ? `Keeps ${words}` : 'Keeps only the name'}. Other filters and search text are not saved, and applying the view clears them.`;
}

/** A default view applies only to an address that asks for nothing itself. */
export const isBareUrl = (params: Pick<URLSearchParams, 'size'>): boolean => params.size === 0;

export interface ViewGroup {
	label: string;
	views: SavedView[];
}

export function groupViews(views: readonly SavedView[]): ViewGroup[] {
	return [
		{ label: 'My views', views: views.filter((v) => v.mine) },
		{ label: 'Team views', views: views.filter((v) => !v.mine) }
	].filter((group) => group.views.length > 0);
}

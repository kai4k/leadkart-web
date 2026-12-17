/**
 * `createUrlFilters` — factory that mirrors a typed filter set to the
 * page URL's query string. Resource list pages reach for this once
 * and stop hand-rolling `SvelteURLSearchParams` boilerplate.
 *
 * Single source of truth: the URL. The `filters` getter is a reactive
 * projection of `page.url.searchParams`. Mutators update the URL via
 * `goto(..., { replace, reset: false })`; the next read picks up
 * the change automatically.
 *
 * Two filter shapes are supported per-key:
 *   - `type: 'string'` — single scalar param (`?status=active`)
 *   - `type: 'string[]'` — repeated/CSV param (`?tag=a&tag=b`)
 *
 * `accept` (optional, per key) says which values the URL may hold. A value it refuses (a status
 * that is no option, a date that is no date: a hand-edited or stale link) is read as absent, so it
 * is never shown as a chip, never counted as chosen, and never sent to the API.
 *
 * Active-chip projection is exposed for `<FilterChips>` consumption
 * (one chip per active filter; multi-value filters render one chip
 * per value so each can be removed independently).
 *
 * Svelte canon: a factory returning an object with reactive getters
 * and plain action functions. No classes, no `this`.
 *
 * Usage:
 *
 *   const filters = createUrlFilters<MyFilters>({
 *     status:  { type: 'string',   label: 'Status' },
 *     tag:     { type: 'string[]', label: 'Tag' }
 *   });
 *
 *   <FilterBar urlFilters={filters} ... />
 *   <FilterChips urlFilters={filters} />
 */
import { goto } from '$app/navigation';
import { page } from '$app/state';
import type { ResolvedPathname } from '$app/types';
import { SvelteURL, SvelteURLSearchParams } from 'svelte/reactivity';

export type UrlFilterValue = string | string[] | undefined;
export type UrlFiltersBase = Record<string, UrlFilterValue>;

export interface UrlFilterFieldSchema<V extends UrlFilterValue> {
	type: V extends string[] ? 'string[]' : 'string';
	defaultValue?: V;
	label: string;
}

export type UrlFiltersSchema<TFilters extends UrlFiltersBase> = {
	[K in keyof TFilters]: UrlFilterFieldSchema<TFilters[K]>;
};

/** Per key: true for a value the URL may hold. Keys without an entry accept anything. */
export type UrlFilterAccept = Record<string, (value: string) => boolean>;

export interface UrlFiltersOptions {
	accept?: UrlFilterAccept;
}

export interface UrlFilterChip {
	/** Schema key the chip belongs to (e.g. `status`). */
	key: string;
	/** Schema label used in `aria-label` + visible chip text. */
	label: string;
	/** The exact value being represented — for multi-value filters, ONE entry. */
	value: string;
}

export interface UrlFilters<TFilters extends UrlFiltersBase> {
	readonly schema: UrlFiltersSchema<TFilters>;
	readonly filters: TFilters;
	readonly activeChips: UrlFilterChip[];
	readonly hasActive: boolean;
	setFilter<K extends keyof TFilters & string>(key: K, value: TFilters[K]): void;
	clearFilter<K extends keyof TFilters & string>(key: K): void;
	/** Apply several filters in ONE navigation. `clearOthers` first drops every schema key; keys outside the schema are skipped. */
	setMany(patch: Partial<TFilters>, opts?: { clearOthers?: boolean }): void;
	clearAll(): void;
	clearValue<K extends keyof TFilters & string>(key: K, value: string): void;
}

/** Go takes at most 25 distinct values of one repeated filter (BFF 5ag `too_many_values`); the bar offers no 26th. */
export const LIST_FILTER_MAX_VALUES = 25;

function isStringArray(v: UrlFilterValue): v is string[] {
	return Array.isArray(v);
}

/**
 * The filters a URL holds, by `schema`: a value `accept` refuses is absent. Pure, so a page's load reads the same
 * filters as its list (`#lib/api/first-screen.ts`).
 */
export function readUrlFilters<TFilters extends UrlFiltersBase>(
	schema: UrlFiltersSchema<TFilters>,
	params: Pick<URLSearchParams, 'get' | 'getAll'>,
	options: UrlFiltersOptions = {}
): TFilters {
	const accepts = (key: string, value: string): boolean => options.accept?.[key]?.(value) ?? true;
	const out: Record<string, UrlFilterValue> = {};
	for (const key in schema) {
		const field = schema[key];
		if (field.type === 'string[]') {
			// a hand-edited URL with more keeps the first 25 distinct ones, so the list never asks Go for a refusal
			const all = params
				.getAll(key)
				.filter((v, i, values) => accepts(key, v) && values.indexOf(v) === i)
				.slice(0, LIST_FILTER_MAX_VALUES);
			out[key] = all.length > 0 ? all : (field.defaultValue ?? []);
		} else {
			const raw = params.get(key);
			out[key] =
				(raw !== null && accepts(key, raw) ? raw : null) ?? field.defaultValue ?? undefined;
		}
	}
	return out as TFilters;
}

export function createUrlFilters<TFilters extends UrlFiltersBase>(
	schema: UrlFiltersSchema<TFilters>,
	options: UrlFiltersOptions = {}
): UrlFilters<TFilters> {
	function cloneParams(): SvelteURLSearchParams {
		return new SvelteURLSearchParams(page.url.searchParams.toString());
	}

	function commit(next: SvelteURLSearchParams): void {
		const url = new SvelteURL(page.url.href);
		url.search = next.toString();
		// the entry's history state (the record open in the pane) stays with it
		void goto(`${url.pathname}${url.search}` as ResolvedPathname, {
			reset: false,
			replace: true,
			state: page.state
		});
	}

	function applyValue(next: SvelteURLSearchParams, key: string, value: UrlFilterValue): void {
		const field = schema[key as keyof TFilters];
		if (field.type === 'string[]') {
			next.delete(key);
			if (isStringArray(value)) {
				for (const v of value) if (v != null && v !== '') next.append(key, v);
			}
		} else if (value === undefined || value === null || value === '') {
			next.delete(key);
		} else {
			next.set(key, String(value));
		}
	}

	function readFilters(): TFilters {
		return readUrlFilters(schema, page.url.searchParams, options);
	}

	function readChips(): UrlFilterChip[] {
		const f = readFilters();
		const chips: UrlFilterChip[] = [];
		for (const key in schema) {
			const field = schema[key];
			const value = f[key];
			if (field.type === 'string[]' && isStringArray(value)) {
				for (const v of value) {
					if (v != null && v !== '') {
						chips.push({ key, label: field.label, value: v });
					}
				}
			} else if (typeof value === 'string' && value !== '') {
				chips.push({ key, label: field.label, value });
			}
		}
		return chips;
	}

	return {
		schema,
		get filters() {
			return readFilters();
		},
		get activeChips() {
			return readChips();
		},
		get hasActive() {
			return readChips().length > 0;
		},
		setFilter(key, value) {
			const next = cloneParams();
			applyValue(next, key, value);
			commit(next);
		},
		setMany(patch, opts = {}) {
			const next = cloneParams();
			if (opts.clearOthers) for (const key in schema) next.delete(key);
			for (const key in patch) {
				if (!(key in schema)) {
					if (import.meta.env.DEV)
						console.warn(`[url-filters] setMany: "${key}" is not in the schema; skipped`);
					continue;
				}
				applyValue(next, key, patch[key] as UrlFilterValue);
			}
			commit(next);
		},
		clearFilter(key) {
			const next = cloneParams();
			next.delete(key);
			commit(next);
		},
		clearAll() {
			const next = cloneParams();
			for (const key in schema) next.delete(key);
			commit(next);
		},
		clearValue(key, value) {
			const field = schema[key];
			const next = cloneParams();
			if (field.type === 'string[]') {
				const remaining = next.getAll(key).filter((v) => v !== value);
				next.delete(key);
				for (const v of remaining) next.append(key, v);
			} else if (next.get(key) === value) {
				next.delete(key);
			}
			commit(next);
		}
	};
}

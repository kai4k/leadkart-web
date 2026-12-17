/**
 * `createPageFilters`: a list's filters that live in the page, never in the URL (CLAUDE.md rule 10): a member picked
 * as the owner, team or requester (a membership id), a typed phone or name. Back still brings them back: like
 * `createListSearch`, the page owns the instance and exports its `snapshot`, which holds only an opaque key; the ids,
 * the text and the names of the chosen members stay in memory for the person who chose them, on that list
 * (`createPersonMemory`), never in `sessionStorage` or the address bar.
 *
 *   const pageFilters = createPageFilters(LEAD_PAGE_FILTERS, 'crm.leads');
 *   export const snapshot = pageFilters.snapshot;
 *   <LeadsApp {pageFilters} />
 *
 * The chips (`FilterChips`' page-state shape, through `ListToolbar`) read a member's name: the field that picked it
 * (the feature's member field, injected into `FilterBar`) or the app names each id with `name(id, display)`.
 * `member: true` marks the keys a saved view may store (Go's `ListSpec.PageKeys`); a typed name or phone never is.
 *
 * Svelte canon: a factory closing over `$state`; getters and plain actions.
 */
import { SvelteMap } from 'svelte/reactivity';
import { createPersonMemory } from './person-memory.svelte';

/**
 * A chip of a filter the page keeps in its own state, not in the URL (a person picked as the owner: a member's id
 * never goes into the address bar, CLAUDE.md rule 10). `value` is what the chip reads (the name).
 */
export interface PageFilterChip {
	key: string;
	label: string;
	value: string;
	onRemove: () => void;
}

export type PageFilterValue = string | string[] | undefined;
export type PageFiltersBase = Record<string, PageFilterValue>;

export interface PageFilterFieldSchema<V extends PageFilterValue> {
	type: V extends string[] ? 'string[]' : 'string';
	label: string;
	/** a member key (owner, team, requester, assignee): its values are membership ids a saved view may keep */
	member?: boolean;
}

export type PageFiltersSchema<T extends PageFiltersBase> = {
	[K in keyof T]: PageFilterFieldSchema<T[K]>;
};

export interface PageFilters<T extends PageFiltersBase> {
	readonly schema: PageFiltersSchema<T>;
	readonly listKey: string;
	/** every key, unset ones undefined */
	readonly values: T;
	/** the member keys that are set: what a saved view may store */
	readonly memberValues: Partial<T>;
	readonly hasActive: boolean;
	/** one chip per value (a member's name when known), each removable */
	readonly chips: PageFilterChip[];
	set<K extends keyof T & string>(key: K, value: T[K]): void;
	setMany(patch: Partial<T>): void;
	clear<K extends keyof T & string>(key: K): void;
	clearAll(): void;
	/** how a value reads in its chip (a member's display name) */
	name(value: string, display: string): void;
	/** SvelteKit's `snapshot`: an opaque key into history; Back swaps it for the filters, for the same person only */
	readonly snapshot: { capture: () => string; restore: (key: string) => void };
}

type Kept = { values: Record<string, PageFilterValue>; names: [string, string][] };

const isEmpty = (v: PageFilterValue): boolean =>
	v === undefined || v === '' || (Array.isArray(v) && v.length === 0);

export function createPageFilters<T extends PageFiltersBase>(
	schema: PageFiltersSchema<T>,
	listKey: string
): PageFilters<T> {
	let values = $state<Record<string, PageFilterValue>>({});
	const names = new SvelteMap<string, string>();
	const memory = createPersonMemory<Kept>(listKey);

	const read = (): T => {
		const out: Record<string, PageFilterValue> = {};
		for (const key in schema) out[key] = isEmpty(values[key]) ? undefined : values[key];
		return out as T;
	};

	function assign(patch: Record<string, PageFilterValue>) {
		const next = { ...values };
		for (const key in patch) {
			if (!(key in schema)) continue;
			const v = patch[key];
			if (isEmpty(v)) delete next[key];
			else next[key] = Array.isArray(v) ? v.filter((x, i) => v.indexOf(x) === i) : v;
		}
		values = next;
	}

	function removeValue(key: string, value: string) {
		const current = values[key];
		assign({ [key]: Array.isArray(current) ? current.filter((v) => v !== value) : undefined });
	}

	return {
		schema,
		listKey,
		get values() {
			return read();
		},
		get memberValues() {
			const out: Record<string, PageFilterValue> = {};
			for (const key in schema) {
				if (schema[key].member && !isEmpty(values[key])) out[key] = values[key];
			}
			return out as Partial<T>;
		},
		get hasActive() {
			for (const key in schema) if (!isEmpty(values[key])) return true;
			return false;
		},
		get chips() {
			const chips: PageFilterChip[] = [];
			for (const key in schema) {
				const v = values[key];
				for (const value of Array.isArray(v) ? v : v ? [v] : []) {
					chips.push({
						key,
						label: schema[key].label,
						value: names.get(value) ?? (schema[key].member ? '…' : value),
						onRemove: () => removeValue(key, value)
					});
				}
			}
			return chips;
		},
		set(key, value) {
			assign({ [key]: value });
		},
		setMany(patch) {
			assign(patch as Record<string, PageFilterValue>);
		},
		clear(key) {
			assign({ [key]: undefined });
		},
		clearAll() {
			values = {};
		},
		name(value, display) {
			if (names.get(value) !== display) names.set(value, display);
		},
		snapshot: {
			capture: () => {
				const kept = read();
				const active = Object.values(kept).some((v) => !isEmpty(v));
				return memory.capture(active ? { values: kept, names: [...names] } : undefined);
			},
			restore: (key) => {
				const kept = memory.recall(key);
				values = {};
				if (!kept) return;
				for (const [id, display] of kept.names) names.set(id, display);
				assign(kept.values);
			}
		}
	};
}

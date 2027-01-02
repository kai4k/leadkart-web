/**
 * createTypeahead: the state every "type to find a record" Combobox needs: what is typed, the rows the server's
 * search answered, the options they stand for, and what to say while there are none (a hint under the minimum, "no
 * match" over it). One factory for the member, directory, lead and product pickers; each is a thin caller that says
 * which search to run and how a row reads as an option. Call it while a component initialises (the search is a query).
 */
import { get } from 'svelte/store';
import { _ } from 'svelte-i18n';
import { searchReady } from '#lib/utils/search-text.ts';

/** The part of a query result the typeahead reads (a TanStack query satisfies it). */
interface TypeaheadSearch<Data> {
	readonly data: Data | undefined;
	readonly isFetching: boolean;
	readonly isError: boolean;
}

export interface TypeaheadOptions<Data, Row, Option> {
	/** Starts the search for what is typed (a query keyed on `typed()`). */
	search: (typed: () => string) => TypeaheadSearch<Data>;
	/** The rows an answer holds. */
	rows: (data: NonNullable<Data>) => Row[];
	/** Narrows the rows to the ones the form may offer. */
	keep?: (row: Row) => boolean;
	/** How the offered rows read as options; `data` is the whole answer, absent before one. */
	toOptions: (rows: Row[], data: Data | undefined) => Option[];
	/** What to say when a search of enough characters finds nothing ("No lead matches"). */
	noMatch: string;
}

export function createTypeahead<Data, Row, Option>(
	opts: () => TypeaheadOptions<Data, Row, Option>
) {
	let typed = $state('');
	const search = opts().search(() => typed);
	const hits = $derived.by(() => {
		const { rows, keep } = opts();
		const found = search.data == null ? [] : rows(search.data as NonNullable<Data>);
		return keep ? found.filter(keep) : found;
	});
	const options = $derived(opts().toOptions(hits, search.data));
	return {
		setQuery(q: string): void {
			typed = q;
		},
		/** The rows the options stand for (a form that needs more than the value reads them here). */
		get hits() {
			return hits;
		},
		get options() {
			return options;
		},
		get loading() {
			return search.isFetching;
		},
		get failed() {
			return search.isError;
		},
		get emptyState() {
			return searchReady(typed) ? opts().noMatch : get(_)('common.typeAtLeastTwo');
		}
	};
}

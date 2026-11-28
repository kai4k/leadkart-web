/**
 * createTypeahead: the one typeahead state behind the member, directory and lead pickers: the hint under the minimum,
 * the "no match" over it, the rows kept, the options they read as.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { flushSync } from 'svelte';
import { createTypeahead } from '#lib/hooks/use-typeahead.svelte.ts';
import { inRoot } from './root.svelte.ts';

let dispose = () => {};
afterEach(() => dispose());

function make(data: string[] | undefined, keep?: (row: string) => boolean) {
	const seen: string[] = [];
	const root = inRoot(() =>
		createTypeahead(() => ({
			search: (typed: () => string) => ({
				get data() {
					seen.push(typed());
					return data;
				},
				isFetching: false,
				isError: false
			}),
			rows: (d: string[]) => d,
			keep,
			toOptions: (rows: string[]) => rows.map((r) => ({ value: r, label: r.toUpperCase() })),
			noMatch: 'No thing matches'
		}))
	);
	dispose = root.dispose;
	return { picker: root.value, seen };
}

describe('createTypeahead', () => {
	it('asks for two characters under the minimum and says "no match" from it', () => {
		const { picker } = make([]);
		expect(picker.emptyState).toBe('Type at least two characters');
		picker.setQuery('a');
		flushSync();
		expect(picker.emptyState).toBe('Type at least two characters');
		picker.setQuery('ab');
		flushSync();
		expect(picker.emptyState).toBe('No thing matches');
	});

	it('reads the typed text into the search and the rows as options', () => {
		const { picker, seen } = make(['ab', 'cd']);
		picker.setQuery('xy');
		flushSync();
		expect(picker.options).toEqual([
			{ value: 'ab', label: 'AB' },
			{ value: 'cd', label: 'CD' }
		]);
		expect(seen).toContain('xy');
	});

	it('offers only the rows `keep` allows, and `hits` are those rows', () => {
		const { picker } = make(['ab', 'cd'], (r) => r !== 'ab');
		expect(picker.hits).toEqual(['cd']);
		expect(picker.options).toEqual([{ value: 'cd', label: 'CD' }]);
	});

	it('no answer yet is no options', () => {
		const { picker } = make(undefined);
		expect(picker.options).toEqual([]);
	});
});

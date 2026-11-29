/** createDraft: edits stay apart from the server value; a refetch shows through only while nothing is edited. */
import { describe, expect, it } from 'vitest';
import { flushSync } from 'svelte';
import { createDraft } from '#lib/hooks/use-draft.svelte.ts';
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';
import { inRoot } from './root.svelte.ts';

function setup(initial: string[]) {
	const server = reactiveProps({ value: initial });
	const sameSet = (a: string[], b: string[]) =>
		a.length === b.length && a.every((p) => b.includes(p));
	const { value: draft, dispose } = inRoot(() => createDraft(() => server.value, sameSet));
	return { server, draft, dispose };
}

describe('createDraft', () => {
	it('untouched, it is the server value, and a refetch shows straight through', () => {
		const { server, draft, dispose } = setup(['a']);
		server.value = ['a', 'b'];
		flushSync();
		expect(draft.value).toEqual(['a', 'b']);
		expect(draft.dirty).toBe(false);
		dispose();
	});

	it('a refetch with the same value (a new object) keeps the edits and says nothing moved', () => {
		const { server, draft, dispose } = setup(['a']);
		draft.value = ['a', 'b'];
		server.value = ['a'];
		flushSync();
		expect(draft.value).toEqual(['a', 'b']);
		expect(draft.dirty).toBe(true);
		expect(draft.changedElsewhere).toBe(false);
		dispose();
	});

	it('the server moving under the edits keeps them and says so; reset takes the server version', () => {
		const { server, draft, dispose } = setup(['a']);
		draft.value = ['a', 'b'];
		server.value = ['c'];
		flushSync();
		expect(draft.value).toEqual(['a', 'b']);
		expect(draft.changedElsewhere).toBe(true);
		draft.reset();
		expect(draft.value).toEqual(['c']);
		expect(draft.dirty).toBe(false);
		dispose();
	});

	it('editing back to the server value is clean again (by the equality given: order does not matter)', () => {
		const { draft, dispose } = setup(['a', 'b']);
		draft.value = ['a'];
		draft.value = ['b', 'a'];
		expect(draft.dirty).toBe(false);
		dispose();
	});
});

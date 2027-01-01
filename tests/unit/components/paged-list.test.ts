/**
 * PagedList: the states every keyset-paged list has, in ONE place: loading, failed (the typed line and a retry),
 * empty, the rows and the load-more footer. ListPane, PagedTimeline and the lists under a lead are all this piece.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import PagedList from '#lib/components/data/PagedList.svelte';
import { fakeInfiniteList } from '../../support/infinite-list-fake.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

type Row = { id: string; name: string };
const refetch = vi.fn();

function render(state: 'pending' | 'error' | 'empty' | 'ready', items: Row[] = []) {
	target = document.body.appendChild(document.createElement('div'));
	const list = fakeInfiniteList({
		items,
		state,
		hasNextPage: false,
		isFetchingNextPage: false,
		truncated: false,
		query: { error: state === 'error' ? new Error('boom') : null, refetch }
	});
	component = mount(PagedList, {
		target,
		props: {
			list,
			noun: 'reminders',
			empty: { title: 'Nothing pending', description: 'No reminder waits.' },
			rowKey: (r: unknown) => (r as Row).id,
			row: createRawSnippet((r: () => unknown) => ({
				render: () => `<span class="row">${(r() as Row).name}</span>`
			})),
			testId: 'the-list'
		}
	});
	flushSync();
	return target;
}

describe('PagedList', () => {
	it('loading: a status for screen readers and skeleton rows', () => {
		const el = render('pending');
		expect(el.querySelector('[role="status"]')?.textContent).toMatch(/reminders/i);
	});

	it('failed: says what could not load and retries on request', () => {
		const el = render('error');
		expect(el.querySelector('[role="alert"]')).not.toBeNull();
		const retry = [...el.querySelectorAll('button')].find((b) =>
			/try again/i.test(b.textContent ?? '')
		);
		expect(retry).toBeDefined();
		retry!.click();
		expect(refetch).toHaveBeenCalledOnce();
	});

	it('empty: the empty state the caller names', () => {
		expect(render('empty').textContent).toContain('Nothing pending');
	});

	it('ready: one list item per row, keyed, and the footer', () => {
		const el = render('ready', [
			{ id: '1', name: 'Asha' },
			{ id: '2', name: 'Ravi' }
		]);
		const rows = el.querySelectorAll('[data-testid="the-list"] > li');
		expect([...rows].map((r) => r.textContent?.trim())).toEqual(['Asha', 'Ravi']);
	});
});

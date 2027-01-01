/**
 * HandoverPanel: a leaver's leads and tasks are two panels on one tab, each with "reassign the ticked rows" and
 * "reassign everything". Their names say which work they move, so the two panels' buttons are never the same
 * name for a screen reader (HP-6: `Reassign all` matched two buttons).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import HandoverPanel from '#lib/components/data/HandoverPanel.svelte';
import { fakeInfiniteList } from '../../support/infinite-list-fake.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});

const list = fakeInfiniteList<{ id: string; title: string }>({
	query: { error: null, refetch: vi.fn(), fetchNextPage: vi.fn() },
	meta: undefined,
	items: [{ id: 't1', title: 'Call back clinic 1' }],
	state: 'ready',
	error: null,
	isFetching: false,
	isFetchingNextPage: false,
	hasNextPage: false,
	truncated: false
});

function render(noun: string) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(HandoverPanel<{ id: string; title: string }>, {
		target,
		props: {
			list,
			columns: [
				{ id: 'title', header: 'Task', accessor: (r: { id: string; title: string }) => r.title }
			],
			resetKey: 'm1',
			noun,
			name: 'Ravi Kumar',
			rowLabel: (r: { id: string; title: string }) => r.title,
			waiting: null,
			mayAssign: true,
			dialog: createRawSnippet(() => ({ render: () => '<span></span>' }))
		}
	});
	flushSync();
}
const names = () => [...target.querySelectorAll('button')].map((b) => b.textContent?.trim());

describe('HandoverPanel', () => {
	it('names its two ways out by the work they move', () => {
		render('tasks');
		expect(names()).toContain('Reassign all tasks');
		expect(names()).toContain('Reassign selected tasks (0)');
		expect(names()).not.toContain('Reassign all');
	});
});

/**
 * HandoverPanel: a leaver's leads and tasks are two panels on one tab, each with "reassign the ticked rows" and
 * "reassign everything". Their names say which work they move, so the two panels' buttons are never the same
 * name for a screen reader (HP-6: `Reassign all` matched two buttons).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import HandoverPanel from '#lib/components/data/HandoverPanel.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});

const list = {
	query: { error: null, refetch: vi.fn(), fetchNextPage: vi.fn() },
	meta: undefined,
	sentinelRef: null,
	rootRef: null,
	items: [{ id: 't1', title: 'Call back clinic 1' }],
	state: 'ready',
	error: null,
	isFetching: false,
	isFetchingNextPage: false,
	hasNextPage: false,
	truncated: false
};

function render(noun: string) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(HandoverPanel, {
		target,
		props: {
			list: list as never,
			columns: [
				{ id: 'title', header: 'Task', accessor: (r: { title: string }) => r.title }
			] as never,
			resetKey: 'm1',
			noun,
			name: 'Ravi Kumar',
			rowLabel: ((r: { title: string }) => r.title) as never,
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

/**
 * HandoverPanel: the waiting card only while something waits, the two ways out only for a caller who may assign,
 * the dialog told which rows to move (none ticked = everything of the leaver), and an honest empty state.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount, type ComponentProps } from 'svelte';
import Host from '../stubs/HandoverPanelHost.svelte';
import { fakeInfiniteList } from '../../support/infinite-list-fake.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});

type Row = { id: string; title: string };
const rows: Row[] = [
	{ id: 't1', title: 'Call back clinic 1' },
	{ id: 't2', title: 'Send samples' }
];
const list = (items: Row[]) =>
	fakeInfiniteList({
		query: { error: null, refetch: vi.fn(), fetchNextPage: vi.fn() },
		meta: undefined,
		items,
		state: items.length ? 'ready' : 'empty',
		error: null,
		isFetching: false,
		isFetchingNextPage: false,
		hasNextPage: false,
		truncated: false,
		keepSearching: vi.fn()
	});

function render(over: Partial<ComponentProps<typeof Host>> = {}) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(Host, {
		target,
		props: {
			list: list(rows),
			columns: [{ id: 'title', header: 'Task', accessor: (r: Row) => r.title, primary: true }],
			resetKey: 'm1',
			noun: 'tasks',
			name: 'Ravi Kumar',
			rowLabel: (r: Row) => r.title,
			waiting: null,
			mayAssign: true,
			...over
		}
	});
	flushSync();
}
const button = (text: string) =>
	[...target.querySelectorAll('button')].find((b) => b.textContent?.includes(text))!;
const dialog = () => {
	const [open, ids] = target.querySelector('[data-testid="dialog"]')!.textContent!.split('|');
	return { open, ids };
};

describe('HandoverPanel states', () => {
	it('says what waits for a new owner, only when something does', () => {
		render({
			waiting: { headline: '3 leads are waiting', badges: [{ key: 'new', label: 'New: 3' }] }
		});
		expect(target.textContent).toContain('3 leads are waiting');
		expect(target.textContent).toContain('New: 3');
		unmount(component!);
		target.remove();
		render();
		expect(target.textContent).not.toContain('waiting');
	});

	it('offers no way to reassign, and no row ticks, to a caller who may not assign', () => {
		render({ mayAssign: false });
		expect(button('Reassign all')).toBeUndefined();
		expect(target.querySelector('input[type="checkbox"], [role="checkbox"]')).toBeNull();
	});

	it('Reassign all opens the dialog with no ids: everything of the leaver', () => {
		render();
		expect(dialog().open).toBe('false');
		button('Reassign all tasks').click();
		flushSync();
		expect(dialog()).toEqual({ open: 'true', ids: '' });
	});

	it('the ticked rows are the only ones handed to the dialog, and the button counts them', () => {
		render();
		const boxes = [...target.querySelectorAll<HTMLElement>('tbody [role="checkbox"]')];
		expect(boxes).toHaveLength(2);
		boxes[1]!.click();
		flushSync();
		expect(button('Reassign selected tasks (1)').disabled).toBe(false);
		button('Reassign selected tasks (1)').click();
		flushSync();
		expect(dialog()).toEqual({ open: 'true', ids: 't2' });
	});

	// Go §5bu: a task page can be empty with has_more true
	it('an empty first page with more to come is not the empty list: it can be loaded on', () => {
		const more = {
			...list([]),
			state: 'ready' as const,
			hasNextPage: true,
			searching: false,
			paused: true
		};
		render({ list: more });
		expect(target.textContent).not.toContain('No tasks to hand over');
		button('Keep searching').click();
		expect(more.keepSearching).toHaveBeenCalled();
	});

	it('an empty list says who holds nothing, in their scope', () => {
		render({ list: list([]) });
		expect(target.textContent).toContain('No tasks to hand over');
		expect(target.textContent).toContain('Ravi Kumar holds no tasks in your scope.');
	});
});

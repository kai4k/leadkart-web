/**
 * PickTable: a DataTable with ticks and two ways to act, on the ticked rows or on all of them. One piece for every
 * "act on selected / act on all" list (the hand-over panel, the activation list).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import PickTableHost from '../stubs/PickTableHost.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});

type Row = { id: string; name: string };
const list = {
	query: { error: null, refetch: vi.fn(), fetchNextPage: vi.fn() },
	meta: undefined,
	sentinelRef: null,
	rootRef: null,
	items: [
		{ id: 'a', name: 'Asha' },
		{ id: 'b', name: 'Ravi' }
	] as Row[],
	state: 'ready',
	error: null,
	isFetching: false,
	isFetchingNextPage: false,
	hasNextPage: false,
	truncated: false
};

function render(
	over: {
		resetKey?: string;
		mayAct?: boolean;
		busy?: boolean;
		onPick?: (ids: string[]) => void;
	} = {}
) {
	const props = {
		list: list as never,
		columns: [{ id: 'name', header: 'Name', accessor: (r: Row) => r.name }] as never,
		getRowId: ((r: Row) => r.id) as never,
		resetKey: 'k1',
		noun: 'people',
		caption: 'People',
		rowLabel: ((r: Row) => r.name) as never,
		empty: createRawSnippet(() => ({ render: () => '<p>none</p>' })),
		mayAct: true,
		selectedLabel: (count: number) => `Activate selected (${count})`,
		allLabel: 'Activate all',
		onPick: () => {},
		...over
	};
	target = document.body.appendChild(document.createElement('div'));
	const host = mount(PickTableHost as never, { target, props }) as unknown as {
		setKey: (k: string) => void;
	};
	component = host as never;
	flushSync();
	return host;
}
const button = (name: string) =>
	[...target.querySelectorAll<HTMLButtonElement>('button')].find(
		(b) => b.textContent?.trim() === name
	);
const ticks = () =>
	target.querySelectorAll<HTMLElement>('[role="checkbox"], input[type="checkbox"]');
const tickRow = (label: string) =>
	target.querySelector<HTMLElement>(`[aria-label="Select ${label}"]`)!.click();

describe('PickTable', () => {
	it('Activate selected is disabled until a row is ticked', () => {
		render();
		expect(button('Activate selected (0)')?.disabled).toBe(true);
		tickRow('Asha');
		flushSync();
		expect(button('Activate selected (1)')?.disabled).toBe(false);
	});

	it('picking selected passes the ticked ids', () => {
		const onPick = vi.fn();
		render({ onPick });
		tickRow('Ravi');
		flushSync();
		button('Activate selected (1)')!.click();
		expect(onPick).toHaveBeenCalledWith(['b']);
	});

	it('picking all passes []', () => {
		const onPick = vi.fn();
		render({ onPick });
		button('Activate all')!.click();
		expect(onPick).toHaveBeenCalledWith([]);
	});

	it('a new resetKey clears the ticks', () => {
		const host = render();
		tickRow('Asha');
		flushSync();
		expect(button('Activate selected (1)')).toBeDefined();
		host.setKey('k2');
		flushSync();
		expect(button('Activate selected (0)')?.disabled).toBe(true);
	});

	it('busy disables both buttons, even with a row ticked, and picks nothing', () => {
		const onPick = vi.fn();
		render({ busy: true, onPick });
		tickRow('Asha');
		flushSync();
		expect(button('Activate selected (1)')?.disabled).toBe(true);
		expect(button('Activate all')?.disabled).toBe(true);
		button('Activate all')!.click();
		expect(onPick).not.toHaveBeenCalled();
	});

	it('mayAct false shows no buttons and no checkboxes', () => {
		render({ mayAct: false });
		expect(button('Activate all')).toBeUndefined();
		expect(ticks().length).toBe(0);
	});
});

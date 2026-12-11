/**
 * ActiveListSection: a settings list of records that are switched off, never deleted (bank accounts, GST rates). One
 * heading with the add action, one intro line, a row per record with its Active / Inactive pill, and for a manager a
 * Deactivate / Reactivate per row beside the section's own row actions; an empty list is an EmptyState.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import {
	ACTIVE_STATE_OPTIONS,
	activeState,
	activeToggle,
	type ActiveListRow
} from '#lib/components/data/active-state.ts';
import Host from './active-list-section-host.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

const ROWS: ActiveListRow[] = [
	{ id: 'a', title: 'Main account', sub: 'HDFC · 1234', active: true },
	{ id: 'b', title: 'Old account', sub: 'SBI · 9876', active: false, name: 'the old account' }
];

function render(props: { items?: ActiveListRow[]; manage?: boolean; addDisabled?: boolean } = {}) {
	const spies = { onAdd: vi.fn(), onToggle: vi.fn(), onChange: vi.fn() };
	target = document.body.appendChild(document.createElement('div'));
	component = mount(Host, {
		target,
		props: {
			query: { isPending: false, isError: false, error: null, data: props.items ?? ROWS },
			manage: props.manage ?? true,
			addDisabled: props.addDisabled,
			...spies
		}
	});
	flushSync();
	return spies;
}
const section = () => target.querySelector<HTMLElement>('[data-testid="host"]')!;
const buttons = () => [...target.querySelectorAll('button')].map((b) => b.textContent?.trim());
const button = (name: string) =>
	[...target.querySelectorAll<HTMLButtonElement>('button')].find(
		(b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === name
	)!;

describe('active-state', () => {
	it('one pill map: active is success, inactive is neutral', () => {
		expect(ACTIVE_STATE_OPTIONS).toEqual([
			{ value: 'active', label: 'Active', variant: 'success' },
			{ value: 'inactive', label: 'Inactive', variant: 'neutral' }
		]);
		expect([activeState(true), activeState(false)]).toEqual(['active', 'inactive']);
		expect([activeToggle(true), activeToggle(false)]).toEqual(['Deactivate', 'Reactivate']);
	});
});

describe('ActiveListSection', () => {
	it('a named section: its heading, its intro and a row per record with its state', () => {
		render();
		expect(section().getAttribute('aria-label')).toBe('Bank accounts');
		expect(section().querySelector('h2')?.textContent).toBe('Bank accounts');
		expect(section().textContent).toContain('Cheques are deposited into one of these.');
		const rows = [...section().querySelectorAll('[data-part="title"]')].map((t) =>
			t.textContent?.trim()
		);
		expect(rows).toEqual(['Main account', 'Old account']);
		expect(section().textContent).toContain('HDFC · 1234');
		const pills = [...section().querySelectorAll('[data-slot="status-glyph"]')].map((g) =>
			g.getAttribute('data-glyph')
		);
		expect(pills).toEqual(['success', 'dot']);
		expect(section().textContent).toContain('Inactive');
	});

	it('a manager adds, and switches each record after its own actions; never deletes', () => {
		const spies = render();
		expect(buttons()).toEqual(['Add account', 'Change', 'Deactivate', 'Change', 'Reactivate']);
		button('Add account').click();
		button('Deactivate Main account').click();
		button('Reactivate the old account').click();
		expect(spies.onAdd).toHaveBeenCalledOnce();
		expect(spies.onToggle.mock.calls.map(([r]) => r.id)).toEqual(['a', 'b']);
	});

	it('a reader is offered nothing to press', () => {
		render({ manage: false });
		expect(buttons()).toEqual([]);
	});

	it('the add action can be held', () => {
		render({ addDisabled: true });
		expect(button('Add account').disabled).toBe(true);
	});

	it('nothing listed: the empty state the section names', () => {
		render({ items: [] });
		expect(section().textContent).toContain('No bank account yet');
		expect(section().textContent).toContain('Add the account you deposit cheques into.');
	});
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import BulkActionBar, { type BulkAction } from '#lib/components/data/BulkActionBar.svelte';
import { createBulkSelection } from '#lib/hooks/use-bulk-selection.svelte.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});

const button = (name: string) =>
	[...document.body.querySelectorAll<HTMLButtonElement>('button')].find(
		(b) => b.textContent?.trim() === name
	);
const dialog = () => document.body.querySelector('[role="alertdialog"], [role="dialog"]');

function render(onClick = vi.fn()) {
	const selection = createBulkSelection<{ id: string }>();
	selection.toggle('ravi');
	const actions: BulkAction[] = [
		{
			id: 'deactivate',
			label: 'Deactivate',
			variant: 'danger',
			confirm: { title: 'Deactivate selected members?', confirmLabel: 'Deactivate' },
			onClick
		}
	];
	target = document.body.appendChild(document.createElement('div'));
	component = mount(BulkActionBar as never, { target, props: { selection, actions } });
	flushSync();
	return { selection, onClick };
}

describe('BulkActionBar: material', () => {
	it('is a solid clay capsule on desktop, never glass (glass is the bar, the dock and overlays)', () => {
		render();
		const bar = document.querySelector<HTMLElement>('[data-slot="bulk-bar"]');
		expect(bar).not.toBeNull();
		expect(bar?.classList.contains('material-clay')).toBe(true);
		expect(bar?.className).not.toMatch(/material-(bar|glass)/);
	});
});

describe('BulkActionBar: the confirm dialog belongs to the selection', () => {
	it('closes when the selection is emptied under it, so Confirm cannot send nothing', async () => {
		const { selection, onClick } = render();
		button('Deactivate')!.click();
		flushSync();
		await vi.waitFor(() => expect(dialog()).not.toBeNull());
		expect(document.body.textContent).toContain('Deactivate selected members?');
		// the debounced search applied, or the page changed: the scope key cleared the selection
		selection.clear();
		flushSync();
		await vi.waitFor(() => expect(dialog()).toBeNull());
		expect(onClick).not.toHaveBeenCalled();
	});

	it('when it closes itself, focus goes to the table region, never the page body', async () => {
		const region = document.body.appendChild(document.createElement('div'));
		region.setAttribute('data-slot', 'data-table-scroll');
		region.tabIndex = 0;
		const { selection } = render();
		const trigger = button('Deactivate')!;
		trigger.focus();
		trigger.click();
		flushSync();
		await vi.waitFor(() => expect(dialog()).not.toBeNull());
		selection.clear();
		flushSync();
		await vi.waitFor(() => expect(dialog()).toBeNull());
		await vi.waitFor(() => expect(document.activeElement).toBe(region));
	});

	it('does not come back on its own when rows are selected again', async () => {
		const { selection } = render();
		button('Deactivate')!.click();
		flushSync();
		await vi.waitFor(() => expect(dialog()).not.toBeNull());
		selection.clear();
		flushSync();
		await vi.waitFor(() => expect(dialog()).toBeNull());
		selection.toggle('asha');
		flushSync();
		expect(dialog()).toBeNull();
		expect(button('Deactivate')).toBeDefined();
	});

	it('stays open while the selection is there, and Confirm runs the action', async () => {
		const { onClick } = render();
		button('Deactivate')!.click();
		flushSync();
		await vi.waitFor(() => expect(dialog()).not.toBeNull());
		const confirm = [...dialog()!.querySelectorAll<HTMLButtonElement>('button')].find(
			(b) => b.textContent?.trim() === 'Deactivate'
		)!;
		confirm.click();
		await vi.waitFor(() => expect(onClick).toHaveBeenCalledTimes(1));
	});
});

describe('BulkActionBar: one row, the actions that do not fit go under More', () => {
	function renderFour() {
		const selection = createBulkSelection<{ id: string }>();
		selection.toggle('a');
		selection.toggle('b');
		const actions: BulkAction[] = [
			{ id: 'reassign', label: 'Reassign', shortLabel: 'Reassign', onClick: vi.fn() },
			{ id: 'stage', label: 'Change stage', shortLabel: 'Stage', onClick: vi.fn() },
			{
				id: 'temperature',
				label: 'Change temperature',
				shortLabel: 'Temperature',
				onClick: vi.fn()
			},
			{ id: 'follow-up', label: 'Add follow-up', shortLabel: 'Follow-up', onClick: vi.fn() }
		];
		target = document.body.appendChild(document.createElement('div'));
		component = mount(BulkActionBar as never, { target, props: { selection, actions } });
		flushSync();
		return { selection };
	}
	const inline = () => [
		...document.querySelectorAll<HTMLElement>('[data-slot="bulk-bar"] [data-bulk-action]')
	];

	it('shows the count, short labels with the full name in aria-label, and a clear icon button', () => {
		renderFour();
		const bar = document.querySelector('[data-slot="bulk-bar"]')!;
		expect(bar.textContent).toContain('2 selected');
		expect(inline().map((b) => b.textContent?.trim())).toEqual([
			'Reassign',
			'Stage',
			'Temperature',
			'Follow-up'
		]);
		expect(inline()[1]!.getAttribute('aria-label')).toBe('Change stage (2 selected)');
		const clear = bar.querySelector<HTMLElement>('[data-bulk-clear]')!;
		expect(clear.getAttribute('aria-label')).toBe('Clear selection');
		expect(clear.textContent?.trim()).toBe('');
	});

	it('the first two actions are always inline; the rest are marked as overflow, with a More menu', () => {
		renderFour();
		expect(inline().map((b) => b.getAttribute('data-bulk-action'))).toEqual([
			'always',
			'always',
			'overflow',
			'overflow'
		]);
		// the container class decides which show: tokens, never a viewport query
		expect(inline()[2]!.className).toContain('@min-bulk-3/bulk:');
		expect(inline()[3]!.className).toContain('@min-bulk-4/bulk:');
		const more = document.querySelector('[data-bulk-more]')!;
		expect(more.getAttribute('aria-label')).toBe('More actions');
		expect(more.className).toContain('@min-bulk-4/bulk:hidden');
	});

	it('with two actions there is no More', () => {
		const selection = createBulkSelection<{ id: string }>();
		selection.toggle('a');
		target = document.body.appendChild(document.createElement('div'));
		component = mount(BulkActionBar as never, {
			target,
			props: {
				selection,
				actions: [
					{ id: 'x', label: 'One', onClick: vi.fn() },
					{ id: 'y', label: 'Two', onClick: vi.fn() }
				]
			}
		});
		flushSync();
		expect(document.querySelector('[data-bulk-more]')).toBeNull();
	});
});

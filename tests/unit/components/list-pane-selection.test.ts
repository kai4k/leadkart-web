/**
 * The one bulk path (spec §5, §7.9): a ListPane with `selection` gives each ListRow a checkbox, and its bulk bar (the
 * feature's `bulkActions`) shows in the pane's head while rows are selected.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import Host from './selectable-list-host.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

function render() {
	target = document.body.appendChild(document.createElement('div'));
	const onOpen = vi.fn();
	const reassign = vi.fn();
	let selection!: { count: number; clear: () => void; isSelected: (id: string) => boolean };
	component = mount(Host, {
		target,
		props: {
			items: [
				{ id: 'a', name: 'Mahesh Agarwal' },
				{ id: 'b', name: 'Sunita Jain' }
			],
			bulkActions: [{ id: 'reassign', label: 'Reassign', onClick: reassign }],
			onOpen,
			expose: (s: typeof selection) => (selection = s)
		}
	});
	flushSync();
	return { onOpen, reassign, selection: () => selection };
}

const bar = () => target.querySelector('[data-slot="bulk-bar"]');
const boxes = () => [...target.querySelectorAll<HTMLButtonElement>('[role="checkbox"]')];

describe('ListPane selection', () => {
	it('ListPane shows the bulk bar while rows are selected and hides it when cleared', () => {
		const { selection, reassign } = render();
		expect(boxes()).toHaveLength(2);
		expect(bar()).toBeNull();
		boxes()[1]!.click();
		flushSync();
		expect(selection().isSelected('b')).toBe(true);
		const header = target.querySelector('[data-testid="selectable-list"] header')!;
		// the bar takes the toolbar's footprint in the header: no extra row
		expect(header.contains(bar())).toBe(true);
		expect(target.querySelector('[data-testid="host-toolbar"]')!.closest('.hidden')).not.toBeNull();
		expect(bar()!.textContent).toContain('1 selected');
		[...bar()!.querySelectorAll('button')]
			.find((b) => b.textContent?.includes('Reassign'))!
			.click();
		expect(reassign).toHaveBeenCalledTimes(1);
		selection().clear();
		flushSync();
		expect(bar()).toBeNull();
		// clearing brings the toolbar back
		expect(target.querySelector('[data-testid="host-toolbar"]')!.closest('.hidden')).toBeNull();
	});

	it('the toolbar is hidden, never remounted, while rows are selected (its saved views keep their state)', () => {
		const { selection } = render();
		const toolbar = target.querySelector('[data-testid="host-toolbar"]');
		boxes()[0]!.click();
		flushSync();
		selection().clear();
		flushSync();
		expect(target.querySelector('[data-testid="host-toolbar"]')).toBe(toolbar);
	});

	it('one polite live region outlives the bar and carries the count; the bar itself does not announce', () => {
		const { selection } = render();
		const region = target.querySelector('[data-testid="selectable-list"] > [role="status"]')!;
		expect(region).not.toBeNull();
		expect(region.getAttribute('aria-live')).toBe('polite');
		expect(region.textContent?.trim()).toBe('');
		boxes()[0]!.click();
		flushSync();
		// the same element, now with the count
		expect(target.querySelector('[data-testid="selectable-list"] > [role="status"]')).toBe(region);
		expect(region.textContent?.trim()).toBe('Selected: 1');
		expect(bar()!.querySelector('[role="status"]')).toBeNull();
		selection().clear();
		flushSync();
		expect(region.textContent?.trim()).toBe('');
	});

	it('focus goes to the rows when the bar leaves with the selection while focus was in it', async () => {
		const { selection } = render();
		boxes()[0]!.click();
		flushSync();
		bar()!.querySelector<HTMLElement>('[data-bulk-clear]')!.focus();
		selection().clear();
		flushSync();
		await vi.waitFor(() =>
			expect(document.activeElement).toBe(target.querySelector('[data-roving-root]'))
		);
	});

	it('the checkbox is named Select and the row title', () => {
		render();
		const box = boxes()[0]!;
		const name = box
			.getAttribute('aria-labelledby')!
			.split(' ')
			.map((id) => document.getElementById(id)!.textContent!.trim())
			.join(' ');
		expect(name).toBe('Select Mahesh Agarwal');
	});

	it('ListRow toggles selection with Space without opening the record', () => {
		const { onOpen, selection } = render();
		const row = target.querySelector<HTMLButtonElement>(
			'[data-slot="list-row"] button:not([role="checkbox"])'
		)!;
		row.focus();
		row.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
		flushSync();
		expect(selection().isSelected('a')).toBe(true);
		expect(onOpen).not.toHaveBeenCalled();
		row.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
		flushSync();
		expect(selection().isSelected('a')).toBe(false);
		row.click();
		expect(onOpen).toHaveBeenCalledWith('a');
	});
});

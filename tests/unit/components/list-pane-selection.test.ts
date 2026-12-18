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
		// its own row under the header (the header's 60% cap clipped wrapped actions), above the rows
		expect(header.contains(bar())).toBe(false);
		expect(header.nextElementSibling).toBe(bar());
		expect(bar()!.textContent).toContain('Selected: 1');
		[...bar()!.querySelectorAll('button')]
			.find((b) => b.textContent?.includes('Reassign'))!
			.click();
		expect(reassign).toHaveBeenCalledTimes(1);
		selection().clear();
		flushSync();
		expect(bar()).toBeNull();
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

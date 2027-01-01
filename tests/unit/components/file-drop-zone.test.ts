import { afterEach, describe, expect, it } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import FileDropZone from '#lib/components/form/FileDropZone.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});

describe('FileDropZone', () => {
	it('the hidden file input is not a second tab stop; the visible button is the only one', () => {
		target = document.body.appendChild(document.createElement('div'));
		component = mount(FileDropZone, { target, props: { value: null, label: 'Attachment' } });
		flushSync();
		const input = target.querySelector<HTMLInputElement>('input[type="file"]')!;
		expect(input.getAttribute('tabindex')).toBe('-1');
		expect(target.querySelector('button')).not.toBeNull();
	});

	it('focusOnShow puts focus on the empty zone as it appears; without it focus stays put', () => {
		target = document.body.appendChild(document.createElement('div'));
		component = mount(FileDropZone, { target, props: { value: null, label: 'Attachment' } });
		flushSync();
		expect(document.activeElement).toBe(document.body);
		unmount(component);

		component = mount(FileDropZone, {
			target,
			props: { value: null, label: 'Attachment', focusOnShow: true }
		});
		flushSync();
		expect(document.activeElement).toBe(target.querySelector('button'));
	});
});

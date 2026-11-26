import { afterEach, describe, expect, it } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import Slider from '#lib/components/ui/slider/Slider.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

describe('Slider', () => {
	it('names the element that has role=slider (the thumb), not only the root', () => {
		target = document.body.appendChild(document.createElement('div'));
		component = mount(Slider as never, { target, props: { value: 40, 'aria-label': 'Discount' } });
		flushSync();
		const thumb = target.querySelector<HTMLElement>('[role="slider"]')!;
		expect(thumb.getAttribute('aria-label')).toBe('Discount');
	});
});

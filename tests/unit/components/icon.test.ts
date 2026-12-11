import { afterEach, describe, expect, it } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import { Check, Icon } from '#lib/icons/index.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

function render(props: Record<string, unknown>) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(Icon as never, { target, props: { icon: Check, ...props } });
	flushSync();
}
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

describe('Icon', () => {
	it.each(['xs', 'sm', 'md', 'lg', 'xl'] as const)(
		'sizes the %s icon by its --icon-* token, never a number (owner rule: no hardcoded px)',
		(size) => {
			render({ size });
			const svg = target.querySelector('svg')!;
			expect(svg.getAttribute('class')).toContain(`size-(--icon-${size})`);
			// the wrapper passes no number: the attribute stays the icon's own default, which the class outranks
			expect(svg.getAttribute('width')).toBe('24');
		}
	);

	it('defaults to md and keeps the caller class', () => {
		render({ class: 'text-warning' });
		const cls = target.querySelector('svg')!.getAttribute('class');
		expect(cls).toContain('size-(--icon-md)');
		expect(cls).toContain('text-warning');
	});
});

/**
 * ActionFooter: the one footer of a pane, form, dialog or sheet. It holds the main action (and the secondary
 * one beside it), aligned to the end or spread between, and it is a block in the flow, never a floating layer.
 */
import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import ActionFooter from '#lib/components/form/ActionFooter.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
const children = createRawSnippet(() => ({
	render: () => '<button type="submit">Save</button>'
}));

function render(props: Record<string, unknown> = {}) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(ActionFooter as never, { target, props: { children, ...props } });
	flushSync();
}
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

const footer = () => target.querySelector<HTMLElement>('[data-slot="action-footer"]');

describe('ActionFooter', () => {
	it('is one footer element holding its children, aligned to the end by default', () => {
		render();
		expect(footer()).not.toBeNull();
		expect(footer()!.contains(target.querySelector('button[type="submit"]'))).toBe(true);
		expect(footer()!.dataset.align).toBe('end');
	});

	it('spreads its children between the edges when asked', () => {
		render({ align: 'between' });
		expect(footer()!.dataset.align).toBe('between');
	});

	it('is the canonical form footer (the layout class the form canon gate looks for)', () => {
		render();
		expect(footer()!.classList.contains('form-footer')).toBe(true);
	});

	it('takes extra classes without losing its own', () => {
		render({ class: 'border-t' });
		expect(footer()!.classList.contains('border-t')).toBe(true);
		expect(footer()!.classList.contains('form-footer')).toBe(true);
	});
});

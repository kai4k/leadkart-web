/**
 * ActionFooter: the one footer of a pane, form, dialog or sheet. It holds the main action (and the secondary
 * one beside it), aligned to the end or spread between, and it is a block in the flow, never a floating layer.
 */
import { readFileSync } from 'node:fs';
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

	it('stacks by default and takes the stacking choice as data-stack', () => {
		render();
		expect(footer()!.dataset.stack).toBe('column');
		unmount(component!);
		render({ stack: 'column-reverse' });
		expect(footer()!.dataset.stack).toBe('column-reverse');
	});

	it('sits in its own inline-size container, so it follows the pane or dialog it is in, not the viewport', () => {
		render();
		expect(footer()!.parentElement?.classList.contains('form-footer-frame')).toBe(true);
		const css = readFileSync('src/styles/layout.css', 'utf8');
		expect(css).toMatch(/\.form-footer-frame\s*\{[^}]*container-type:\s*inline-size/);
		expect(css).toMatch(/@container[^{]*\(min-width:\s*40rem\)/);
		expect(css).toMatch(/\.form-footer\[data-stack='none'\]/);
		expect(css).toMatch(/\.form-footer\[data-stack='column-reverse'\]/);
	});

	it('column-reverse (a dialog footer) follows its container at a dialog-sized threshold, never the viewport (N-M3)', () => {
		const css = readFileSync('src/styles/layout.css', 'utf8');
		const blocks = (at: string) =>
			[...css.matchAll(new RegExp(`@${at}[^{]*\\{((?:[^{}]|\\{[^{}]*\\})*)\\}`, 'g'))].map(
				(m) => m[0]
			);
		expect(blocks('media').filter((b) => b.includes("data-stack='column-reverse'"))).toEqual([]);
		const reversed = blocks('container').filter((b) => b.includes("data-stack='column-reverse'"));
		expect(reversed).toHaveLength(1);
		expect(reversed[0]).toMatch(/@container\s*\(min-width:\s*21rem\)/);
	});

	it('takes extra classes without losing its own', () => {
		render({ class: 'border-t' });
		expect(footer()!.classList.contains('border-t')).toBe(true);
		expect(footer()!.classList.contains('form-footer')).toBe(true);
	});
});

/**
 * AppFrame: an app's working sheet with up to three panes (section nav, list, detail). jsdom has no layout, so
 * these tests prove the structure and the step-down rules written on it; the widths themselves (3 panes at 1200,
 * 2 at 800, 1 at 500) are measured in the browser by tests/e2e/app-frame-reflow.spec.ts.
 */
import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import AppFrame from '#lib/components/layout/AppFrame.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
const pane = (name: string) => createRawSnippet(() => ({ render: () => `<p>${name} content</p>` }));

function render(props: Record<string, unknown> = {}) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(AppFrame as never, {
		target,
		props: {
			nav: pane('nav'),
			list: pane('list'),
			detail: pane('detail'),
			footer: pane('footer'),
			...props
		}
	});
	flushSync();
}
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

const frame = () => target.querySelector<HTMLElement>('[data-slot="app-frame"]')!;
const region = (name: string) => target.querySelector<HTMLElement>(`[data-region="${name}"]`);

describe('AppFrame', () => {
	it('is a sheet and a size container named app-frame', () => {
		render();
		expect(frame().classList.contains('material-sheet')).toBe(true);
		expect(frame().classList.contains('@container/app-frame')).toBe(true);
	});

	it('renders the four regions it is given, each with its content', () => {
		render();
		for (const name of ['nav', 'list', 'detail', 'footer'])
			expect(region(name)!.textContent).toContain(`${name} content`);
	});

	it('leaves out the regions it is not given (a list alone is one pane)', () => {
		render({ nav: undefined, detail: undefined, footer: undefined });
		expect(region('list')).not.toBeNull();
		for (const name of ['nav', 'detail', 'footer']) expect(region(name)).toBeNull();
		expect(target.querySelector('[data-pane-count]')!.getAttribute('data-pane-count')).toBe('1');
	});

	it('writes the step-downs on the grid: 3 panes from 1100 px, 2 from 760 px, 1 below', () => {
		render();
		const grid = target.querySelector<HTMLElement>('[data-pane-count]')!;
		expect(grid.getAttribute('data-pane-count')).toBe('3');
		expect(grid.className).toContain('@min-[760px]/app-frame:grid-cols-[');
		expect(grid.className).toContain('@min-[1100px]/app-frame:grid-cols-[');
	});

	it('below 760 px the detail is a pane of its own and the list steps aside while it is open', () => {
		render({ detailOpen: true });
		const grid = target.querySelector<HTMLElement>('[data-pane-count]')!;
		expect(grid.getAttribute('data-detail-open')).toBe('true');
		expect(region('list')!.className).toContain('@max-[760px]/app-frame:hidden');
		expect(region('nav')!.className).toContain('@max-[760px]/app-frame:hidden');
		expect(region('detail')!.className).not.toContain('@max-[760px]/app-frame:hidden');
	});

	it('with the detail closed the detail steps aside below 760 px instead', () => {
		render({ detailOpen: false });
		expect(target.querySelector('[data-pane-count]')!.getAttribute('data-detail-open')).toBe(
			'false'
		);
		expect(region('detail')!.className).toContain('@max-[760px]/app-frame:hidden');
		expect(region('list')!.className).not.toContain('@max-[760px]/app-frame:hidden');
	});

	it('a back control closes the detail, and it exists only for one pane', () => {
		render({ detailOpen: true });
		const back = region('detail')!.querySelector<HTMLButtonElement>('button')!;
		expect(back.textContent).toContain('Back');
		expect(back.parentElement!.className).toContain('@min-[760px]/app-frame:hidden');
		back.click();
		flushSync();
		expect(target.querySelector('[data-pane-count]')!.getAttribute('data-detail-open')).toBe(
			'false'
		);
	});

	it('with no detail there is no back control and detailOpen has no effect', () => {
		render({ detail: undefined, detailOpen: true });
		expect(target.querySelector('button')).toBeNull();
		expect(target.querySelector('[data-pane-count]')!.getAttribute('data-detail-open')).toBe(
			'false'
		);
		expect(region('list')!.className).not.toContain('@max-[760px]/app-frame:hidden');
	});

	it('panes scroll inside themselves, never the frame sideways', () => {
		render();
		for (const name of ['nav', 'list', 'detail'])
			expect(region(name)!.className).toMatch(/min-h-0/);
		expect(frame().className).toContain('overflow-hidden');
	});
});

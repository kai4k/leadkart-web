/**
 * AppFrame: an app's working sheet with up to three panes (section nav, list, detail). jsdom has no layout, so
 * the frame's measured width is stubbed (`clientWidth`) and these tests prove the structure and the mode switch:
 * two or three panes show the detail beside the list; below 760 px (one pane) the record opens as a Sheet. The
 * widths themselves (3 panes at 1200, 2 at 800, 1 at 500) are measured in the browser by
 * tests/e2e/app-frame-reflow.spec.ts.
 */
import { createRawSnippet, flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AppFrame from '#lib/components/layout/AppFrame.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
const pane = (name: string) => createRawSnippet(() => ({ render: () => `<p>${name} content</p>` }));

const widthStub = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
function stubWidth(px: number) {
	Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
		configurable: true,
		get: () => px
	});
}

async function render(props: Record<string, unknown> = {}, width = 1200) {
	stubWidth(width);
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
	await tick();
}
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
	if (widthStub) Object.defineProperty(HTMLElement.prototype, 'clientWidth', widthStub);
});

const frame = () => target.querySelector<HTMLElement>('[data-slot="app-frame"]')!;
const grid = () => target.querySelector<HTMLElement>('[data-pane-count]')!;
const region = (name: string) => target.querySelector<HTMLElement>(`[data-region="${name}"]`);
const sheet = () => document.body.querySelector<HTMLElement>('[data-slot="sheet-content"]');

describe('AppFrame', () => {
	it('is a sheet and a size container named app-frame', async () => {
		await render();
		expect(frame().classList.contains('material-sheet')).toBe(true);
		expect(frame().classList.contains('@container/app-frame')).toBe(true);
	});

	it('renders the four regions it is given, each with its content', async () => {
		await render();
		for (const name of ['nav', 'list', 'detail', 'footer'])
			expect(region(name)!.textContent).toContain(`${name} content`);
	});

	it('leaves out the regions it is not given (a list alone is one pane)', async () => {
		await render({ nav: undefined, detail: undefined, footer: undefined });
		expect(region('list')).not.toBeNull();
		for (const name of ['nav', 'detail', 'footer']) expect(region(name)).toBeNull();
		expect(grid().getAttribute('data-pane-count')).toBe('1');
	});

	it('writes the step-downs on the grid: 3 panes from 1100 px, 2 from 760 px, 1 below', async () => {
		await render();
		expect(grid().getAttribute('data-pane-count')).toBe('3');
		expect(grid().className).toContain('@min-pane-2/app-frame:grid-cols-[');
		expect(grid().className).toContain('@min-pane-3/app-frame:grid-cols-[');
	});

	it('panes scroll inside themselves, never the frame sideways', async () => {
		await render();
		for (const name of ['nav', 'list', 'detail'])
			expect(region(name)!.className).toMatch(/min-h-0/);
		expect(frame().className).toContain('overflow-hidden');
	});
});

describe('AppFrame: one pane opens the record as a sheet', () => {
	it('at two or three panes the detail is a pane beside the list and there is no sheet', async () => {
		await render({ detailOpen: true }, 800);
		expect(region('detail')!.textContent).toContain('detail content');
		expect(sheet()).toBeNull();
	});

	it('below 760 px an open record is the milk Sheet, holding the detail, named for screen readers', async () => {
		await render({ detailOpen: true }, 500);
		const s = sheet()!;
		expect(s).not.toBeNull();
		expect(s.textContent).toContain('detail content');
		expect(s.getAttribute('data-side')).toBe('bottom');
		expect(s.classList.contains('material-milk')).toBe(true);
		expect(s.getAttribute('aria-labelledby') ?? s.getAttribute('aria-label')).toBeTruthy();
		// the detail is in ONE place only: no second copy in the grid
		expect(document.body.textContent!.match(/detail content/g)).toHaveLength(1);
		expect(region('detail')).toBeNull();
	});

	it('the sheet is named for the record (detailTitle) and its close control is a Back control', async () => {
		await render({ detailOpen: true, detailTitle: 'Order 1042' }, 500);
		const s = sheet()!;
		const titleId = s.getAttribute('aria-labelledby');
		expect(titleId && document.getElementById(titleId)?.textContent).toContain('Order 1042');
		expect(
			s.querySelector('[data-slot="sheet-close"]')!.textContent?.trim(),
			'the close control says Back (spec 7.2)'
		).toBe('Back');
	});

	it('without a detailTitle the sheet is named "Details"', async () => {
		await render({ detailOpen: true }, 500);
		const titleId = sheet()!.getAttribute('aria-labelledby');
		expect(document.getElementById(titleId!)?.textContent).toContain('Details');
	});

	it('a closed record in one pane has no sheet and the list stays whole', async () => {
		await render({ detailOpen: false }, 500);
		expect(sheet()).toBeNull();
		expect(region('list')!.textContent).toContain('list content');
		expect(region('nav')!.textContent).toContain('nav content');
		expect(grid().getAttribute('data-detail-open')).toBe('false');
	});

	it('the sheet closes with its close button (and detailOpen follows), the list underneath untouched', async () => {
		await render({ detailOpen: true }, 500);
		expect(grid().getAttribute('data-detail-open')).toBe('true');
		sheet()!.querySelector<HTMLButtonElement>('[data-slot="sheet-close"]')!.click();
		flushSync();
		await tick();
		expect(grid().getAttribute('data-detail-open')).toBe('false');
		expect(region('list')!.textContent).toContain('list content');
	});

	it('Escape closes the sheet', async () => {
		await render({ detailOpen: true }, 500);
		sheet()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
		flushSync();
		await tick();
		expect(grid().getAttribute('data-detail-open')).toBe('false');
	});

	it('with no detail given there is never a sheet, whatever detailOpen says', async () => {
		await render({ detail: undefined, detailOpen: true }, 500);
		expect(sheet()).toBeNull();
		expect(grid().getAttribute('data-detail-open')).toBe('false');
	});

	it('does not touch the URL: opening and closing leaves the location as it was', async () => {
		const before = location.href;
		await render({ detailOpen: true }, 500);
		sheet()!.querySelector<HTMLButtonElement>('[data-slot="sheet-close"]')!.click();
		flushSync();
		expect(location.href).toBe(before);
	});

	it('a frame not yet measured (server render, width 0) is not one pane: no sheet', async () => {
		await render({ detailOpen: true }, 0);
		expect(sheet()).toBeNull();
	});

	// a section on the settings sheet is the list pane: a read-only profile (every field disabled) with a gap tray above
	// it is taller than the pane and holds nothing a keyboard can reach
	describe('the list pane as a keyboard stop (only while it scrolls and holds nothing to Tab to)', () => {
		const scroll = (scrolls: boolean) => {
			// jsdom has no layout: a 200px pane content in a 100px box scrolls, or does not
			vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(scrolls ? 200 : 50);
			vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(100);
		};
		const content = (html: string) =>
			createRawSnippet(() => ({ render: () => `<div>${html}</div>` }));
		afterEach(() => vi.restoreAllMocks());

		it('a scrolling pane with only disabled and hidden fields is a named region and a tab stop (axe scrollable-region-focusable)', async () => {
			scroll(true);
			await render({
				list: content(
					'<input type="hidden" name="scope_context" value="x" /><input disabled value="Acme" />'
				),
				detail: undefined
			});
			const list = region('list')!;
			expect(list.getAttribute('tabindex')).toBe('0');
			expect(list.getAttribute('role')).toBe('region');
			expect(list.getAttribute('aria-label')).toBeTruthy();
		});

		it('a pane that fits, or holds a control, is no stop of its own', async () => {
			scroll(false);
			await render({ list: content('<p>text</p>'), detail: undefined });
			expect(region('list')!.hasAttribute('tabindex')).toBe(false);
			expect(region('list')!.hasAttribute('role')).toBe(false);
			unmount(component!);
			component = undefined;
			scroll(true);
			await render({ list: content('<input value="Acme" />'), detail: undefined });
			expect(region('list')!.hasAttribute('tabindex')).toBe(false);
		});
	});
});

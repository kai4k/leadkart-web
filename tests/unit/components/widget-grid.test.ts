/**
 * WidgetGrid and the widget card: a clay `Card` whose `Card.Header` carries an app pebble, a title and an action,
 * placed on a 12-column grid that reflows by the grid's own container width (12 from 1100 px, 6 from 760, 1
 * below). A card's `span` is clamped to the columns that exist. jsdom has no layout, so these tests prove the
 * structure and the rules written on it; the measured widths are in tests/e2e/app-frame-reflow.spec.ts.
 */
import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import WidgetGrid from '#lib/components/data/WidgetGrid.svelte';
import * as Card from '#lib/components/ui/card/index.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
const snippet = (html: string) => createRawSnippet(() => ({ render: () => html }));

function render(Component: unknown, props: Record<string, unknown>) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(Component as never, { target, props });
	flushSync();
}
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

describe('WidgetGrid', () => {
	it('is a size container named widgets holding its children in a grid', () => {
		render(WidgetGrid, { children: snippet('<p>a widget</p>') });
		const grid = target.querySelector<HTMLElement>('[data-slot="widget-grid"]')!;
		expect(grid.classList.contains('@container/widgets')).toBe(true);
		expect(grid.textContent).toContain('a widget');
		expect(grid.firstElementChild!.classList.contains('grid')).toBe(true);
	});

	it('by default sizes its rows by their cards, at every width', () => {
		render(WidgetGrid, { children: snippet('<p>w</p>') });
		const grid = target.querySelector<HTMLElement>('[data-slot="widget-grid"]')!;
		expect(grid.hasAttribute('data-fill')).toBe(false);
		expect(grid.firstElementChild!.className).not.toContain('auto-rows');
	});

	it('with `fill`, its 12-column rows share the room it is given; narrower, it grows with its cards', () => {
		render(WidgetGrid, { fill: true, children: snippet('<p>w</p>') });
		const grid = target.querySelector<HTMLElement>('[data-slot="widget-grid"]')!;
		// the wrapper grows into the room it is handed and past it when its cards need more (a narrow grid stacks them)
		expect(grid.getAttribute('data-fill')).toBe('');
		expect(grid.className).toContain('flex-[1_0_auto]');
		const cls = grid.firstElementChild!.className;
		// on 12 columns the grid takes exactly that room (a 0 basis: its cards never push it); a row is as tall as its
		// cards until the room runs short, then the rows share it
		expect(cls).toContain('@min-[1100px]/widgets:flex-[1_1_0px]');
		expect(cls).toContain('@min-[1100px]/widgets:auto-rows-[minmax(0,max-content)]');
		expect(cls).not.toMatch(/(^|\s)auto-rows/);
	});

	it('has 12 columns from 1100 px of its own width, 6 from 760 px and 1 below', () => {
		render(WidgetGrid, { children: snippet('<p>w</p>') });
		const inner = target.querySelector<HTMLElement>('[data-slot="widget-grid"] > .grid')!;
		const cls = inner.className;
		expect(cls).toContain('grid-cols-[repeat(var(--cols),minmax(0,1fr))]');
		expect(cls).toContain('[--cols:1]');
		expect(cls).toContain('@min-[760px]/widgets:[--cols:6]');
		expect(cls).toContain('@min-[1100px]/widgets:[--cols:12]');
	});
});

describe('Card span', () => {
	const spanOf = () =>
		target.querySelector<HTMLElement>('[data-slot="card"]')!.style.getPropertyValue('--span');

	it('sets --span and a column span that clamps to the columns the grid has', () => {
		render(Card.Root, { span: 8, children: snippet('x') });
		expect(spanOf()).toBe('8');
		const card = target.querySelector<HTMLElement>('[data-slot="card"]')!;
		expect(card.className).toContain('[grid-column:span_min(var(--span),var(--cols,12))]');
	});

	it('clamps a span into 1 to 12 and rounds it', () => {
		render(Card.Root, { span: 40, children: snippet('x') });
		expect(spanOf()).toBe('12');
		unmount(component!);
		target.remove();
		render(Card.Root, { span: 0, children: snippet('x') });
		expect(spanOf()).toBe('1');
	});

	it('takes `rows` rows on the 12 columns only; a narrower grid stacks it one row tall', () => {
		render(Card.Root, { span: 6, rows: 2, children: snippet('x') });
		const card = target.querySelector<HTMLElement>('[data-slot="card"]')!;
		expect(card.style.getPropertyValue('--rows')).toBe('2');
		expect(card.className).toContain('@min-[1100px]/widgets:[grid-row:span_var(--rows)]');
	});

	it('a card with no rows sets no row span', () => {
		render(Card.Root, { span: 6, children: snippet('x') });
		const card = target.querySelector<HTMLElement>('[data-slot="card"]')!;
		expect(card.style.getPropertyValue('--rows')).toBe('');
		expect(card.className).not.toContain('grid-row');
	});

	it('a card with no span has neither the variable nor the column rule, and keeps its own style', () => {
		render(Card.Root, { style: 'color: red', children: snippet('x') });
		const card = target.querySelector<HTMLElement>('[data-slot="card"]')!;
		expect(card.style.getPropertyValue('--span')).toBe('');
		expect(card.className).not.toContain('--span');
		expect(card.style.color).toBe('red');
	});

	it('with a span the caller style is kept too', () => {
		render(Card.Root, { span: 6, style: 'color: red', children: snippet('x') });
		const card = target.querySelector<HTMLElement>('[data-slot="card"]')!;
		expect(card.style.getPropertyValue('--span')).toBe('6');
		expect(card.style.color).toBe('red');
	});
});

describe('Card.Header as the widget header', () => {
	const header = () => target.querySelector<HTMLElement>('[data-slot="card-header"]')!;

	it('with no icon, app or action it is the plain stacked header it always was', () => {
		render(Card.Header, { children: snippet('<h3>Title</h3>') });
		expect(header().querySelector('[data-app-pebble]')).toBeNull();
		expect(header().textContent).toContain('Title');
		expect(header().classList.contains('flex-col')).toBe(true);
	});

	it('an app puts that app pebble (xs, in its colour, with its glyph) before the title', () => {
		render(Card.Header, { app: 'orders', children: snippet('<h3>Open orders</h3>') });
		const pebble = header().querySelector<HTMLElement>('[data-app-pebble]')!;
		expect(pebble.getAttribute('data-size')).toBe('xs');
		expect(pebble.getAttribute('data-app')).toBe('orders');
		expect(pebble.querySelector('svg')).not.toBeNull();
		expect(pebble.compareDocumentPosition(header().querySelector('h3')!)).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING
		);
		expect(pebble.getAttribute('aria-hidden')).toBe('true');
	});

	it('an icon alone gives a brand pebble with that glyph', () => {
		render(Card.Header, {
			icon: (() => {}) as never,
			children: snippet('<h3>T</h3>')
		});
		const pebble = header().querySelector<HTMLElement>('[data-app-pebble]')!;
		expect(pebble.hasAttribute('data-app')).toBe(false);
	});

	it('an action snippet sits after the title, outside the title block', () => {
		render(Card.Header, {
			app: 'leads',
			children: snippet('<h3>Leads</h3>'),
			action: snippet('<button type="button">View all</button>')
		});
		const button = header().querySelector('button')!;
		const title = header().querySelector('h3')!;
		expect(title.compareDocumentPosition(button)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
		expect(title.parentElement!.contains(button)).toBe(false);
	});
});

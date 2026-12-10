/**
 * ListRow: leading, title, sub-line, meta, amount, trailing action. The row is a link (`href`), a button
 * (`onclick`) or plain; the trailing action is a sibling of the link, never inside it. The title and the amount
 * keep a width of their own (the e2e reflow spec proves them visible at 320 px; jsdom has no layout).
 */
import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ListRow from '#lib/components/data/ListRow.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
const text = (html: string) => createRawSnippet(() => ({ render: () => html }));
const slots = {
	leading: text('<span>L</span>'),
	title: text('<span>Sharma Medical Hall</span>'),
	sub: text('<span>Order 1042</span>'),
	meta: text('<span>2 h ago</span>'),
	amount: text('<span>₹ 12,400</span>'),
	trailing: text('<button type="button">More</button>')
};

function render(props: Record<string, unknown> = {}) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(ListRow as never, { target, props: { ...slots, ...props } });
	flushSync();
}
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

const row = () => target.querySelector<HTMLElement>('[data-slot="list-row"]')!;
const part = (name: string) => target.querySelector<HTMLElement>(`[data-part="${name}"]`);

describe('ListRow', () => {
	it('renders every part it is given, in reading order, and skips the ones it is not', () => {
		render();
		const parts = [...row().querySelectorAll('[data-part]')].map((p) =>
			p.getAttribute('data-part')
		);
		expect(parts).toEqual(['leading', 'title', 'sub', 'meta', 'amount', 'trailing']);
		render({ leading: undefined, sub: undefined, meta: undefined, trailing: undefined });
		const second = [...target.querySelectorAll('[data-part]')].map((p) =>
			p.getAttribute('data-part')
		);
		expect(second).toEqual(['title', 'amount']);
	});

	it('its block padding follows the screen height (a short screen gets denser rows, never cut ones)', () => {
		render({ href: '/orders/1042' });
		const cls = target.querySelector('a')!.className;
		expect(cls).toContain('py-(--space-fit-xs)');
		expect(cls).not.toMatch(/(^|\s)py-2(\s|$)/);
	});

	it('with href the row is one link holding the content', () => {
		render({ href: '/orders/1042' });
		const a = target.querySelector('a')!;
		expect(a.getAttribute('href')).toBe('/orders/1042');
		expect(a.contains(part('title'))).toBe(true);
		expect(a.contains(part('amount'))).toBe(true);
		expect(target.querySelectorAll('button')).toHaveLength(1); // only the trailing action
	});

	it('the trailing action is beside the link, never inside it (no interactive inside interactive)', () => {
		render({ href: '/orders/1042' });
		const a = target.querySelector('a')!;
		expect(a.contains(part('trailing'))).toBe(false);
		expect(row().contains(part('trailing'))).toBe(true);
	});

	it('with onclick the row is a real button that calls it', () => {
		const onclick = vi.fn();
		render({ onclick, trailing: undefined });
		const button = target.querySelector('button')!;
		expect(button.getAttribute('type')).toBe('button');
		expect(button.contains(part('title'))).toBe(true);
		button.click();
		expect(onclick).toHaveBeenCalledOnce();
		expect(target.querySelector('a')).toBeNull();
	});

	it('with neither it is plain content: no link, no button of its own', () => {
		render({ trailing: undefined });
		expect(target.querySelector('a')).toBeNull();
		expect(target.querySelector('button')).toBeNull();
	});

	it('the title keeps a minimum width and the amount never shrinks or wraps', () => {
		render();
		expect(part('title')!.className).toMatch(/min-w-\[/);
		expect(part('amount')!.classList.contains('shrink-0')).toBe(true);
		expect(part('amount')!.classList.contains('whitespace-nowrap')).toBe(true);
	});

	it('wrap lets the title take two lines (`all`: the sub-line too) before they are cut; off, each keeps one', () => {
		render({ wrap: true });
		expect(part('title')!.classList.contains('line-clamp-2')).toBe(true);
		expect(part('sub')!.classList.contains('truncate')).toBe(true);
		unmount(component!);
		target.remove();
		render({ wrap: 'all' });
		for (const name of ['title', 'sub']) {
			expect(part(name)!.classList.contains('line-clamp-2'), name).toBe(true);
			expect(part(name)!.classList.contains('truncate'), name).toBe(false);
		}
		unmount(component!);
		target.remove();
		render();
		for (const name of ['title', 'sub']) {
			expect(part(name)!.classList.contains('truncate'), name).toBe(true);
		}
	});

	it('secondary lines (sub, meta) use the 13 px meta step, not text-xs', () => {
		render();
		for (const name of ['sub', 'meta']) {
			expect(part(name)!.classList.contains('text-meta'), name).toBe(true);
			expect(part(name)!.classList.contains('text-xs'), name).toBe(false);
		}
	});

	it('a link or button row rings INSET: the pane clips an outset ring on its edges', () => {
		render({ href: '/orders/1042' });
		const link = target.querySelector('a')!;
		expect(link.classList.contains('focus-visible:ring-inset')).toBe(true);
		expect(link.className).not.toMatch(/(^|\s)focus:ring/);
	});
});

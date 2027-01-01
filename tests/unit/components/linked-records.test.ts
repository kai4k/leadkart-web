/**
 * LinkedRecords: the "related" chips of a record. One named `<nav>` holding a list of links; a link with an
 * `app` carries that app's pebble (xs).
 */
import { type ComponentProps, flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
const items: ComponentProps<typeof LinkedRecords>['items'] = [
	{ href: '/orders/1042', label: 'Order 1042', app: 'orders' },
	{ href: '/leads/7', label: 'Lead: Sharma Medical Hall', app: 'leads' },
	{ href: '/settings/tenant', label: 'Company settings' }
];

function render(props: Partial<ComponentProps<typeof LinkedRecords>> = {}) {
	target = document.body.appendChild(document.createElement('div'));
	component = mount(LinkedRecords, {
		target,
		props: { items, label: 'Related', ...props }
	});
	flushSync();
}
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
});

describe('LinkedRecords', () => {
	it('is one nav named by its label, holding a list of links in order', () => {
		render();
		const navs = target.querySelectorAll('nav');
		expect(navs).toHaveLength(1);
		expect(navs[0]!.getAttribute('aria-label')).toBe('Related');
		expect(navs[0]!.querySelectorAll('ul > li')).toHaveLength(3);
		const links = [...navs[0]!.querySelectorAll('a')];
		expect(links.map((a) => a.getAttribute('href'))).toEqual(items.map((i) => i.href));
		expect(links.map((a) => a.textContent?.trim())).toEqual(items.map((i) => i.label));
	});

	it('a link with an app carries that app pebble at xs; one without carries none', () => {
		render();
		const links = [...target.querySelectorAll('a')];
		const pebble = links[0]!.querySelector<HTMLElement>('[data-app-pebble]')!;
		expect(pebble.getAttribute('data-size')).toBe('xs');
		expect(pebble.getAttribute('data-app')).toBe('orders');
		expect(links[1]!.querySelector('[data-app-pebble]')!.getAttribute('data-app')).toBe('leads');
		expect(links[2]!.querySelector('[data-app-pebble]')).toBeNull();
	});

	it('the pebble is decorative: the link is named by its label alone', () => {
		render();
		expect(target.querySelector('a [data-app-pebble]')!.getAttribute('aria-hidden')).toBe('true');
	});

	it('two related records with the same href both render (the list is not keyed by href alone)', () => {
		render({
			items: [
				{ href: '/orders/1042', label: 'Order 1042' },
				{ href: '/orders/1042', label: 'Invoice for order 1042' }
			]
		});
		expect(target.querySelectorAll('a')).toHaveLength(2);
	});

	it('renders nothing for an empty list (no empty nav landmark)', () => {
		render({ items: [] });
		expect(target.querySelector('nav')).toBeNull();
	});
});

/**
 * The DataTable's sticky header never covers a focused row control (WCAG 2.2 SC 2.4.11): the header's measured height
 * is the scroller's top scroll padding (`--data-table-head`, `scroll-pt-(--data-table-head)`), so Tab, Shift+Tab,
 * `.focus()` and `scrollIntoView` stop a control below the header, and it is measured again when the header resizes
 * (a density change, a header that wraps).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { flushSync, mount, unmount } from 'svelte';
import DataTable from '#lib/components/data/data-table/DataTable.svelte';
import type { DataTableColumn } from '#lib/components/data/data-table/types.ts';

type Person = { id: string; name: string };
const COLUMNS: DataTableColumn<Person>[] = [
	{ id: 'name', header: 'Name', accessor: (r) => r.name }
];

let headHeight = 40;
const callbacks: Array<{ el: Element; cb: ResizeObserverCallback }> = [];
const realRO = globalThis.ResizeObserver;
const realOffset = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');

beforeEach(() => {
	callbacks.length = 0;
	headHeight = 40;
	globalThis.ResizeObserver = class {
		constructor(private cb: ResizeObserverCallback) {}
		observe(el: Element) {
			callbacks.push({ el, cb: this.cb });
		}
		unobserve() {}
		disconnect() {}
	} as unknown as typeof ResizeObserver;
	Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
		configurable: true,
		get() {
			return (this as HTMLElement).tagName === 'THEAD' ? headHeight : 0;
		}
	});
});

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	globalThis.ResizeObserver = realRO;
	if (realOffset) Object.defineProperty(HTMLElement.prototype, 'offsetHeight', realOffset);
});

describe('DataTable sticky header', () => {
	it("pads the scroller's top by the header's height, and follows the header when it resizes", () => {
		target = document.body.appendChild(document.createElement('div'));
		component = mount(DataTable as never, {
			target,
			props: {
				columns: COLUMNS,
				data: [{ id: 'p-1', name: 'Asha' }],
				getRowId: (r: Person) => r.id,
				noun: 'people'
			}
		});
		flushSync();
		const scroller = target.querySelector<HTMLElement>('[data-slot="data-table-scroll"]')!;
		expect(scroller.className).toContain('scroll-pt-(--data-table-head)');
		expect(scroller.style.getPropertyValue('--data-table-head')).toBe('40px');

		headHeight = 64;
		const head = callbacks.find(({ el }) => el.tagName === 'THEAD');
		expect(head).toBeDefined();
		head!.cb([], {} as ResizeObserver);
		expect(scroller.style.getPropertyValue('--data-table-head')).toBe('64px');

		unmount(component);
		component = undefined;
		expect(scroller.style.getPropertyValue('--data-table-head')).toBe('');
	});
});

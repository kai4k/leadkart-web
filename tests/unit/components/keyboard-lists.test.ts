/**
 * Keyboard-first (W3 lists spec §5, 3.17): the keys of a list, a record and a form, one registry for the sheet.
 * Keys never fire inside a text field, except Ctrl/Cmd+Enter and Escape.
 */
import { type ComponentProps, createRawSnippet, flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ListHost from './keyboard-list-host.svelte';
import DetailPane from '#lib/components/layout/DetailPane.svelte';
import LineItemsEditor from '#lib/components/form/LineItemsEditor.svelte';
import ShortcutSheet from '#lib/layouts/ShortcutSheet.svelte';
import { SHORTCUTS } from '#lib/config/shortcuts.ts';
import type { ShortcutRegistry } from '#lib/hooks/use-shortcuts.svelte.ts';
import ShortcutsHost from './shortcuts-host.svelte';
import { get } from 'svelte/store';
import { _ } from 'svelte-i18n';
import { reactiveProps } from '../helpers/reactive-props.svelte.ts';
import { shown } from '../helpers/wait.ts';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target?.remove();
	document.body.innerHTML = '';
});

const press = (el: Element, key: string, init: KeyboardEventInit = {}) => {
	const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
	el.dispatchEvent(e);
	flushSync();
	return e;
};

function renderList() {
	target = document.body.appendChild(document.createElement('div'));
	const onOpen = vi.fn();
	const onNew = vi.fn();
	let selection!: { isSelected: (id: string) => boolean };
	component = mount(ListHost, {
		target,
		props: {
			items: [
				{ id: 'a', name: 'Mahesh Agarwal' },
				{ id: 'b', name: 'Sunita Jain' },
				{ id: 'c', name: 'Ravi Nair' }
			],
			onOpen,
			onNew,
			expose: (s: typeof selection) => (selection = s)
		}
	});
	flushSync();
	const rows = () => [...target.querySelectorAll<HTMLElement>('[data-slot="list-row"] > button')];
	return { onOpen, onNew, rows, selection: () => selection };
}

describe('ListPane keys', () => {
	it('ListPane: j/k move focus, Enter opens, x toggles', () => {
		const { rows, onOpen, selection } = renderList();
		rows()[0]!.focus();
		press(document.activeElement!, 'j');
		expect(document.activeElement).toBe(rows()[1]);
		press(document.activeElement!, 'ArrowDown');
		expect(document.activeElement).toBe(rows()[2]);
		press(document.activeElement!, 'k');
		expect(document.activeElement).toBe(rows()[1]);
		press(document.activeElement!, 'ArrowUp');
		expect(document.activeElement).toBe(rows()[0]);
		// Enter on a button activates it: the browser's own (jsdom does not), the row is a native button
		rows()[0]!.click();
		expect(onOpen).toHaveBeenCalledWith('a');
		press(document.activeElement!, 'x');
		expect(selection().isSelected('a')).toBe(true);
		press(document.activeElement!, 'x');
		expect(selection().isSelected('a')).toBe(false);
	});

	it('ListPane rows rove: one row is the tab stop, and it follows j / k and focus', () => {
		const { rows, selection } = renderList();
		const stops = () => rows().map((r) => r.getAttribute('tabindex'));
		expect(stops()).toEqual(['0', '-1', '-1']);
		// the checkbox of a row is not a tab stop of its own: x or Space on the row picks it
		expect(
			[...target.querySelectorAll('[data-slot="list-row"] [role="checkbox"]')].map((c) =>
				c.getAttribute('tabindex')
			)
		).toEqual(['-1', '-1', '-1']);
		rows()[0]!.focus();
		press(document.activeElement!, 'j');
		expect(stops()).toEqual(['-1', '0', '-1']);
		// a click (or Tab) that lands on a row makes it the stop
		rows()[2]!.focus();
		rows()[2]!.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
		flushSync();
		expect(stops()).toEqual(['-1', '-1', '0']);
		press(document.activeElement!, 'Home');
		expect(document.activeElement).toBe(rows()[0]);
		press(document.activeElement!, 'End');
		expect(document.activeElement).toBe(rows()[2]);
		press(document.activeElement!, 'x');
		expect(selection().isSelected('c')).toBe(true);
	});

	it('slash focuses search', () => {
		renderList();
		const outside = target.querySelector<HTMLElement>('[data-testid="outside"]')!;
		outside.focus();
		const e = press(outside, '/');
		expect(e.defaultPrevented).toBe(true);
		expect(document.activeElement).toBe(target.querySelector('input[type="search"]'));
		// typing a slash in the box is a slash
		const typed = press(document.activeElement!, '/');
		expect(typed.defaultPrevented).toBe(false);
	});
});

describe('DetailPane keys', () => {
	it('the registry offers only the record keys a pane answers: call, WhatsApp, log a call and edit', () => {
		expect(SHORTCUTS.filter((s) => s.where === 'record').map((s) => s.id)).toEqual([
			'record-c',
			'record-w',
			'record-l',
			'record-e'
		]);
	});

	const text = (html: string) => createRawSnippet(() => ({ render: () => html }));

	it('DetailPane record keys do not fire while typing', () => {
		const log = vi.fn();
		const edit = vi.fn();
		target = document.body.appendChild(document.createElement('div'));
		component = mount(DetailPane, {
			target,
			props: {
				title: text('<span>Sunrise Pharma</span>'),
				children: text('<div><button type="button">Act</button><input aria-label="Note" /></div>'),
				keys: { l: log, e: edit }
			}
		});
		flushSync();
		press(target.querySelector('button')!, 'l');
		expect(log).toHaveBeenCalledTimes(1);
		press(target.querySelector('button')!, 'e');
		expect(edit).toHaveBeenCalledTimes(1);
		press(target.querySelector('input')!, 'l');
		expect(log).toHaveBeenCalledTimes(1);
		// a modifier is the browser's
		press(target.querySelector('button')!, 'l', { ctrlKey: true });
		expect(log).toHaveBeenCalledTimes(1);
	});
});

describe('single-key shortcuts off (WCAG 2.1.4)', () => {
	afterEach(() => document.documentElement.removeAttribute('data-shortcuts'));

	it('a record key and / do nothing; the focused list still walks', () => {
		document.documentElement.setAttribute('data-shortcuts', 'off');
		const { rows } = renderList();
		const outside = target.querySelector<HTMLElement>('[data-testid="outside"]')!;
		outside.focus();
		expect(press(outside, '/').defaultPrevented).toBe(false);
		expect(document.activeElement).toBe(outside);
		// j / k act only on the focused list (a focus-scoped key, which 2.1.4 allows)
		rows()[0]!.focus();
		press(document.activeElement!, 'j');
		expect(document.activeElement).toBe(rows()[1]);
		unmount(component!);
		component = undefined;

		const edit = vi.fn();
		const text = (html: string) => createRawSnippet(() => ({ render: () => html }));
		component = mount(DetailPane, {
			target,
			props: {
				title: text('<span>Sunrise Pharma</span>'),
				children: text('<div><button type="button">Act</button></div>'),
				keys: { e: edit }
			}
		});
		flushSync();
		press(target.querySelector('button')!, 'e');
		expect(edit).not.toHaveBeenCalled();
	});
});

describe('form keys', () => {
	it('FormSheet submits on Ctrl+Enter', async () => {
		const { default: Host } = await import('../stubs/FormSurfaceHost.svelte');
		const onSubmit = vi.fn().mockResolvedValue(undefined);
		target = document.body.appendChild(document.createElement('div'));
		component = mount(Host, {
			target,
			props: reactiveProps({
				surface: 'sheet' as const,
				open: true,
				seed: 'Asha',
				onSubmit,
				onOpenChange: vi.fn()
			})
		});
		flushSync();
		const input = await shown<HTMLInputElement>('input[name="name"]');
		press(input, 'Enter', { ctrlKey: true });
		await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledWith({ name: 'Asha' }));
	});

	it('LineItemsEditor Enter walks cells and adds a line', () => {
		const lines = [
			{ label: 'Paracip 500', qty: 1, rate: 10 },
			{ label: 'Amoxy 250', qty: 2, rate: 20 }
		];
		const adder = createRawSnippet(() => ({
			render: () => '<div><input aria-label="Add a medicine" data-testid="adder" /></div>'
		}));
		target = document.body.appendChild(document.createElement('div'));
		component = mount(LineItemsEditor<{ label: string; qty: number; rate: number }>, {
			target,
			props: reactiveProps({
				lines,
				columns: [
					{ key: 'qty', label: 'Quantity', kind: 'integer' },
					{ key: 'rate', label: 'Rate', kind: 'money' }
				],
				label: 'Order lines',
				title: (l: { label: string }) => l.label,
				adder
			})
		});
		flushSync();
		const cells = [...target.querySelectorAll<HTMLInputElement>('[data-part="line-fields"] input')];
		expect(cells).toHaveLength(4);
		cells[0]!.focus();
		for (let i = 1; i < cells.length; i++) {
			const e = press(document.activeElement!, 'Enter');
			expect(e.defaultPrevented).toBe(true);
			expect(document.activeElement).toBe(cells[i]);
		}
		// the last cell of the last line: on to what adds a line
		press(document.activeElement!, 'Enter');
		expect(document.activeElement).toBe(target.querySelector('[data-testid="adder"]'));
	});
});

describe('the shortcut registry', () => {
	let hostProps: ComponentProps<typeof ShortcutsHost>;
	function host(
		child?: ComponentProps<typeof ShortcutsHost>['child'],
		props: Record<string, unknown> = {}
	) {
		target = document.body.appendChild(document.createElement('div'));
		let registry!: ShortcutRegistry;
		hostProps = reactiveProps({
			child,
			props,
			shown: true,
			expose: (r: ShortcutRegistry) => (registry = r)
		});
		component = mount(ShortcutsHost, { target, props: hostProps });
		flushSync();
		return registry;
	}
	const ids = (r: ShortcutRegistry) => r.live.map((s) => s.id);

	it('ShortcutSheet lists only the shortcuts the page registered', async () => {
		const registry = host(ShortcutSheet, { open: true, apps: [] });
		const off = registry.add(['search', 'record-e']);
		flushSync();
		const dialog = await shown('[role="dialog"]');
		expect(dialog.textContent).toContain('Search');
		expect(dialog.textContent).toContain('In a record');
		expect(dialog.textContent).toContain('Edit');
		// nothing on this page answers a list key: the sheet does not offer them
		expect(dialog.textContent).not.toContain('In a list');
		off();
		flushSync();
		expect(dialog.textContent).not.toContain('In a record');
	});

	it('a record registers the keys it answers, while it is mounted', () => {
		const text = (html: string) => createRawSnippet(() => ({ render: () => html }));
		const registry = host(DetailPane, {
			title: text('<span>Sunrise Pharma</span>'),
			children: text('<div></div>'),
			keys: { l: () => {}, e: () => {} }
		});
		expect(ids(registry)).toEqual(['record-l', 'record-e']);
		hostProps.shown = false;
		flushSync();
		expect(ids(registry)).toEqual([]);
	});

	it('a list registers its keys, x only when its rows can be picked', () => {
		const registry = host(ListHost, {
			items: [{ id: 'a', name: 'Mahesh Agarwal' }],
			onOpen: () => {},
			onNew: () => {},
			expose: () => {}
		});
		expect(ids(registry)).toEqual([
			'list-next',
			'list-prev',
			'list-ends',
			'list-open',
			'list-select',
			'list-search'
		]);
	});

	describe("LineItemsEditor Enter that is not the editor's", () => {
		function mountEditor() {
			target = document.body.appendChild(document.createElement('div'));
			component = mount(LineItemsEditor<{ label: string; qty: number; rate: number }>, {
				target,
				props: reactiveProps({
					lines: [{ label: 'Paracip 500', qty: 1, rate: 10 }],
					columns: [
						{ key: 'qty', label: 'Quantity', kind: 'integer' },
						{ key: 'rate', label: 'Rate', kind: 'money' }
					],
					label: 'Order lines',
					title: (l: { label: string }) => l.label
				})
			});
			flushSync();
			const cells = [
				...target.querySelectorAll<HTMLInputElement>('[data-part="line-fields"] input')
			];
			cells[0]!.focus();
			return cells;
		}

		it('is ignored while composing (IME): the key confirms the composition', () => {
			const cells = mountEditor();
			const e = press(cells[0]!, 'Enter', { isComposing: true });
			expect(e.defaultPrevented).toBe(false);
			expect(document.activeElement).toBe(cells[0]);
		});

		it('is ignored when a field already used the key (a combobox choosing an option)', () => {
			const cells = mountEditor();
			cells[0]!.addEventListener('keydown', (e) => e.preventDefault());
			press(cells[0]!, 'Enter');
			expect(document.activeElement).toBe(cells[0]);
		});
	});

	it.each(['sheet', 'dialog'] as const)(
		'a %s registers its form keys only while open',
		async (surface) => {
			const { default: Host } = await import('../stubs/FormSurfaceHost.svelte');
			const registry = host(Host, {
				surface,
				open: false,
				onSubmit: vi.fn(),
				onOpenChange: vi.fn()
			});
			expect(ids(registry)).toEqual([]);
			hostProps.props = { surface, open: true, onSubmit: vi.fn(), onOpenChange: vi.fn() };
			flushSync();
			expect(ids(registry)).toEqual(['form-save', 'form-close']);
		}
	);

	it('the line editor says what Enter does after the last field', () => {
		const line = SHORTCUTS.find((s) => s.id === 'line-next')!;
		expect(get(_)(line.label)).toBe('Next field of a line; after the last field, go to Add a line');
	});
});

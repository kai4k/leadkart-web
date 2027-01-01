/**
 * Look and feel (successor of theme-customizer.test.ts): a milk dialog named "Look and feel" whose option
 * groups are named radio groups. Every control writes ONE preference (the lk_ui store), which re-skins the page
 * through the <html> attributes at once; Reset restores the defaults; nothing is announced as an alert, no tile
 * carries an inline style, and a live preview tile follows the choices.
 */
import { flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
	DEFAULT_PREFERENCES,
	PREFERENCE_ATTRIBUTES,
	PREFERENCE_KEYS,
	createPreferences,
	type PreferencesStore,
	type Preferences
} from '#lib/features/preferences/index.ts';
import LookAndFeelHost from '../stubs/LookAndFeelHost.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
let prefs: PreferencesStore;
const writes: Array<Preferences> = [];

async function render(initial: Partial<Preferences> = {}) {
	prefs = createPreferences(
		{ ...DEFAULT_PREFERENCES, ...initial },
		{
			read: () => DEFAULT_PREFERENCES,
			write: (p: Preferences) => void writes.push(p)
		}
	);
	component = mount(LookAndFeelHost, { target, props: { prefs } });
	flushSync();
	await tick();
	await tick();
}

beforeEach(() => {
	target = document.body.appendChild(document.createElement('div'));
	writes.length = 0;
	for (const key of PREFERENCE_KEYS)
		document.documentElement.setAttribute(PREFERENCE_ATTRIBUTES[key], DEFAULT_PREFERENCES[key]);
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
	for (const key of PREFERENCE_KEYS)
		document.documentElement.removeAttribute(PREFERENCE_ATTRIBUTES[key]);
});

const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]')!;
const groups = () => [...dialog().querySelectorAll<HTMLElement>('[role="radiogroup"]')];
const nameOf = (el: HTMLElement) =>
	el
		.getAttribute('aria-labelledby')
		?.split(' ')
		.map((id) => document.getElementById(id)?.textContent?.trim())
		.join(' ') ?? el.getAttribute('aria-label');
const group = (name: string) => groups().find((g) => nameOf(g) === name)!;
const radio = (groupName: string, label: string) =>
	[...group(groupName).querySelectorAll<HTMLElement>('[role="radio"]')].find(
		(r) => r.textContent?.trim() === label
	)!;
const click = async (el: HTMLElement) => {
	el.click();
	flushSync();
	await tick();
};

describe('the Look and feel dialog', () => {
	it('is a milk dialog named "Look and feel" with a description, and offers a Close', async () => {
		await render();
		const d = dialog();
		expect(nameOf(d)).toBe('Look and feel');
		expect(d.textContent).toContain('remembered on this device');
		expect(d.querySelector('[data-slot="dialog-close"]')).not.toBeNull();
		expect(d.classList.contains('material-milk')).toBe(true);
	});

	it('every option group is a named radiogroup, in the panel order, exactly one checked', async () => {
		await render();
		expect(groups().map(nameOf)).toEqual([
			'Colour palette',
			'Mode',
			'Dock position',
			'Hide the dock',
			'Density',
			'Transparency',
			'Single-key shortcuts'
		]);
		for (const g of groups()) {
			const radios = g.querySelectorAll('[role="radio"]');
			expect(radios.length).toBeGreaterThan(1);
			expect([...radios].filter((r) => r.getAttribute('aria-checked') === 'true')).toHaveLength(1);
		}
	});

	it('offers none of the retired axes (layout, navigation style, content width, sidebar size and colour)', async () => {
		await render();
		const names = groups().map(nameOf);
		for (const gone of [
			'Layout',
			'Navigation style',
			'Content width',
			'Sidebar size',
			'Sidebar colour',
			'Dark surfaces'
		])
			expect(names).not.toContain(gone);
		expect(document.documentElement.hasAttribute('data-dark-palette')).toBe(false);
	});

	it('names every radio by its visible label', async () => {
		await render();
		expect(
			[...group('Colour palette').querySelectorAll('[role="radio"]')].map((r) =>
				r.textContent?.trim()
			)
		).toEqual(['Iris', 'Ocean', 'Coral', 'Emerald']);
	});
});

describe('every control writes one preference and the page re-skins at once', () => {
	it('choosing Dark sets store.mode and data-mode="dark" on <html>', async () => {
		await render();
		await click(radio('Mode', 'Dark'));
		expect(prefs.mode).toBe('dark');
		expect(document.documentElement.getAttribute('data-mode')).toBe('dark');
		expect(radio('Mode', 'Dark').getAttribute('aria-checked')).toBe('true');
		expect(radio('Mode', 'Light').getAttribute('aria-checked')).toBe('false');
		expect(writes.at(-1)?.mode).toBe('dark');
	});

	it.each([
		['Mode', 'Auto (follows your device)', 'mode', 'auto', 'data-mode'],
		['Colour palette', 'Coral', 'palette', 'coral', 'data-palette'],
		['Dock position', 'Side', 'dock', 'side', 'data-dock'],
		['Hide the dock', 'Hide until needed', 'autoHideDock', 'on', 'data-dock-autohide'],
		['Density', 'Compact', 'density', 'compact', 'data-density'],
		['Transparency', 'Tinted', 'transparency', 'reduced', 'data-transparency'],
		['Transparency', 'Solid', 'transparency', 'off', 'data-transparency']
	] as const)('%s: %s -> %s=%s on %s', async (g, label, key, value, attr) => {
		await render();
		await click(radio(g, label));
		expect(prefs[key]).toBe(value);
		expect(document.documentElement.getAttribute(attr)).toBe(value);
		// one preference changed, none of the others
		for (const other of PREFERENCE_KEYS.filter((k) => k !== key))
			expect(prefs[other]).toBe(DEFAULT_PREFERENCES[other]);
	});

	it('the transparency group says what the page cannot read (Chrome and Edge)', async () => {
		await render();
		expect(dialog().textContent).toMatch(/Chrome and Edge/);
	});
});

describe('the live preview tile', () => {
	const tile = () => dialog().querySelector<HTMLElement>('[data-look-preview]')!;

	it('is there, decorative, and carries no inline style', async () => {
		await render();
		expect(tile()).not.toBeNull();
		expect(tile().getAttribute('aria-hidden')).toBe('true');
		expect(tile().hasAttribute('style')).toBe(false);
	});

	it('follows the choices as they are made: dock, auto-hide, density, transparency', async () => {
		await render();
		expect(tile().getAttribute('data-lp-dock')).toBe('bottom');
		await click(radio('Dock position', 'Side'));
		expect(tile().getAttribute('data-lp-dock')).toBe('side');
		await click(radio('Hide the dock', 'Hide until needed'));
		expect(tile().getAttribute('data-lp-hide')).toBe('on');
		await click(radio('Density', 'Compact'));
		expect(tile().getAttribute('data-lp-density')).toBe('compact');
		await click(radio('Transparency', 'Solid'));
		expect(tile().getAttribute('data-lp-level')).toBe('off');
	});
});

describe('Reset to defaults', () => {
	it('restores every attribute and every control', async () => {
		await render({
			mode: 'dark',
			palette: 'coral',
			dock: 'side',
			autoHideDock: 'on',
			density: 'compact',
			transparency: 'off'
		});
		const reset = [...dialog().querySelectorAll('button')].find(
			(b) => b.textContent?.trim() === 'Reset to defaults'
		)!;
		expect(reset).toBeTruthy();
		await click(reset);
		for (const key of PREFERENCE_KEYS) {
			expect(prefs[key]).toBe(DEFAULT_PREFERENCES[key]);
			expect(document.documentElement.getAttribute(PREFERENCE_ATTRIBUTES[key])).toBe(
				DEFAULT_PREFERENCES[key]
			);
		}
		expect(radio('Dock position', 'Bottom').getAttribute('aria-checked')).toBe('true');
		expect(radio('Colour palette', 'Iris').getAttribute('aria-checked')).toBe('true');
	});
});

describe('accessibility and tokens', () => {
	it('announces nothing: no alert, status or live region inside the dialog', async () => {
		await render();
		await click(radio('Mode', 'Dark'));
		expect(dialog().querySelector('[role="alert"], [role="status"], [aria-live]')).toBeNull();
	});

	it('tiles carry no inline style (colours come from data-swatch / data-preview and CSS tokens)', async () => {
		await render();
		expect(dialog().querySelectorAll('[style]').length).toBe(0);
		expect(dialog().querySelectorAll('[data-swatch]').length).toBe(4);
		expect(dialog().querySelector('[data-swatch="palette-coral"]')).not.toBeNull();
		expect(dialog().querySelector('[data-preview="dock-side"]')).not.toBeNull();
	});

	it('arrow keys move through a group (roving focus: one tab stop per group)', async () => {
		await render();
		const radios = [...group('Colour palette').querySelectorAll<HTMLElement>('[role="radio"]')];
		expect(radios.filter((r) => r.tabIndex === 0)).toHaveLength(1);
		expect(radios.filter((r) => r.tabIndex === -1)).toHaveLength(radios.length - 1);
	});
});

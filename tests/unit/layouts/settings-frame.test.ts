/**
 * SettingsFrame: the one working sheet of a settings area. The sections are the frame's nav, the open section is
 * its pane, and the sheet fills the screen (`data-app-fit`) so each pane scrolls inside itself.
 */
import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('$app/state', () => ({
	page: { url: new URL('http://localhost/settings/account/security') }
}));

import SettingsFrame from '#lib/layouts/SettingsFrame.svelte';

const items = [
	{ href: '/settings/account/profile', label: 'Profile' },
	{ href: '/settings/account/security', label: 'Security' },
	{ href: '/settings/account/sessions', label: 'Sessions' }
];

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

beforeEach(() => {
	// jsdom has no ResizeObserver; the frame measures itself with one
	vi.stubGlobal(
		'ResizeObserver',
		class {
			observe() {}
			disconnect() {}
		}
	);
	target = document.body.appendChild(document.createElement('div'));
	component = mount(SettingsFrame, {
		target,
		props: {
			items,
			label: 'Account settings sections',
			title: 'Priya Nair',
			crumbs: [{ label: 'Settings' }, { href: '/settings/account', label: 'Account' }],
			children: createRawSnippet(() => ({ render: () => '<p>Change password</p>' }))
		}
	});
	flushSync();
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
	vi.unstubAllGlobals();
});

describe('SettingsFrame', () => {
	it('heads the area: the one h1, and the trail ends at the open section (one derivation for every area)', () => {
		expect([...target.querySelectorAll('h1')].map((h) => h.textContent?.trim())).toEqual([
			'Priya Nair'
		]);
		const trail = [...target.querySelectorAll('[data-page-heading] nav li')].map((li) =>
			li.textContent?.trim()
		);
		expect(trail).toEqual(['Settings', 'Account', 'Security']);
	});

	it('is one screen-fitting sheet', () => {
		expect(target.querySelector('[data-app-fit] [data-slot="app-frame"]')).not.toBeNull();
	});

	it('puts the sections in the nav region, named by its label, the current one marked', () => {
		const nav = target.querySelector('[data-region="nav"] nav');
		expect(nav?.getAttribute('aria-label')).toBe('Account settings sections');
		expect([...nav!.querySelectorAll('a')].map((a) => a.textContent?.trim())).toEqual([
			'Profile',
			'Security',
			'Sessions'
		]);
		expect(nav!.querySelector('[aria-current="page"]')?.textContent?.trim()).toBe('Security');
	});

	it('puts the open section in the pane beside it', () => {
		expect(target.querySelector('[data-region="list"]')?.textContent).toContain('Change password');
		expect(target.querySelector('[data-region="nav"]')?.textContent).not.toContain(
			'Change password'
		);
	});
});

describe('SettingsFrame actions', () => {
	it("puts the area's actions in its page header", () => {
		if (component) unmount(component);
		component = mount(SettingsFrame, {
			target,
			props: {
				items,
				label: 'Company settings sections',
				title: 'Acme',
				crumbs: [{ label: 'Settings' }],
				actions: createRawSnippet(() => ({
					render: () => '<a href="/settings/import">Import a workbook</a>'
				})),
				children: createRawSnippet(() => ({ render: () => '<p>Profile</p>' }))
			}
		});
		flushSync();
		const link = target.querySelector('[data-page-heading] a[href="/settings/import"]');
		expect(link?.textContent).toBe('Import a workbook');
	});
});

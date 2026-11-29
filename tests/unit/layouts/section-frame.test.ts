/**
 * SectionFrame: an area's sections on one working sheet. The area's nav is the frame's nav pane, the open section
 * its one pane, and the sheet fills the screen (`data-app-fit`) so the pane scrolls inside itself. Page headers in
 * a section are section titles (h2), never a second h1. SettingsFrame and the company scope tree draw it.
 */
import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('$app/state', () => ({
	page: { url: new URL('http://localhost/operator/scope/profile') }
}));

import SectionFrame from '#lib/layouts/SectionFrame.svelte';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

beforeEach(() => {
	vi.stubGlobal(
		'ResizeObserver',
		class {
			observe() {}
			disconnect() {}
		}
	);
	target = document.body.appendChild(document.createElement('div'));
	component = mount(SectionFrame, {
		target,
		props: {
			nav: createRawSnippet(() => ({
				render: () => '<nav aria-label="Tenant sections"><a href="/x">Profile</a></nav>'
			})),
			children: createRawSnippet(() => ({ render: () => '<p>GSTIN</p>' }))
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

describe('SectionFrame', () => {
	it('is one screen-fitting sheet', () => {
		expect(target.querySelector('[data-app-fit] [data-slot="app-frame"]')).not.toBeNull();
	});

	it('puts the nav in the frame nav pane and the open section in the pane beside it', () => {
		expect(target.querySelector('[data-region="nav"] nav')?.getAttribute('aria-label')).toBe(
			'Tenant sections'
		);
		expect(target.querySelector('[data-region="list"]')?.textContent).toContain('GSTIN');
		expect(target.querySelector('[data-region="detail"]')).toBeNull();
	});
});

/**
 * The shell's headless look sync: it reads the person's saved look when the shell opens, and stays off the
 * server for an impersonation session (Go refuses the resource for that token; the cookie alone keeps the look).
 */
import { flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const pageData = vi.hoisted(() => ({ capabilities: {} as Record<string, unknown> }));
vi.mock('$app/state', () => ({
	page: { url: new URL('http://localhost/dashboard'), data: pageData }
}));

import {
	DEFAULT_PREFERENCES,
	createPreferences,
	type Preferences
} from '#lib/features/preferences/index.ts';
import PreferencesSyncHost from '../stubs/PreferencesSyncHost.svelte';

const SERVER = {
	palette: 'ocean',
	mode: 'dark',
	dock: 'side',
	auto_hide_dock: true,
	density: 'compact',
	transparency: 'reduced'
};

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
let fetchMock: ReturnType<typeof vi.fn>;
const writes: Preferences[] = [];

async function render() {
	const prefs = createPreferences(DEFAULT_PREFERENCES, {
		read: () => DEFAULT_PREFERENCES,
		write: (p: Preferences) => void writes.push(p)
	});
	component = mount(PreferencesSyncHost, { target, props: { prefs } });
	flushSync();
	await tick();
	await new Promise((r) => setTimeout(r, 0));
	await tick();
	return prefs;
}

beforeEach(() => {
	target = document.body.appendChild(document.createElement('div'));
	writes.length = 0;
	pageData.capabilities = {};
	fetchMock = vi.fn().mockResolvedValue(
		new Response(JSON.stringify(SERVER), {
			status: 200,
			headers: { 'content-type': 'application/json' }
		})
	);
	vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	vi.unstubAllGlobals();
});

describe('PreferencesSync', () => {
	it("on mount reads the saved look and applies it when it differs from the cookie's", async () => {
		const prefs = await render();
		expect(String(fetchMock.mock.calls[0]![0])).toBe('/api/v1/auth/me/preferences');
		expect(prefs.palette).toBe('ocean');
		expect(prefs.autoHideDock).toBe('on');
		expect(writes.at(-1)?.palette).toBe('ocean');
	});

	it('during an impersonation session it never asks the server', async () => {
		pageData.capabilities = { impersonation: { session_id: 's1', tenant_display_name: 'Acme' } };
		const prefs = await render();
		expect(fetchMock).not.toHaveBeenCalled();
		expect(prefs.all).toEqual(DEFAULT_PREFERENCES);
	});
});

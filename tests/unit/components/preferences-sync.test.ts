/**
 * The shell's headless look sync through its real `$effect` wiring: it reads the person's saved look when
 * the shell opens, saves the panel's changes (debounced), and stays off the server while there is no
 * server copy (an impersonation session, or a password change pending).
 */
import { flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

const pageData = vi.hoisted(() => ({ capabilities: {} as Record<string, unknown> }));
vi.mock('$app/state', () => ({
	page: { url: new URL('http://localhost/home'), data: pageData }
}));

import {
	DEFAULT_PREFERENCES,
	createPreferences,
	type Preferences
} from '#lib/features/preferences/index.ts';
import { toast } from '#lib/components/ui/index.ts';
import PreferencesSyncHost from '../stubs/PreferencesSyncHost.svelte';

const SAVED = {
	palette: 'ocean',
	mode: 'dark',
	dock: 'side',
	auto_hide_dock: true,
	density: 'compact',
	transparency: 'reduced',
	shortcuts: true,
	updated_at: '2026-11-20T10:00:00Z'
};
const NEVER_SAVED = {
	palette: 'iris',
	mode: 'light',
	dock: 'bottom',
	auto_hide_dock: false,
	density: 'comfortable',
	transparency: 'glass',
	shortcuts: true,
	updated_at: null
};

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;
let fetchMock: Mock<(url: string, init?: RequestInit) => Promise<Response>>;
/** Resolves the next GET; null = answer at once with `getBody`. */
let getBody: unknown = SAVED;
let holdGet: ((r: Response) => void) | null = null;
const writes: Preferences[] = [];

const json = (body: unknown) =>
	new Response(JSON.stringify(body), {
		status: 200,
		headers: { 'content-type': 'application/json' }
	});

async function settle() {
	for (let i = 0; i < 4; i++) {
		flushSync();
		await tick();
		await vi.advanceTimersByTimeAsync(0);
	}
}

function render(opts: { serverCopy?: boolean; cookie?: Preferences; holdFirstGet?: boolean } = {}) {
	const cookie = opts.cookie ?? DEFAULT_PREFERENCES;
	// as the real cookie: what is read back is what was last written
	let jar = cookie;
	const prefs = createPreferences(cookie, {
		read: () => jar,
		write: (p: Preferences) => {
			jar = p;
			writes.push(p);
		}
	});
	if (opts.holdFirstGet)
		fetchMock.mockImplementationOnce(
			() =>
				new Promise<Response>((r) => {
					holdGet = r;
				})
		);
	component = mount(PreferencesSyncHost, {
		target,
		props: { prefs, serverCopy: opts.serverCopy ?? true }
	});
	return prefs;
}

const puts = () =>
	fetchMock.mock.calls.filter(([, init]) => (init as RequestInit)?.method === 'PUT');

beforeEach(() => {
	vi.useFakeTimers();
	target = document.body.appendChild(document.createElement('div'));
	writes.length = 0;
	getBody = SAVED;
	holdGet = null;
	pageData.capabilities = {};
	fetchMock = vi.fn((_url: string, init?: RequestInit) =>
		Promise.resolve(
			init?.method === 'PUT'
				? json({ ...JSON.parse(String(init.body)), updated_at: '2026-11-21T10:00:00Z' })
				: json(getBody)
		)
	);
	vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

describe('PreferencesSync', () => {
	it("on mount reads the saved look and applies it when it differs from the cookie's", async () => {
		const prefs = render();
		await settle();
		expect(String(fetchMock.mock.calls[0]![0])).toBe('/api/v1/auth/me/preferences');
		expect(prefs.palette).toBe('ocean');
		expect(prefs.autoHideDock).toBe('on');
		expect(writes.at(-1)?.palette).toBe('ocean');
		await vi.advanceTimersByTimeAsync(2000);
		expect(puts()).toHaveLength(0);
	});

	it('a change in the panel is saved once after the debounce, through the effect wiring', async () => {
		const prefs = render();
		await settle();
		prefs.set({ mode: 'auto' });
		flushSync();
		await vi.advanceTimersByTimeAsync(2000);
		expect(puts()).toHaveLength(1);
		expect(JSON.parse(String((puts()[0]![1] as RequestInit).body))).toMatchObject({
			mode: 'auto',
			palette: 'ocean'
		});
	});

	it('a change made while the first read is in flight is saved, with nobody calling anything by hand', async () => {
		const prefs = render({ holdFirstGet: true });
		await settle();
		prefs.set({ density: 'compact' });
		flushSync();
		await vi.advanceTimersByTimeAsync(1000); // the effect ran with no baseline yet: nothing sent
		expect(puts()).toHaveLength(0);
		holdGet!(json(NEVER_SAVED));
		await settle();
		await vi.advanceTimersByTimeAsync(2000);
		expect(prefs.density).toBe('compact');
		expect(puts()).toHaveLength(1);
		expect(JSON.parse(String((puts()[0]![1] as RequestInit).body)).density).toBe('compact');
	});

	it('never saved + a customised cookie: the cookie look is saved, the server defaults are not applied', async () => {
		getBody = NEVER_SAVED;
		const cookie: Preferences = { ...DEFAULT_PREFERENCES, palette: 'coral' };
		const prefs = render({ cookie });
		await settle();
		await vi.advanceTimersByTimeAsync(2000);
		expect(prefs.palette).toBe('coral');
		expect(puts()).toHaveLength(1);
	});

	it('a PUT that failed is saved by the next load of the tab, which reads nothing (RR-M1)', async () => {
		window.sessionStorage.clear();
		pageData.capabilities = { person_id: 'p1' };
		const ok = fetchMock.getMockImplementation()!;
		fetchMock.mockImplementation((url, init) =>
			init?.method === 'PUT' ? Promise.resolve(new Response('{}', { status: 500 })) : ok(url, init)
		);
		const prefs = render();
		await settle();
		prefs.set({ mode: 'auto' });
		flushSync();
		await vi.advanceTimersByTimeAsync(2000);
		expect(puts()).toHaveLength(1);
		unmount(component!);

		// the next page load: the cookie has the change, Go does not
		fetchMock.mockClear();
		fetchMock.mockImplementation(ok);
		const cookie: Preferences = { ...prefs.all };
		render({ cookie });
		await settle();
		await vi.advanceTimersByTimeAsync(2000);
		expect(
			fetchMock.mock.calls.filter(([, init]) => !init?.method || init.method === 'GET')
		).toHaveLength(0);
		expect(puts()).toHaveLength(1);
		expect(JSON.parse(String((puts()[0]![1] as RequestInit).body)).mode).toBe('auto');
		window.sessionStorage.clear();
	});

	it('during an impersonation session (no server copy) it never asks the server', async () => {
		const prefs = render({ serverCopy: false });
		await settle();
		prefs.set({ mode: 'dark' });
		flushSync();
		await vi.advanceTimersByTimeAsync(2000);
		expect(fetchMock).not.toHaveBeenCalled();
		expect(prefs.mode).toBe('dark');
	});

	it('a look that could not be read is read again before a change is saved over it', async () => {
		fetchMock.mockImplementationOnce(() => Promise.resolve(new Response('{}', { status: 500 })));
		const prefs = render();
		await settle();
		expect(puts()).toHaveLength(0);
		prefs.set({ mode: 'auto' });
		flushSync();
		await settle();
		await vi.advanceTimersByTimeAsync(2000);
		expect(prefs.palette).toBe('ocean');
		expect(prefs.mode).toBe('auto');
		expect(puts()).toHaveLength(1);
		expect(JSON.parse(String((puts()[0]![1] as RequestInit).body))).toMatchObject({
			mode: 'auto',
			palette: 'ocean',
			density: 'compact'
		});
	});

	it('while the saved look stays unreadable nothing is written over it', async () => {
		fetchMock.mockImplementation(() => Promise.resolve(new Response('{}', { status: 500 })));
		const prefs = render();
		await settle();
		prefs.set({ mode: 'auto' });
		flushSync();
		await settle();
		await vi.advanceTimersByTimeAsync(2000);
		expect(prefs.mode).toBe('auto');
		expect(puts()).toHaveLength(0);
	});

	it('a second change while the re-read is in flight keeps the saved look on the untouched axes', async () => {
		fetchMock.mockImplementationOnce(() => Promise.resolve(new Response('{}', { status: 500 })));
		const prefs = render();
		await settle();
		fetchMock.mockImplementationOnce(() => new Promise<Response>((r) => (holdGet = r)));
		prefs.set({ mode: 'auto' });
		flushSync();
		await settle();
		prefs.set({ dock: 'side' });
		flushSync();
		holdGet!(json(SAVED));
		await settle();
		await vi.advanceTimersByTimeAsync(2000);
		expect(puts()).toHaveLength(1);
		expect(JSON.parse(String((puts()[0]![1] as RequestInit).body))).toMatchObject({
			mode: 'auto',
			dock: 'side',
			palette: 'ocean',
			density: 'compact'
		});
	});

	it('a change that cannot be saved because the saved look stays unreadable is said', async () => {
		const said = vi.spyOn(toast, 'error');
		fetchMock.mockImplementation(() => Promise.resolve(new Response('{}', { status: 500 })));
		const prefs = render();
		await settle();
		expect(said).not.toHaveBeenCalled();
		prefs.set({ mode: 'auto' });
		flushSync();
		await settle();
		expect(said).toHaveBeenCalledTimes(1);
	});
});

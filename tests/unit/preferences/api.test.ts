import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	getServerPreferences,
	preferencesFromWire,
	preferencesToWire,
	saveServerPreferences
} from '#lib/features/preferences/api.ts';
import { DEFAULT_PREFERENCES, type Preferences } from '#lib/features/preferences/schema.ts';

afterEach(() => vi.unstubAllGlobals());

/** What Go answers (leadkart-go internal/identity/ports preferences): snake_case, a boolean for the dock. */
const GO_PREFS: ReturnType<typeof preferencesToWire> = {
	palette: 'ocean',
	mode: 'dark',
	dock: 'side',
	auto_hide_dock: true,
	density: 'compact',
	transparency: 'reduced'
};
const WEB_PREFS: Preferences = {
	palette: 'ocean',
	mode: 'dark',
	dock: 'side',
	autoHideDock: 'on',
	density: 'compact',
	transparency: 'reduced'
};

function answer(body: unknown) {
	const fetchMock = vi.fn().mockResolvedValue(
		new Response(JSON.stringify(body), {
			status: 200,
			headers: { 'content-type': 'application/json' }
		})
	);
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}

describe('preferences wire mapping', () => {
	it("autoHideDock 'on'/'off' is Go's auto_hide_dock true/false, both ways", () => {
		expect(preferencesToWire({ ...DEFAULT_PREFERENCES, autoHideDock: 'on' }).auto_hide_dock).toBe(
			true
		);
		expect(preferencesToWire({ ...DEFAULT_PREFERENCES, autoHideDock: 'off' }).auto_hide_dock).toBe(
			false
		);
		expect(preferencesFromWire({ ...GO_PREFS, auto_hide_dock: false }).autoHideDock).toBe('off');
		expect(preferencesFromWire({ ...GO_PREFS, auto_hide_dock: true }).autoHideDock).toBe('on');
	});

	it('every other axis keeps its name and value', () => {
		expect(preferencesFromWire(GO_PREFS)).toEqual(WEB_PREFS);
		expect(preferencesToWire(WEB_PREFS)).toEqual(GO_PREFS);
	});
});

describe('preferences gateway', () => {
	it("GET /auth/me/preferences: parses Go's resource into the store's shape", async () => {
		const fetchMock = answer(GO_PREFS);
		const out = await getServerPreferences();
		expect(String(fetchMock.mock.calls[0]![0])).toBe('/api/v1/auth/me/preferences');
		expect(out).toEqual(WEB_PREFS);
	});

	it('PUT /auth/me/preferences: a full replace, snake_case, then the stored resource back', async () => {
		const fetchMock = answer(GO_PREFS);
		const out = await saveServerPreferences(WEB_PREFS);
		const [url, init] = fetchMock.mock.calls[0]! as [string, RequestInit];
		expect(String(url)).toBe('/api/v1/auth/me/preferences');
		expect(init.method).toBe('PUT');
		expect(JSON.parse(String(init.body))).toEqual(GO_PREFS);
		expect(out).toEqual(WEB_PREFS);
	});
});

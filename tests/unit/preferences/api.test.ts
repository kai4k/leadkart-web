import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	getServerPreferences,
	preferencesFromWire,
	preferencesToWire,
	saveServerPreferences
} from '#lib/features/preferences/api.ts';
import { PreferencesRequest } from '#lib/api/generated/index.ts';
import {
	DEFAULT_PREFERENCES,
	PREFERENCE_VALUES,
	type ServerPreferences
} from '#lib/features/preferences/schema.ts';

afterEach(() => vi.unstubAllGlobals());

/** What Go answers (leadkart-go internal/identity/ports preferences): snake_case, a boolean for the dock. */
const GO_PREFS: ReturnType<typeof preferencesToWire> = {
	palette: 'ocean',
	mode: 'dark',
	dock: 'side',
	auto_hide_dock: true,
	density: 'compact',
	transparency: 'reduced',
	shortcuts: false
};
const WEB_PREFS: ServerPreferences = {
	palette: 'ocean',
	mode: 'dark',
	dock: 'side',
	autoHideDock: 'on',
	density: 'compact',
	transparency: 'reduced',
	shortcuts: 'off'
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
	it("GET /auth/me/preferences: parses Go's resource into the store's shape plus when it was saved", async () => {
		const fetchMock = answer({ ...GO_PREFS, updated_at: '2026-11-20T10:00:00Z' });
		const out = await getServerPreferences();
		expect(String(fetchMock.mock.calls[0]![0])).toBe('/api/v1/auth/me/preferences');
		expect(out).toEqual({ look: WEB_PREFS, savedAt: '2026-11-20T10:00:00Z' });
	});

	it('GET with updated_at null means never saved: savedAt is null', async () => {
		answer({ ...GO_PREFS, updated_at: null });
		expect((await getServerPreferences()).savedAt).toBeNull();
	});

	it('PUT answered 204 (the follow-up read failed after the save): the look that was sent is the baseline', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
		expect(await saveServerPreferences(WEB_PREFS)).toEqual(WEB_PREFS);
	});

	it('PUT /auth/me/preferences: a full replace, snake_case, then the stored look back', async () => {
		const fetchMock = answer({ ...GO_PREFS, updated_at: '2026-11-20T10:00:00Z' });
		const out = await saveServerPreferences(WEB_PREFS);
		const [url, init] = fetchMock.mock.calls[0]! as [string, RequestInit];
		expect(String(url)).toBe('/api/v1/auth/me/preferences');
		expect(init.method).toBe('PUT');
		expect(JSON.parse(String(init.body))).toEqual(GO_PREFS);
		expect(out).toEqual(WEB_PREFS);
	});
});

describe('preferences wire schema is the generated contract', () => {
	it.each(['palette', 'mode', 'dock', 'density', 'transparency'] as const)(
		'PREFERENCE_VALUES.%s equals the generated enum',
		(key) => {
			expect([...PREFERENCE_VALUES[key]]).toEqual([...PreferencesRequest.shape[key].options]);
		}
	);
});

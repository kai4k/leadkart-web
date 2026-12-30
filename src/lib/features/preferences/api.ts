/**
 * Gateway for the person's saved look: `GET` / `PUT /auth/me/preferences` (Go's per-person resource).
 * The device keeps the `lk_ui` cookie as its first-paint source; this is the copy that follows the
 * person to another device.
 *
 * The wire shape is the generated `PreferencesDto`; the mapping lives here and nowhere else: Go is
 * snake_case and keeps the dock's auto-hide as a boolean (`auto_hide_dock`); the store keeps camelCase
 * and `'on' | 'off'`. The single-key shortcuts are a boolean too (`shortcuts`). Every other axis has the same name and values on both sides. PUT is a full
 * replace. GET always answers 200: `updated_at` null means the person never saved a look (what comes
 * with it is Go's defaults, not a choice the person made).
 */
import type { z } from 'zod';
import { api } from '#lib/api/bff-client.ts';
import {
	PreferencesDto,
	type PreferencesRequest
} from '#lib/api/generated/contract/preferences.ts';
import { serverPart, type ServerPreferences } from './schema';

type WirePreferences = z.output<typeof PreferencesRequest>;

const PATH = '/v1/auth/me/preferences';

/** The saved look and when it was saved (null: never). */
export interface SavedLook {
	look: ServerPreferences;
	savedAt: string | null;
}

export function preferencesFromWire(w: WirePreferences): ServerPreferences {
	return {
		palette: w.palette,
		mode: w.mode,
		dock: w.dock,
		autoHideDock: w.auto_hide_dock ? 'on' : 'off',
		density: w.density,
		transparency: w.transparency,
		shortcuts: w.shortcuts ? 'on' : 'off'
	};
}

export function preferencesToWire(p: ServerPreferences): WirePreferences {
	return {
		palette: p.palette,
		mode: p.mode,
		dock: p.dock,
		auto_hide_dock: p.autoHideDock === 'on',
		density: p.density,
		transparency: p.transparency,
		shortcuts: p.shortcuts === 'on'
	};
}

export async function getServerPreferences(signal?: AbortSignal): Promise<SavedLook> {
	const w = await api.get(PATH, PreferencesDto, { signal });
	return { look: preferencesFromWire(w), savedAt: w.updated_at };
}

/**
 * Replaces the saved look with all of Go's axes; answers what was stored. Go answers the GET's body, or 204
 * in the rare case the read after the save failed: the look that was sent is then what it holds.
 */
export async function saveServerPreferences(p: ServerPreferences): Promise<ServerPreferences> {
	const stored = await api.putResource(PATH, preferencesToWire(p), PreferencesDto);
	return stored === null ? serverPart(p) : preferencesFromWire(stored);
}

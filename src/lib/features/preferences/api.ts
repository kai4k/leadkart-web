/**
 * Gateway for the person's saved look: `GET` / `PUT /auth/me/preferences` (Go's per-person resource).
 * The device keeps the `lk_ui` cookie as its first-paint source; this is the copy that follows the
 * person to another device.
 *
 * The wire shape is the generated `PreferencesDto`; the mapping lives here and nowhere else: Go is
 * snake_case and keeps the dock's auto-hide as a boolean (`auto_hide_dock`); the store keeps camelCase
 * and `'on' | 'off'`. Every other axis has the same name and values on both sides. PUT is a full
 * replace. GET always answers 200: `updated_at` null means the person never saved a look (what comes
 * with it is Go's defaults, not a choice the person made).
 */
import { z } from 'zod';
import { api } from '#lib/api/client.ts';
import { PreferencesDto } from '#lib/api/generated/index.ts';
import type { Preferences } from './schema';

// TODO(repin): `updated_at` arrives in the generated PreferencesDto with the next spec pin; then this
// `.extend` goes and `wireSchema` is `PreferencesDto` itself.
const wireSchema = PreferencesDto.extend({
	updated_at: z.string().datetime({ offset: true }).nullable()
});
type WirePreferences = z.output<typeof PreferencesDto>;

const PATH = '/v1/auth/me/preferences';

/** The saved look and when it was saved (null: never). */
export interface SavedLook {
	look: Preferences;
	savedAt: string | null;
}

export function preferencesFromWire(w: WirePreferences): Preferences {
	return {
		palette: w.palette,
		mode: w.mode,
		dock: w.dock,
		autoHideDock: w.auto_hide_dock ? 'on' : 'off',
		density: w.density,
		transparency: w.transparency
	};
}

export function preferencesToWire(p: Preferences): WirePreferences {
	return {
		palette: p.palette,
		mode: p.mode,
		dock: p.dock,
		auto_hide_dock: p.autoHideDock === 'on',
		density: p.density,
		transparency: p.transparency
	};
}

export async function getServerPreferences(signal?: AbortSignal): Promise<SavedLook> {
	const w = await api.get(PATH, wireSchema, { signal });
	return { look: preferencesFromWire(w), savedAt: w.updated_at };
}

/** Replaces the saved look with all six axes; answers what was stored. */
export async function saveServerPreferences(p: Preferences): Promise<Preferences> {
	return preferencesFromWire(await api.putJson(PATH, preferencesToWire(p), wireSchema));
}

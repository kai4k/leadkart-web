/**
 * Gateway for the person's saved look: `GET` / `PUT /auth/me/preferences` (Go's per-person resource).
 * The device keeps the `lk_ui` cookie as its first-paint source; this is the copy that follows the
 * person to another device.
 *
 * The wire mapping lives here and nowhere else: Go is snake_case and keeps the dock's auto-hide as a
 * boolean (`auto_hide_dock`); the store keeps camelCase and `'on' | 'off'`. Every other axis has the
 * same name and values on both sides. PUT is a full replace.
 */
import { z } from 'zod';
import { api } from '#lib/api/client.ts';
import { PREFERENCE_VALUES, type Preferences } from './schema';

const wireSchema = z.object({
	palette: z.enum(PREFERENCE_VALUES.palette),
	mode: z.enum(PREFERENCE_VALUES.mode),
	dock: z.enum(PREFERENCE_VALUES.dock),
	auto_hide_dock: z.boolean(),
	density: z.enum(PREFERENCE_VALUES.density),
	transparency: z.enum(PREFERENCE_VALUES.transparency)
});
type WirePreferences = z.output<typeof wireSchema>;

const PATH = '/v1/auth/me/preferences';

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

export async function getServerPreferences(signal?: AbortSignal): Promise<Preferences> {
	return preferencesFromWire(await api.get(PATH, wireSchema, { signal }));
}

/** Replaces the saved look with all six axes; answers what was stored. */
export async function saveServerPreferences(
	p: Preferences,
	signal?: AbortSignal
): Promise<Preferences> {
	return preferencesFromWire(await api.putJson(PATH, preferencesToWire(p), wireSchema, { signal }));
}

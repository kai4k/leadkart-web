import { z } from 'zod';
import { SINGLE_KEYS_ATTRIBUTE } from '#lib/utils/typing-target.ts';

/**
 * The look axes (Pebble World, spec 5, and the single-key shortcuts of WCAG 2.1.4), one list per axis. This is the only place that knows the
 * legal values: the cookie decoder, the store, the `<html data-*>` writer and the Look and feel panel
 * all read it, so nothing that reaches the document can be anything but a member of these lists.
 */
export const PREFERENCE_VALUES = {
	palette: ['iris', 'ocean', 'coral', 'emerald'],
	mode: ['light', 'dark', 'auto'],
	/** where the one dock sits */
	dock: ['bottom', 'side'],
	autoHideDock: ['off', 'on'],
	density: ['comfortable', 'compact'],
	/** how see-through bars and panels are: glass (the default), reduced ("Tinted"), off ("Solid") */
	transparency: ['glass', 'reduced', 'off'],
	/** the single-key shortcuts (`/`, `n`, `?`, a record's keys, the `g` chords): on, or off for speech input and stray
	 * key presses (WCAG 2.1.4) */
	shortcuts: ['on', 'off']
} as const;

export type PreferenceKey = keyof typeof PREFERENCE_VALUES;
export type Preferences = { [K in PreferenceKey]: (typeof PREFERENCE_VALUES)[K][number] };

export const PREFERENCE_KEYS = Object.keys(PREFERENCE_VALUES) as PreferenceKey[];

export const DEFAULT_PREFERENCES: Readonly<Preferences> = Object.freeze({
	palette: 'iris',
	mode: 'light',
	dock: 'bottom',
	autoHideDock: 'off',
	density: 'comfortable',
	transparency: 'glass',
	shortcuts: 'on'
});

/** The `<html>` attribute each axis is written to. CSS selects on these. */
export const PREFERENCE_ATTRIBUTES: Readonly<Record<PreferenceKey, string>> = Object.freeze({
	palette: 'data-palette',
	mode: 'data-mode',
	dock: 'data-dock',
	autoHideDock: 'data-dock-autohide',
	density: 'data-density',
	transparency: 'data-transparency',
	shortcuts: SINGLE_KEYS_ATTRIBUTE
});

/**
 * The axes Go's preferences resource holds (`PreferencesDto`): the sync reads, compares and saves only these. The
 * single-key shortcuts stay the device's (the `lk_ui` cookie) until Go's contract has a field for them.
 */
export const SERVER_PREFERENCE_KEYS = [
	'palette',
	'mode',
	'dock',
	'autoHideDock',
	'density',
	'transparency'
] as const satisfies readonly PreferenceKey[];

export type ServerPreferences = Pick<Preferences, (typeof SERVER_PREFERENCE_KEYS)[number]>;

/** The part of a look Go holds. */
export function serverPart(p: ServerPreferences): ServerPreferences {
	return Object.fromEntries(SERVER_PREFERENCE_KEYS.map((k) => [k, p[k]])) as ServerPreferences;
}

/** Is `value` a legal value for `key`? The one membership test the store and the codec share. */
export function isPreferenceValue<K extends PreferenceKey>(
	key: K,
	value: unknown
): value is Preferences[K] {
	return (PREFERENCE_VALUES[key] as readonly unknown[]).includes(value);
}

function axis<K extends PreferenceKey>(key: K) {
	return z
		.enum(PREFERENCE_VALUES[key] as readonly [string, ...string[]])
		.catch(DEFAULT_PREFERENCES[key]);
}

/** Every field falls back to its default on its own; a non-object falls back to all defaults. */
export const preferencesSchema = z
	.object({
		palette: axis('palette'),
		mode: axis('mode'),
		dock: axis('dock'),
		autoHideDock: axis('autoHideDock'),
		density: axis('density'),
		transparency: axis('transparency'),
		shortcuts: axis('shortcuts')
	})
	.catch(() => ({ ...DEFAULT_PREFERENCES })) as unknown as z.ZodType<Preferences>;

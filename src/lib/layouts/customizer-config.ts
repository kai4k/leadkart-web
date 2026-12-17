/**
 * The Look and feel panel's groups, derived from the preference schema: every key of
 * `PREFERENCE_VALUES` is one group and every legal value is one option, so a new axis or value cannot
 * be forgotten and the UI cannot offer anything the cookie decoder, the store and the contrast gate
 * do not know.
 *
 * Titles and labels are i18n keys (`customizer.<key>.title`, `customizer.<key>.<value>`).
 */
import {
	PREFERENCE_VALUES,
	type PreferenceKey,
	type Preferences
} from '#lib/features/preferences/index.ts';

/** `wireframe`: a miniature of the shell; `swatch`: the palette's logo tile; `plain`: the label alone (a setting
 * the shell does not show, the keyboard's). */
export type TileKind = 'wireframe' | 'swatch' | 'plain';

interface CustomizerOption<K extends PreferenceKey = PreferenceKey> {
	value: Preferences[K];
	labelKey: string;
}

export interface CustomizerGroup<K extends PreferenceKey = PreferenceKey> {
	key: K;
	titleKey: string;
	/** one line under the title; absent when the title says it all */
	hintKey?: string;
	kind: TileKind;
	options: ReadonlyArray<CustomizerOption<K>>;
}

const KIND: Record<PreferenceKey, TileKind> = {
	palette: 'swatch',
	mode: 'wireframe',
	dock: 'wireframe',
	autoHideDock: 'wireframe',
	density: 'wireframe',
	transparency: 'wireframe',
	shortcuts: 'plain'
};

/** The panel's order: what a person changes most first. */
const ORDER: readonly PreferenceKey[] = [
	'palette',
	'mode',
	'dock',
	'autoHideDock',
	'density',
	'transparency',
	'shortcuts'
];

/** The transparency group says what the page cannot read; the shortcuts group, what the keys are. */
const HINT: Partial<Record<PreferenceKey, string>> = {
	transparency: 'customizer.transparency.hint',
	shortcuts: 'customizer.shortcuts.hint'
};

function groupFor(key: PreferenceKey): CustomizerGroup {
	const values: readonly string[] = PREFERENCE_VALUES[key];
	return {
		key,
		titleKey: `customizer.${key}.title`,
		hintKey: HINT[key],
		kind: KIND[key],
		options: values.map((value) => ({
			value,
			labelKey: `customizer.${key}.${value}`
		})) as CustomizerGroup['options'] // the value is one of PREFERENCE_VALUES[key] by construction
	};
}

export const CUSTOMIZER_GROUPS: ReadonlyArray<CustomizerGroup> = ORDER.map(groupFor);

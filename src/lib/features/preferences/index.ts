export {
	DEFAULT_PREFERENCES,
	PREFERENCE_ATTRIBUTES,
	PREFERENCE_KEYS,
	PREFERENCE_VALUES,
	isPreferenceValue,
	preferencesSchema,
	type PreferenceKey,
	type Preferences
} from './schema';
export {
	PREFERENCES_COOKIE,
	PREFERENCES_COOKIE_MAX_AGE,
	decodePreferences,
	encodePreferences,
	htmlAttributes
} from './preferences-codec';
export { cookieStorage, noopStorage, type PreferencesStorage } from './preferences-storage';
export { createPreferences, type PreferencesStore } from './preferences-store.svelte';
export { hasServerCopy } from './preferences-sync';
export { default as PreferencesSync } from './components/PreferencesSync.svelte';
export { getPreferences, setPreferences } from './context';
export { removeLegacyThemeKeys } from './preferences-legacy';

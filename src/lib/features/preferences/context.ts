import { createContext } from 'svelte';
import type { PreferencesStore } from './store.svelte';

/** Set once in the root layout; read anywhere below it. Never a module singleton (SSR is per request). */
export const [getPreferences, setPreferences] = createContext<PreferencesStore>();

/** For a component that works with or without the root layout above it (a table in a test, a bare story). */
export function getPreferencesIfSet(): PreferencesStore | undefined {
	try {
		return getPreferences();
	} catch {
		return undefined;
	}
}

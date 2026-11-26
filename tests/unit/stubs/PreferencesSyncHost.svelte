<script lang="ts">
	/** The headless sync on the preferences context exactly as AppShell mounts it. */
	import {
		PreferencesSync,
		setPreferences,
		type PreferencesStore
	} from '#lib/features/preferences/index.ts';

	let { prefs, serverCopy = true }: { prefs: PreferencesStore; serverCopy?: boolean } = $props();
	// svelte-ignore state_referenced_locally
	setPreferences(prefs);
</script>

<PreferencesSync {serverCopy} />

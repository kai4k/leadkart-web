<script lang="ts">
	/** The headless sync on the preferences context exactly as AppShell mounts it. */
	import PreferencesSync from '#lib/layouts/PreferencesSync.svelte';
	import { setPreferences, type PreferencesStore } from '#lib/features/preferences/index.ts';

	let { prefs }: { prefs: PreferencesStore } = $props();
	// svelte-ignore state_referenced_locally
	setPreferences(prefs);
</script>

<PreferencesSync />

<script lang="ts">
	/** The Look and feel dialog on the preferences context exactly as AppShell mounts it (open). */
	import LookAndFeel from '#lib/layouts/LookAndFeel.svelte';
	import { setPreferences, type PreferencesStore } from '#lib/features/preferences/index.ts';

	let { prefs, open = true }: { prefs: PreferencesStore; open?: boolean } = $props();
	// svelte-ignore state_referenced_locally
	setPreferences(prefs);
	// svelte-ignore state_referenced_locally
	let isOpen = $state(open);
</script>

<LookAndFeel bind:open={isOpen} onOpenChange={(o) => (isOpen = o)} />

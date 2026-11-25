<script lang="ts">
	/** The user menu on the preferences context the root layout gives it. */
	import UserMenu from '#lib/layouts/UserMenu.svelte';
	import {
		createPreferences,
		noopStorage,
		setPreferences,
		type Preferences
	} from '#lib/features/preferences/index.ts';

	let { prefs = {} }: { prefs?: Partial<Preferences> } = $props();

	// svelte-ignore state_referenced_locally
	setPreferences(createPreferences({ ...prefs } as Preferences, noopStorage, () => null));
</script>

<UserMenu />

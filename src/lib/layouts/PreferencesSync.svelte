<script lang="ts">
	/**
	 * PreferencesSync: headless. Mounted once in the signed-in shell, so it runs after sign-in and never on
	 * the sign-in pages. It reads the person's saved look from Go when the shell opens and saves the Look and
	 * feel panel's changes (the cookie has already taken them). All the rules are in `createPreferencesSync`.
	 */
	import { onMount } from 'svelte';
	import { toast } from '#lib/components/ui/index.ts';
	import { describeError } from '#lib/api/errors.ts';
	import {
		createPreferencesSync,
		getPreferences,
		getServerPreferences,
		saveServerPreferences
	} from '#lib/features/preferences/index.ts';
	import { session } from '#lib/features/auth/index.ts';

	const preferences = getPreferences();
	const sync = createPreferencesSync({
		store: preferences,
		load: () => getServerPreferences(),
		save: (p) => saveServerPreferences(p),
		// only an impersonation session's own token carries `impersonation`; Go refuses this resource for it
		impersonating: () => session.capabilities?.impersonation !== undefined,
		onError: (err) =>
			toast.error(describeError(err, { fallback: "Your look couldn't be saved to your account." }))
	});

	onMount(() => {
		void sync.pull();
		return sync.dispose;
	});

	// every value the store holds is read, so any axis that moves runs this again
	$effect(() => {
		void preferences.all;
		sync.changed();
	});
</script>

<script lang="ts">
	/** The user menu on the preferences and shell contexts the shell gives it. */
	import UserMenu from '#lib/layouts/UserMenu.svelte';
	import {
		createPreferences,
		noopStorage,
		setPreferences,
		type Preferences
	} from '#lib/features/preferences/index.ts';
	import {
		createShellContext,
		setShellContext,
		type ShellContext
	} from '#lib/layouts/shell-context.svelte.ts';

	let {
		prefs = {},
		shell = createShellContext()
	}: { prefs?: Partial<Preferences>; shell?: ShellContext } = $props();

	// svelte-ignore state_referenced_locally
	setPreferences(createPreferences({ ...prefs } as Preferences, noopStorage, () => null));
	// svelte-ignore state_referenced_locally
	setShellContext(shell);
</script>

<UserMenu />

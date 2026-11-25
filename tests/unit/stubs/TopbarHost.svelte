<script lang="ts">
	/** The top bar on the contexts AppShell gives it: preferences (the user menu) and the shell context. */
	import Topbar from '#lib/layouts/Topbar.svelte';
	import {
		createPreferences,
		noopStorage,
		setPreferences,
		type Preferences
	} from '#lib/features/preferences/index.ts';
	import { setShellContext, type ShellContext } from '#lib/layouts/shell-context.svelte.ts';

	let { shell, prefs = {} }: { shell: ShellContext; prefs?: Partial<Preferences> } = $props();

	// svelte-ignore state_referenced_locally
	setPreferences(createPreferences({ ...prefs } as Preferences, noopStorage, () => null));
	// svelte-ignore state_referenced_locally
	setShellContext(shell);
</script>

<Topbar />

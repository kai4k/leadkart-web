<script lang="ts">
	/** The shell's shortcut registry around one component: what it registers, a test reads. */
	import type { Component } from 'svelte';
	import { provideShortcuts, type ShortcutRegistry } from '#lib/hooks/use-shortcuts.svelte.ts';

	let {
		child,
		props = {},
		shown = true,
		expose
	}: {
		child?: Component<never>;
		props?: Record<string, unknown>;
		/** false unmounts the child, the registry stays */
		shown?: boolean;
		expose: (registry: ShortcutRegistry) => void;
	} = $props();

	const registry = provideShortcuts();
	// svelte-ignore state_referenced_locally
	expose(registry);
	const Child = $derived(child as Component<Record<string, unknown>> | undefined);
</script>

{#if Child && shown}<Child {...props} />{/if}

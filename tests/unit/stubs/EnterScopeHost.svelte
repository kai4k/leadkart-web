<script lang="ts">
	/** A surface that offers "enter a company": one entry, its reason dialog, and the entry handed to the test. */
	import { onMount } from 'svelte';
	import { createEnterScope, type EnterScope } from '#lib/features/operator/scope/index.ts';
	import { EnterScopeDialog } from '#lib/features/operator/scope/operator-scope-screens.ts';

	let { onEntry }: { onEntry: (entry: EnterScope) => void } = $props();

	const entry = createEnterScope();
	onMount(() => onEntry(entry));
</script>

<EnterScopeDialog {entry} />

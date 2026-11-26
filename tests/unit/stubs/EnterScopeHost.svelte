<script lang="ts">
	/** A surface that offers "enter a company": one entry, its reason dialog, and the entry handed to the test. */
	import { onMount } from 'svelte';
	import {
		createEnterScope,
		EnterScopeDialog,
		type EnterScope
	} from '#lib/features/operator/scope/index.ts';

	let { onEntry }: { onEntry: (entry: EnterScope) => void } = $props();

	const entry = createEnterScope();
	onMount(() => onEntry(entry));
</script>

<EnterScopeDialog {entry} />

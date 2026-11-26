<script lang="ts">
	/** Stands in for the operator's EnterScopeDialog: shows which company it was opened for, nothing else. */
	let {
		open = $bindable(false),
		tenant = null
	}: {
		open?: boolean;
		tenant?: { slug: string; display_name: string } | null;
	} = $props();
</script>

{#if open}<div data-testid="enter-scope-dialog" data-slug={tenant?.slug}></div>{/if}

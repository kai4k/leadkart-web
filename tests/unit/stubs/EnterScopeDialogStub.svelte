<script lang="ts">
	/** Stands in for the operator's EnterScopeDialog: shows which company its entry asks about, nothing else. */
	import type { EnterScope } from '#lib/features/operator/scope/index.ts';

	let { entry }: { entry: Pick<EnterScope, 'dialog'> } = $props();
</script>

{#if entry.dialog.open}<div
		data-testid="enter-scope-dialog"
		data-slug={entry.dialog.target?.company.slug}
	></div>{/if}

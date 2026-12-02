<script lang="ts">
	/** Hosts `HandoverPanel` with a dialog snippet that shows what the panel hands it (open, and the ids to move). */
	import HandoverPanel from '#lib/components/data/HandoverPanel.svelte';
	import type { ComponentProps } from 'svelte';

	type Row = { id: string; title: string };
	let props: Omit<ComponentProps<typeof HandoverPanel<Row>>, 'dialog'> = $props();
</script>

<HandoverPanel {...props}>
	{#snippet dialog({ open, ids })}
		<span data-testid="dialog">{open}|{ids.join(',')}</span>
	{/snippet}
</HandoverPanel>

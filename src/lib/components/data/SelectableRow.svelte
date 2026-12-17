<script lang="ts">
	/** One row of a selectable `ListPane`: hands the row's selection to the `ListRow` inside (`row-selection.ts`). */
	import type { Snippet } from 'svelte';
	import type { BulkSelection } from '#lib/hooks/use-bulk-selection.svelte.ts';
	import { setRowSelection } from './row-selection';

	let {
		id,
		selection,
		children
	}: { id: string; selection: BulkSelection<{ id: string }>; children: Snippet } = $props();

	setRowSelection({
		get selected() {
			return selection.isSelected(id);
		},
		toggle: () => selection.toggle(id)
	});
</script>

{@render children()}

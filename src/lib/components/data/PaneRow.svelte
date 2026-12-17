<script lang="ts">
	/**
	 * One row of a `ListPane`: hands the `ListRow` inside its place in the pane's roving focus and, in a selectable
	 * list, its selection (`row-selection.ts`).
	 */
	import type { Snippet } from 'svelte';
	import type { BulkSelection } from '#lib/hooks/use-bulk-selection.svelte.ts';
	import type { KeyboardListNav } from '#lib/hooks/use-keyboard-list-nav.svelte.ts';
	import { setRowNav, setRowSelection } from './row-selection';

	let {
		id,
		index,
		nav,
		selection,
		children
	}: {
		id: string;
		/** the row's place in the pane's items */
		index: number;
		nav: KeyboardListNav<unknown>;
		selection?: BulkSelection<{ id: string }>;
		children: Snippet;
	} = $props();

	setRowNav({
		get tabindex() {
			return nav.tabindexFor(index);
		},
		attach: (el) => {
			const key = id;
			nav.registerRef(key, el);
			return () => nav.registerRef(key, null);
		},
		focused: () => nav.syncFocus(index)
	});
	// svelte-ignore state_referenced_locally (a list is selectable or not for the life of its pane)
	if (selection) {
		const rows = selection;
		setRowSelection({
			get selected() {
				return rows.isSelected(id);
			},
			toggle: () => rows.toggle(id)
		});
	}
</script>

{@render children()}

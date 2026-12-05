<script lang="ts">
	/**
	 * StatusListRow: one request as a list row: a title, a sub-line, a meta line and a status badge. Every kind of
	 * request in the Approvals app (permissions, discounts, write-offs, email changes) and LeadKart staff's queue of
	 * email changes draw it, so each kind brings a view-model of this shape and none re-draws the row.
	 */
	import { Badge } from '#lib/components/ui/index.ts';
	import ListRow from './ListRow.svelte';
	import type { StatusRow } from './status-row';

	type Props = {
		row: StatusRow;
		/** a resolved path: the row is a link (a path pane) */
		href?: string;
		onclick?: (event: MouseEvent) => void;
		current?: boolean;
	};
	let { row, href, onclick, current = false }: Props = $props();
</script>

<ListRow {href} {onclick} {current}>
	{#snippet title()}{row.title}{/snippet}
	{#snippet sub()}{row.sub}{/snippet}
	{#snippet meta()}{row.meta}{/snippet}
	{#snippet amount()}<Badge variant={row.stateVariant} size="sm">{row.stateLabel}</Badge>{/snippet}
</ListRow>

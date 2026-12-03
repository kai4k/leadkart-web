<script lang="ts">
	/**
	 * One email-change request as a list row: the address asked for, why, who and when, and where it stands. The Approvals
	 * app's boxes and LeadKart staff's queue in the People app draw it the same way.
	 */
	import { ListRow } from '#lib/components/data/index.ts';
	import { Badge } from '#lib/components/ui/index.ts';
	import type { EmailChangeRowVm } from '../view-models';

	type Props = {
		row: EmailChangeRowVm;
		/** a resolved path: the row is a link (the Approvals app's path pane) */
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

<script lang="ts">
	/** A report on a phone: each row's priority-1 columns as one list row. */
	import ListRow from '#lib/components/data/ListRow.svelte';
	import { rowHref } from '../row-href';
	import type { ReportRowView, ReportView } from '../view-models';

	type Props = {
		view: ReportView;
		drill?: (row: ReportRowView) => (() => void) | undefined;
	};
	let { view, drill }: Props = $props();

	const shown = $derived(view.columns.filter((c) => c.priority === 1));
	const money = $derived(shown.slice(1).findLast((c) => c.kind === 'money'));
	const rest = $derived(shown.slice(1).filter((c) => c !== money));
</script>

<ul aria-label={view.title}>
	{#each view.rows as row (row.id)}
		<li>
			<ListRow href={row.ref ? rowHref(row.ref) : undefined} onclick={drill?.(row)} wrap="all">
				{#snippet title()}{row.text[shown[0]?.key ?? '']}{/snippet}
				{#snippet sub()}{rest.map((c) => `${c.label}: ${row.text[c.key]}`).join(' · ')}{/snippet}
				{#snippet amount()}{money ? row.text[money.key] : ''}{/snippet}
			</ListRow>
		</li>
	{/each}
</ul>

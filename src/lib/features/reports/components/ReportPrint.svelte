<script lang="ts">
	/** The printed report: hidden on screen, the whole page on paper (print.css). */
	import { _ } from 'svelte-i18n';
	import * as Table from '#lib/components/ui/table/index.ts';
	import { portal } from '#lib/utils/portal.ts';
	import { isNumeric, type ReportView } from '../view-models';

	let { view, filters }: { view: ReportView; filters: string } = $props();
</script>

<div data-print-document {@attach portal}>
	<h2 class="heading-md">{view.title}</h2>
	<p>{view.periodLabel}</p>
	{#if view.compareLabel}<p>
			{$_('reports.comparedWith', { values: { period: view.compareLabel } })}
		</p>{/if}
	{#if filters}<p>{$_('reports.filters', { values: { filters } })}</p>{/if}
	<p>{$_('reports.generated', { values: { at: view.generatedLabel } })}</p>
	<Table.Root>
		<Table.Header>
			<Table.Row>
				{#each view.columns as column (column.key)}
					<Table.Head class={[isNumeric(column.kind) && 'text-end']}>{column.label}</Table.Head>
				{/each}
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each view.rows as row (row.id)}
				<Table.Row>
					{#each view.columns as column (column.key)}
						<Table.Cell class={[isNumeric(column.kind) && 'text-end']}>
							{row.text[column.key]}
						</Table.Cell>
					{/each}
				</Table.Row>
			{/each}
		</Table.Body>
		{#if view.totals.length > 0}
			<Table.Footer>
				<Table.Row>
					{#each view.columns as column, index (column.key)}
						<Table.Cell class={[isNumeric(column.kind) && 'text-end']}>
							{view.totals.find((t) => t.key === column.key)?.text ?? (index === 0 ? 'Total' : '')}
						</Table.Cell>
					{/each}
				</Table.Row>
			</Table.Footer>
		{/if}
	</Table.Root>
</div>

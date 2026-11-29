<script lang="ts" module>
	export interface TableColumn {
		label: string;
		/** a figure (right-aligned, tabular digits) rather than text */
		figure?: boolean;
	}
</script>

<script lang="ts">
	/**
	 * The lines of a saved document, read-only: a heading, then a table with one row per line. Figures sit at the end of
	 * the row in tabular digits so a column of amounts lines up. The first column names the line; the rest are figures.
	 */
	import * as Table from '#lib/components/ui/table/index.ts';

	type Props = {
		heading: string;
		columns: readonly TableColumn[];
		/** one array of cell texts per line, in column order */
		rows: ReadonlyArray<readonly (string | number)[]>;
		testId?: string;
	};
	let { heading, columns, rows, testId = 'lines-table' }: Props = $props();
</script>

<section class="stack stack-tight" aria-label={heading} data-testid={testId}>
	<h3 class="h6">{heading}</h3>
	<div class="overflow-x-auto">
		<Table.Root>
			<Table.Header>
				<Table.Row>
					{#each columns as c (c.label)}
						<Table.Head class={c.figure ? 'text-end' : ''}>{c.label}</Table.Head>
					{/each}
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each rows as row, i (i)}
					<Table.Row>
						{#each row as cell, j (j)}
							<Table.Cell class={columns[j]?.figure ? 'text-end tabular-nums' : ''}
								>{cell}</Table.Cell
							>
						{/each}
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>
	</div>
</section>

<script lang="ts" module>
	export interface TableColumn {
		label: string;
		/** a figure (right-aligned, tabular digits) rather than text */
		figure?: boolean;
	}
	/** A cell: a text or a figure, or a name with the small line under it (the item and its SKU). */
	export type TableCell = string | number | { text: string; sub?: string };
	/** A line under the rows, in the last column: the document's own totals. */
	export interface TableFooterRow {
		label: string;
		value: string;
		strong?: boolean;
	}
</script>

<script lang="ts">
	/**
	 * The lines of a saved document, read-only: a table with one row per line (an order, a quotation, an invoice, a
	 * purchase order, a bill, a return). Figures sit at the end of the row in tabular digits so a column of amounts lines
	 * up; the first column names the line. Totals the record carries (Go's figures, never re-added here) go in `footer`.
	 * One piece for every document with lines.
	 */
	import * as Table from '#lib/components/ui/table/index.ts';

	type Props = {
		/** names the table; shown above it unless `hideHeading` */
		heading: string;
		hideHeading?: boolean;
		columns: readonly TableColumn[];
		/** one array of cells per line, in column order */
		rows: ReadonlyArray<readonly TableCell[]>;
		footer?: readonly TableFooterRow[];
		testId?: string;
	};
	let {
		heading,
		hideHeading = false,
		columns,
		rows,
		footer,
		testId = 'lines-table'
	}: Props = $props();
</script>

<!-- no name on the block: the table names itself (caption, and its scroll region when it scrolls sideways), so the
     page never has two landmarks of one name -->
<section class="stack stack-tight" data-testid={testId}>
	{#if !hideHeading}<h3 class="h6">{heading}</h3>{/if}
	<div class="overflow-x-auto">
		<Table.Root label={heading}>
			<Table.Caption class="sr-only">{heading}</Table.Caption>
			<Table.Header>
				<Table.Row>
					{#each columns as c (c.label)}
						<Table.Head class={c.figure ? 'text-end' : ''}>{c.label}</Table.Head>
					{/each}
				</Table.Row>
			</Table.Header>
			<Table.Body>
				<!-- keyed by position: Go lets a record carry two lines of the same item -->
				{#each rows as row, i (i)}
					<Table.Row>
						{#each row as cell, j (j)}
							<Table.Cell class={columns[j]?.figure ? 'text-end tabular-nums' : ''}>
								{#if typeof cell === 'object'}
									<span class="block font-medium">{cell.text}</span>
									{#if cell.sub}<span class="text-muted-foreground text-meta">{cell.sub}</span>{/if}
								{:else}
									{cell}
								{/if}
							</Table.Cell>
						{/each}
					</Table.Row>
				{/each}
			</Table.Body>
			{#if footer?.length}
				<Table.Footer>
					{#each footer as f (f.label)}
						<Table.Row>
							<Table.Cell colspan={Math.max(1, columns.length - 1)} class="text-end">
								<span class={f.strong ? 'font-semibold' : ''}>{f.label}</span>
							</Table.Cell>
							<Table.Cell class="text-end tabular-nums {f.strong ? 'font-semibold' : ''}"
								>{f.value}</Table.Cell
							>
						</Table.Row>
					{/each}
				</Table.Footer>
			{/if}
		</Table.Root>
	</div>
</section>

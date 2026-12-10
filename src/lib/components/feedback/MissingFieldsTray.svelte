<script lang="ts">
	/**
	 * MissingFieldsTray: the gaps of one incomplete record (a product, a batch, a supplier, a customer, the company an
	 * import brought in without some fields), each with what it blocks, in a StatusTray (`Alert variant="tray"`). A
	 * tray, never an alarm (`role="note"`): a gap that stops an action needs attention, the rest are a quiet note.
	 * `kind` and `gaps` are Go's (a record's `missing_fields`), worded here (`missing-field-copy.ts`). `children` is
	 * the record's own way to fill them (an Edit or Fill in button). `quiet` keeps it a note whatever the gaps block (a
	 * prospect still being worked: its address and state are asked for when it is quoted, not before). Nothing missing,
	 * nothing drawn. Imported by its file: the few apps that show records with gaps read it, not every reader of the
	 * feedback barrel.
	 */
	import type { Snippet } from 'svelte';
	import type { MissingKind } from '#lib/api/errors.ts';
	// through the ui barrel, as the pages that fetch this lazily do: a lazy chunk that reaches only the alert's part
	// of the shared ui chunk splits that chunk on every first load
	import { Alert } from '#lib/components/ui/index.ts';
	import { missingItems, type MissingGap } from './missing-field-copy.ts';

	type Props = {
		kind: MissingKind;
		gaps: readonly MissingGap[];
		title?: string;
		quiet?: boolean;
		children?: Snippet;
	};
	let { kind, gaps, title = 'Missing details', quiet = false, children }: Props = $props();

	const items = $derived(missingItems(kind, gaps));

	const attention = $derived(!quiet && items.some((i) => i.blocking));
</script>

{#if items.length > 0}
	<Alert
		variant="tray"
		tone={attention ? 'warning' : 'info'}
		role="note"
		{title}
		data-testid="missing-fields"
	>
		<ul class="m-0 flex list-none flex-col gap-1 p-0">
			{#each items as item (item.key)}
				<li>
					<span class="font-medium">No {item.field}</span>
					<span class="text-muted-foreground">· {item.reason}</span>
				</li>
			{/each}
		</ul>
		{#if children}
			<div class="mt-2 flex flex-wrap gap-2">{@render children()}</div>
		{/if}
	</Alert>
{/if}

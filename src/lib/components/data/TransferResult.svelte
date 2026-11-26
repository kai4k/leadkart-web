<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { Alert, Button } from '#lib/components/ui/index.ts';
	import type { TransferSummary } from '#lib/utils/transfer-summary.ts';

	/**
	 * TransferResult: what a bulk transfer did (counts, each skipped record with why) and the Done button. The one
	 * "after a run" view for every transfer dialog (leads, tasks, a leaver's reports).
	 */
	type Props = { summary: TransferSummary; onDone: () => void };
	let { summary, onDone }: Props = $props();
</script>

<Alert variant={summary.variant}>
	{summary.message}.
	{#if summary.skipped.length > 0}
		<ul class="mt-2 list-disc ps-5">
			{#each summary.skipped as s, i (i)}
				<li>{s.name}: {s.why}</li>
			{/each}
		</ul>
	{/if}
</Alert>
<div class="cluster mt-4">
	<Button onclick={onDone}>{$_('common.transfer.done')}</Button>
</div>

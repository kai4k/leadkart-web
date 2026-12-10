<!-- Stands in for FillBatchSheet: shows which batch it was opened for, and whether it is open. -->
<script lang="ts">
	let { open, batch }: { open: boolean; batch: { batch_number: string } } = $props();
</script>

<div data-testid="fill-batch" data-batch={batch.batch_number} data-open={String(open)}></div>

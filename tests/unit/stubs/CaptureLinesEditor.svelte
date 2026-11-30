<script lang="ts">
	// Stands in for QuoteLinesEditor: records the limit and the Rate-field switch it was handed (the lines and the
	// error it is also handed are not read here).
	let { limitBps, mayTypeRate = false }: { limitBps?: number; mayTypeRate?: boolean } = $props();
	$effect(() => {
		(globalThis as { __linesEditor?: unknown }).__linesEditor = { limitBps, mayTypeRate };
	});
</script>

<script lang="ts">
	// Stands in for QuoteLinesEditor: records the limit and the Rate-field switch it was handed, and puts in the line a
	// test seeds (`__seedLine`), so the form can be sent (the errors it is also handed are not read here).
	let {
		lines = $bindable(),
		limitBps,
		mayTypeRate = false
	}: { lines?: unknown[]; limitBps?: number; mayTypeRate?: boolean } = $props();
	const seed = (globalThis as { __seedLine?: unknown }).__seedLine;
	if (seed && lines) lines = [...lines, seed];
	$effect(() => {
		(globalThis as { __linesEditor?: unknown }).__linesEditor = { limitBps, mayTypeRate };
	});
</script>

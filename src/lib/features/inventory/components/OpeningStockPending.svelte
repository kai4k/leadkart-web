<script lang="ts">
	/**
	 * A batch an import landed without its opening stock (a fraction, never rounded; lane LN): what the file said, so
	 * the count taken in is the counted one. Any stock change on the batch counts it in and clears the gap (Go).
	 */
	type Props = { value: string | null | undefined };
	let { value }: Props = $props();
</script>

{#if value}
	<p class="body-sm text-muted-foreground" data-testid="opening-stock-pending">
		The file said {value}, which is not a whole count, so no stock was taken in. Count the packs and
		stock them in with Change stock: the first change clears this.
	</p>
{/if}

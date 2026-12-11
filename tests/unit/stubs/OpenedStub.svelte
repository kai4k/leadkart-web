<!-- Test stand-in for a lazily loaded dialog or sheet: shows that it arrived open. -->
<script lang="ts">
	let { open }: { open: boolean } = $props();
</script>

{#if open}<p data-testid="opened">opened</p>{/if}

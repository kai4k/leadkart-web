<script lang="ts">
	import { encode } from 'uqr';

	/**
	 * QrCode: `value` as a scannable square. Dark modules on a light ground in BOTH themes (the `qr` tokens do not
	 * follow the mode): many authenticator apps cannot read a light-on-dark code.
	 */
	let { value, label }: { value: string; label: string } = $props();

	// the two quiet modules around the code are part of what a camera needs
	const qr = $derived(encode(value, { border: 2 }));
</script>

<svg
	viewBox="0 0 {qr.size} {qr.size}"
	role="img"
	aria-label={label}
	shape-rendering="crispEdges"
	class="bg-qr-paper text-qr-ink rounded-control aspect-square w-full max-w-(--size-qr) self-center"
>
	{#each qr.data as row, y (y)}
		{#each row as dark, x (x)}
			{#if dark}<rect {x} {y} width="1" height="1" fill="currentColor" />{/if}
		{/each}
	{/each}
</svg>

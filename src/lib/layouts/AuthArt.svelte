<script lang="ts">
	/**
	 * AuthArt: the sign-in panel's drawing: a small isometric plot with an orders hall, a stock godown and a dispatch
	 * depot, the same boxes and tokens as the Home campus (`components/world`). Decorative only (`aria-hidden`, no
	 * words, nothing that moves), so it can go without losing a fact. It is one SVG viewBox, so it takes whatever
	 * room the panel has left and the layout never has to choose a size for it.
	 */
	import IsoBox from '#lib/components/world/IsoBox.svelte';
	import { lifted, type Box } from '#lib/components/world/iso.ts';

	const PLATE: Box = { x: 210, y: 232, a: 196, b: 196, h: 10 };

	/** Back to front: a box further up the page is behind the ones below it. */
	const BUILDINGS: ReadonlyArray<{ wall: Box; app: string }> = [
		{ wall: { x: 270, y: 168, a: 70, b: 60, h: 46 }, app: 'stock' },
		{ wall: { x: 150, y: 182, a: 60, b: 50, h: 74 }, app: 'orders' },
		{ wall: { x: 218, y: 206, a: 52, b: 46, h: 30 }, app: 'dispatch' }
	];
</script>

<!-- Out of flow: its aspect ratio would otherwise give it a height of its own (the column's width x 250/420) and
	make the panel, and the frame, taller than the screen. It fills the box the panel has left, `meet`-scaled. -->
<svg
	viewBox="0 0 420 250"
	aria-hidden="true"
	focusable="false"
	data-auth-art
	class="absolute inset-0 block size-full"
>
	<IsoBox box={PLATE} fill="var(--card)" />
	{#each BUILDINGS as b (b.app)}
		<IsoBox box={b.wall} />
		<IsoBox box={lifted({ ...b.wall, h: 6 }, b.wall.h)} fill={`var(--app-${b.app})`} />
	{/each}
</svg>

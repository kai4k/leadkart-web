<script lang="ts">
	/**
	 * WorldLabel: a place's name in the world, as real SVG text on a clay tag (an opaque `--card` pill with a hairline
	 * edge), held above (or below) the point it names by a short stalk. The words are `--foreground` on `--card`, a
	 * pair the contrast gate proves in every palette and mode. The tag scales with the drawing, so the scene's viewBox
	 * decides how big the words are on screen.
	 */
	import { TAG, tagWidth, type Point } from './iso.ts';

	let {
		at,
		text,
		side = 'above'
	}: { at: Point; text: string; side?: 'above' | 'below' } = $props();

	const width = $derived(tagWidth(text));
	const height = TAG.size * TAG.height;
	/** the edge of the tag the stalk meets, and the tag's top */
	const edge = $derived(side === 'above' ? at[1] - TAG.lift : at[1] + TAG.lift);
	const top = $derived(side === 'above' ? edge - height : edge);
</script>

<g class="world-label">
	<line class="stalk" x1={at[0]} y1={edge} x2={at[0]} y2={at[1]} />
	<rect class="tag" x={at[0] - width / 2} y={top} {width} {height} rx={height / 2} />
	<text
		x={at[0]}
		y={top + height / 2}
		font-size={TAG.size}
		text-anchor="middle"
		dominant-baseline="central">{text}</text
	>
</g>

<style>
	.stalk {
		stroke: var(--muted-foreground);
		stroke-width: 1.2;
		stroke-linecap: round;
	}
	.tag {
		fill: var(--card);
		stroke: var(--border);
		stroke-width: 1;
	}
	text {
		fill: var(--foreground);
		font-weight: 600;
	}
</style>

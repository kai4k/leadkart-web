<script lang="ts">
	/**
	 * IsoBox: one box of the isometric world, drawn as three faces inside an SVG. The colour is the one
	 * `--box` custom property (a token, set by the caller through `fill`, e.g. `var(--card)` or an app's
	 * `var(--app-orders)`); the walls are shaded by dark overlays at fixed opacity, so every colour stays an opaque
	 * token (never an alpha colour) and the box follows the palette and the mode.
	 */
	import { boxFaces, type Box } from './iso.ts';

	let { box, fill = 'var(--card)' }: { box: Box; fill?: string } = $props();
	const faces = $derived(boxFaces(box));
</script>

<g class="iso-box" style:--box={fill}>
	<polygon class="face" points={faces.left} />
	<polygon class="shade shade-l" points={faces.left} />
	<polygon class="face" points={faces.right} />
	<polygon class="shade shade-r" points={faces.right} />
	<polygon class="face" points={faces.top} />
</g>

<style>
	/* the colour of the box; the caller's `fill` overrides it through the style attribute */
	.iso-box {
		--box: var(--card);
	}
	.face {
		fill: var(--box);
		stroke: var(--box);
		stroke-width: 1;
		stroke-linejoin: round;
	}
	.shade {
		fill: var(--foreground);
		stroke: none;
	}
	.shade-l {
		opacity: 0.08;
	}
	.shade-r {
		opacity: 0.18;
	}
</style>

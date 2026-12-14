<script lang="ts">
	/**
	 * WorldStage: a world drawing with its names. The drawing is one SVG (`WorldScene`); the names are HTML
	 * (`WorldName`) over it, so their text is at a fixed size and a person can read it however small the drawing
	 * gets. Without a `label` both are decoration, hidden from assistive technology together. The stage fills the box it is given (a size container) and fits the scene's frame in it, in
	 * the scene's own proportions; the names are placed in percent of that frame and a rider's units are `--u` (the
	 * frame's width over the scene's), so the SVG and the HTML stay together at every size.
	 *
	 * A frame narrower than the sign-in scene's 72 % (388 px) shows no names: they would crowd each other, and the
	 * drawing is decoration, so the panel's own text keeps the meaning.
	 */
	import type { Snippet } from 'svelte';
	import type { SVGAttributes } from 'svelte/elements';
	import WorldScene from './WorldScene.svelte';

	interface Props extends Omit<SVGAttributes<SVGSVGElement>, 'children' | 'viewBox' | 'class'> {
		/** the scene's size in its own units (the SVG viewBox is `0 0 width height`) */
		width: number;
		height: number;
		/** the box the stage fills (position it: the stage does not size itself) */
		class?: string;
		/** the drawing, inside the SVG */
		children: Snippet;
		/** the names, HTML over the drawing (`WorldName`) */
		names?: Snippet;
		/** a name for the drawing; without one the drawing AND its names are decoration (hidden from assistive tech) */
		label?: string;
	}

	let { width, height, class: className, children, names, label, ...rest }: Props = $props();
</script>

<div class={['stage', className]} data-world-stage>
	<div class="frame" style:--w={width} style:--h={height}>
		<WorldScene {...rest} {label} viewBox={`0 0 ${width} ${height}`} class="block size-full">
			{@render children()}
		</WorldScene>
		{#if names}<div class="names" aria-hidden={label ? undefined : 'true'}>
				{@render names()}
			</div>{/if}
	</div>
</div>

<style>
	.stage {
		container-type: size;
		display: grid;
		place-items: center;
	}
	/* the frame: the scene's proportions, as large as the box allows */
	.frame {
		position: relative;
		width: min(100cqw, calc(100cqh * var(--w) / var(--h)));
		aspect-ratio: var(--w) / var(--h);
		container-type: inline-size;
		--u: calc(100cqw / var(--w));
	}
	.names {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	@container (width <= 24.25rem) {
		.names {
			display: none;
		}
	}
	:global(svg[data-world-paused]) ~ .names :global(.world-name-ride) {
		animation-play-state: paused;
	}
</style>

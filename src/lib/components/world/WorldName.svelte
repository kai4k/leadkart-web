<script lang="ts">
	/**
	 * WorldName: a name in the world, as HTML on a clay tag (an opaque `--card` pill with a hairline edge), in a
	 * `WorldStage`. The words are `--foreground` on `--card` at a fixed text token (`--text-meta`), so the size
	 * never follows the drawing's scale (a drawing in a small panel gets smaller; its names stay readable). The
	 * tag is placed in percent of the scene at a scene point, with the tag's `anchor` (a corner, an edge's
	 * middle) on it, so it grows away from that point.
	 *
	 * Something that moves can carry its name: `ride` runs the same drive as `WorldVehicle` (same keyframes, cycle
	 * and delay, in the stage's scene units), so the name stays with it. Same rules as the vehicle: transform only,
	 * none under reduced motion, held while the scene is paused (`WorldStage`).
	 */
	import { ANCHOR, type Anchor, type Point } from './iso.ts';

	interface Ride {
		readonly from: Point;
		/** where it stops on the way, and the far end */
		readonly via: Point;
		readonly to: Point;
		readonly duration: number;
		readonly delay: number;
	}

	let {
		at,
		text,
		anchor = 'tl',
		ride
	}: {
		/** the scene point the tag's anchor sits on (for a rider, where it starts) */
		at: Point;
		text: string;
		anchor?: Anchor;
		ride?: Ride;
	} = $props();

	const fraction = $derived(ANCHOR[anchor]);
	const units = (n: number): string => `calc(${Math.round(n * 10) / 10} * var(--u))`;
</script>

<span
	class="world-name border-border bg-card text-foreground absolute w-max rounded-full border px-3 py-1.5 text-(length:--text-meta) leading-none font-semibold whitespace-nowrap"
	class:world-name-ride={ride}
	data-world-name
	style:left="calc({at[0]} / var(--w) * 100%)"
	style:top="calc({at[1]} / var(--h) * 100%)"
	style:translate="{-fraction[0] * 100}% {-fraction[1] * 100}%"
	style:--world-dx={ride ? units(ride.to[0] - ride.from[0]) : undefined}
	style:--world-dy={ride ? units(ride.to[1] - ride.from[1]) : undefined}
	style:--world-mx={ride ? units(ride.via[0] - ride.from[0]) : undefined}
	style:--world-my={ride ? units(ride.via[1] - ride.from[1]) : undefined}
	style:--world-cycle={ride ? `${ride.duration}s` : undefined}
	style:--world-delay={ride ? `${-ride.delay}s` : undefined}
>
	{text}
</span>

<style>
	.world-name-ride {
		animation: world-drive var(--world-cycle, 32s) var(--ease-in-out) var(--world-delay, 0s)
			infinite;
	}
	@media (prefers-reduced-motion: reduce) {
		.world-name-ride {
			animation: none;
		}
	}
</style>

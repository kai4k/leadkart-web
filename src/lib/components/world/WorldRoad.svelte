<script lang="ts">
	/**
	 * WorldRoad: a straight road of the world, from `from` to `to` along one ground axis, `half` wide to each side,
	 * with a dashed centre line (`inset` shorter at both ends). Used by every world drawing (the sign-in panel's
	 * two roads, the Home campus's road out), so a road looks the same in each.
	 */
	import { strip, type Point } from './iso.ts';

	interface Props {
		from: Point;
		to: Point;
		half: number;
		/** how far the dashes stop short of each end */
		inset?: number;
		/** the dashes: their width, the length of a dash and of a gap, in scene units */
		dash: { width: number; on: number; off: number };
	}

	let { from, to, half, inset = 0, dash }: Props = $props();

	/** the point `d` along the line from `p` toward `q` */
	function toward(p: Point, q: Point, d: number): Point {
		const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
		return len === 0 ? p : [p[0] + ((q[0] - p[0]) * d) / len, p[1] + ((q[1] - p[1]) * d) / len];
	}
	const start = $derived(toward(from, to, inset));
	const end = $derived(toward(to, from, inset));
</script>

<polygon points={strip(from, to, half)} class="road" />
<line
	x1={start[0]}
	y1={start[1]}
	x2={end[0]}
	y2={end[1]}
	class="dash"
	stroke-width={dash.width}
	stroke-dasharray={`${dash.on} ${dash.off}`}
/>

<style>
	.road {
		fill: var(--muted);
	}
	.dash {
		stroke: var(--card);
		stroke-linecap: round;
	}
</style>

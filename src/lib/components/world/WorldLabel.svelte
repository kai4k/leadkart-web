<script lang="ts">
	/**
	 * WorldLabel: a name in the world, as real SVG text on a clay tag (an opaque `--card` pill with a hairline edge).
	 * The tag stands beside the place it names, where the scene puts it (`tagAt`), joined to it by a leader line
	 * from the place to the tag's nearest edge; or, for something that moves, it rides straight above or below its
	 * point on a short stalk (`side`). The words are `--foreground` on `--card`, a pair the contrast gate proves in
	 * every palette and mode. The tag scales with the drawing, so the scene's viewBox decides how big the words are.
	 */
	import { TAG, tagWidth, type Point } from './iso.ts';

	type Side = 'above' | 'below' | 'left' | 'right';

	let {
		at,
		text,
		side = 'above',
		reach = TAG.lift,
		tagAt
	}: {
		/** the point it names */
		at: Point;
		text: string;
		/** without `tagAt`: where the tag sits from `at`, `reach` away (level with it, or straight above or below) */
		side?: Side;
		reach?: number;
		/** the tag's centre, where the scene puts it */
		tagAt?: Point;
	} = $props();

	const width = $derived(tagWidth(text));
	const height = TAG.size * TAG.height;
	/** the tag's centre for each side, `reach` from `at` to the tag's near edge */
	const OFFSET: Record<Side, (w: number, h: number, r: number) => Point> = {
		above: (_w, h, r) => [0, -r - h / 2],
		below: (_w, h, r) => [0, r + h / 2],
		left: (w, _h, r) => [-r - w / 2, 0],
		right: (w, _h, r) => [r + w / 2, 0]
	};
	const centre = $derived.by<Point>(() => {
		if (tagAt) return tagAt;
		const [dx, dy] = OFFSET[side](width, height, reach);
		return [at[0] + dx, at[1] + dy];
	});
	const left = $derived(centre[0] - width / 2);
	const top = $derived(centre[1] - height / 2);
	const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));
	/** where the leader meets the tag: the point of the tag nearest the place */
	const meet = $derived<Point>([clamp(at[0], left, left + width), clamp(at[1], top, top + height)]);
</script>

<g class="world-label">
	<line class="leader" x1={meet[0]} y1={meet[1]} x2={at[0]} y2={at[1]} />
	<rect class="tag" x={left} y={top} {width} {height} rx={height / 2} />
	<text
		x={centre[0]}
		y={centre[1]}
		font-size={TAG.size}
		text-anchor="middle"
		dominant-baseline="central">{text}</text
	>
</g>

<style>
	.leader {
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

/**
 * The rep's route as a schematic map: the stops spread evenly along one fixed curve of the drawing. It is a
 * picture of ORDER (done, next, still to go), not of geography: until Go sends coordinates the web does not
 * pretend to know where a clinic is. Pure; the drawing is `RouteCard.svelte`.
 */
import type { Point } from '#lib/components/world/iso.ts';

export const ROUTE_VIEW = { width: 640, height: 360 } as const;

/** The curve the stops lie on, left to right: a bend, a climb, a bend back down. */
const CURVE: readonly Point[] = [
	[96, 292],
	[200, 246],
	[300, 150],
	[412, 202],
	[548, 276]
];

/** Where leads near the route show: fixed spots away from the curve, used in order. */
const NEARBY: readonly Point[] = [
	[150, 130],
	[520, 110],
	[330, 316],
	[90, 190]
];

const ORIGIN: Point = [0, 0];
const dist = (p: Point, q: Point): number => Math.hypot(q[0] - p[0], q[1] - p[1]);

/** The curve cut into legs, each with its start, end and length. */
const LEGS = CURVE.slice(1).map((end, i) => {
	const start = CURVE[i] ?? ORIGIN;
	return { start, end, length: dist(start, end) };
});
const TOTAL = LEGS.reduce((sum, leg) => sum + leg.length, 0);

/** The point `at` units along the curve (clamped to its ends). */
function along(at: number): Point {
	let left = Math.max(0, Math.min(TOTAL, at));
	for (const { start, end, length } of LEGS) {
		if (left <= length) {
			const t = length === 0 ? 0 : left / length;
			return [
				Math.round(start[0] + (end[0] - start[0]) * t),
				Math.round(start[1] + (end[1] - start[1]) * t)
			];
		}
		left -= length;
	}
	return CURVE[CURVE.length - 1] ?? ORIGIN;
}

/** `n` points evenly spaced by length along the curve (one stop sits at the start, the last at the end). */
export function routePoints(n: number): Point[] {
	if (n <= 0) return [];
	if (n === 1) return [CURVE[0] ?? ORIGIN];
	return Array.from({ length: n }, (_, k) => along((k / (n - 1)) * TOTAL));
}

/** Spots for the leads near the route (at most as many as there are spots). */
export function nearbyPoints(n: number): Point[] {
	return NEARBY.slice(0, Math.max(0, n));
}

/** SVG path data through points: smooth quadratic joins through the middles, a straight last leg. */
export function pathThrough(points: readonly Point[]): string {
	const first = points[0];
	if (!first) return '';
	let d = `M${first[0]},${first[1]}`;
	if (points.length === 1) return d;
	for (let i = 1; i < points.length - 1; i++) {
		const here = points[i] ?? first;
		const next = points[i + 1] ?? here;
		d += ` Q${here[0]},${here[1]} ${Math.round((here[0] + next[0]) / 2)},${Math.round((here[1] + next[1]) / 2)}`;
	}
	const last = points[points.length - 1] ?? first;
	return `${d} L${last[0]},${last[1]}`;
}

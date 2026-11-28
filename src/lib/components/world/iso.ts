/**
 * The geometry of the isometric "world" (spec §1: the Home layer, and the sign-in panel's art). One pure
 * function turns a box into the three faces that are drawn, so a scene is a list of boxes, not a pile of
 * hand-written polygons.
 *
 * The axes are the 2:1 isometric ones: `a` runs down-left from the front corner, `b` runs up-right, `h` is
 * height. `(x, y)` is the FRONT (lowest) corner of the box's footprint, in the scene's own units (the SVG
 * viewBox), so a drawing scales with its container.
 */
export interface Box {
	readonly x: number;
	readonly y: number;
	/** length along the left axis */
	readonly a: number;
	/** length along the right axis */
	readonly b: number;
	/** height */
	readonly h: number;
}

export type Point = readonly [number, number];

export interface Faces {
	readonly left: string;
	readonly right: string;
	readonly top: string;
}

const pts = (...p: Point[]): string => p.map(([x, y]) => `${round(x)},${round(y)}`).join(' ');
const round = (n: number): number => Math.round(n * 10) / 10;

/** The corners of a footprint: front, left, right and back. */
export function footprint({ x, y, a, b }: Box): { f: Point; l: Point; r: Point; k: Point } {
	return {
		f: [x, y],
		l: [x - a, y - a / 2],
		r: [x + b, y - b / 2],
		k: [x - a + b, y - (a + b) / 2]
	};
}

/** The three visible faces of a box as SVG `points`: left wall, right wall, top. */
export function boxFaces(box: Box): Faces {
	const { f, l, r, k } = footprint(box);
	const up = (p: Point): Point => [p[0], p[1] - box.h];
	return {
		left: pts(l, f, up(f), up(l)),
		right: pts(f, r, up(r), up(f)),
		top: pts(up(l), up(f), up(r), up(k))
	};
}

/** The same box lifted by `dz` (a roof slab on a wall, a parcel on a floor). */
export function lifted(box: Box, dz: number): Box {
	return { ...box, y: box.y - dz };
}

/** The middle of a box's top face: where a label's stalk lands. */
export function topCenter(box: Box): Point {
	const { l, r } = footprint(box);
	return [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2 - box.h];
}

/** A ground quad (a lot, a road) from its four corners, as SVG `points`. */
export function quad(p1: Point, p2: Point, p3: Point, p4: Point): string {
	return pts(p1, p2, p3, p4);
}

/**
 * The ground axes, for laying a scene out: `u` runs down-right (toward the viewer, the `a` side of a box), `v`
 * runs up-right (away, the `b` side). A step of `du` and `dv` from a point, both 2:1.
 */
export function step([x, y]: Point, du: number, dv: number): Point {
	return [x + du + dv, y + (du - dv) / 2];
}

/** The box whose footprint is centred on the ground point `c`: `du` long along u, `dv` along v, `h` high. */
export function boxAt(c: Point, du: number, dv: number, h: number): Box {
	const [x, y] = step(c, du / 2, -dv / 2);
	return { x, y, a: du, b: dv, h };
}

/** The axis and the direction of a straight run on the ground. */
export type Heading = '+u' | '-u' | '+v' | '-v';

/** Which way a straight run from `from` to `to` goes (it must lie along one ground axis). */
export function headingOf(from: Point, to: Point): Heading {
	const dx = to[0] - from[0];
	const dy = to[1] - from[1];
	if (Math.sign(dx) === Math.sign(dy)) return dx >= 0 ? '+u' : '-u';
	return dx >= 0 ? '+v' : '-v';
}

const REVERSE: Record<Heading, Heading> = { '+u': '-u', '-u': '+u', '+v': '-v', '-v': '+v' };

/** The way back. */
export function reverse(h: Heading): Heading {
	return REVERSE[h];
}

/** A straight road from `from` to `to` on one axis, `half` wide to each side, as SVG `points`. */
export function strip(from: Point, to: Point, half: number): string {
	const alongU = headingOf(from, to).endsWith('u');
	const side = (p: Point, s: number): Point => (alongU ? step(p, 0, s) : step(p, s, 0));
	return pts(side(from, -half), side(to, -half), side(to, half), side(from, half));
}

/** The outline a box makes on screen: its two ground corners in front, and its top. */
export function silhouette(b: Box): Point[] {
	const { f, l, r, k } = footprint(b);
	const up = (p: Point): Point => [p[0], p[1] - b.h];
	return [l, f, r, up(r), up(k), up(l)];
}

/** The point of a closed outline nearest to `p`. */
export function nearestOnOutline(p: Point, outline: readonly Point[]): Point {
	let best: Point = outline[0] ?? p;
	let bestD = Infinity;
	outline.forEach((a, i) => {
		const b = outline[(i + 1) % outline.length] ?? a;
		const dx = b[0] - a[0];
		const dy = b[1] - a[1];
		const len2 = dx * dx + dy * dy;
		const t =
			len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
		const q: Point = [a[0] + t * dx, a[1] + t * dy];
		const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
		if (d < bestD) {
			bestD = d;
			best = q;
		}
	});
	return best;
}

/** Which point of a name tag sits on the place it is given: a corner, an edge's middle. */
export type Anchor = 'tl' | 'tr' | 'bl' | 'br' | 't' | 'b' | 'l' | 'r';

/** Each anchor as the fraction of the tag's width and height from its top-left corner. */
export const ANCHOR: Record<Anchor, readonly [number, number]> = {
	tl: [0, 0],
	tr: [1, 0],
	bl: [0, 1],
	br: [1, 1],
	t: [0.5, 0],
	b: [0.5, 1],
	l: [0, 0.5],
	r: [1, 0.5]
};

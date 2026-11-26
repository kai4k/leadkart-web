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

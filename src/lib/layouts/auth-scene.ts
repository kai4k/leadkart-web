/**
 * The sign-in panel's world: a pharma PCD business at a glance, in the scene's own units (the viewBox). The company's
 * road runs down from the plant past the godown to packing; at the corner it turns up the town road, past dispatch
 * to the distributor and the chemist. Every place stands behind its road (inside the bend), so the order is simple:
 * the ground, the places back to front, their labels, then whatever drives on the roads.
 *
 * Pure data. `AuthArt` only paints it; the words are i18n keys.
 */
import { boxAt, step, topCenter, type Box, type Point } from '#lib/components/world/iso.ts';
import type { VehicleKind } from '#lib/components/world/vehicles.ts';

/**
 * Wide and short, like the room the panel leaves it (about 2.5 : 1 on a 1280 x 585 screen), so the words, which scale
 * with the drawing, stay at 12 px or more there.
 */
export const VIEW = { width: 540, height: 212 } as const;

/** The corner where the two roads meet; every place is a step from it along the ground axes. */
const CORNER: Point = [262, 188];
const at = (u: number, v: number): Point => step(CORNER, u, v);

/** A box over the footprint `u0..u1` x `v0..v1`, `h` high. */
function plot(u0: number, u1: number, v0: number, v1: number, h: number): Box {
	return boxAt(at((u0 + u1) / 2, (v0 + v1) / 2), u1 - u0, v1 - v0, h);
}

/** The ground: two plates (the company's yard along its road, the town along the other), their top at road level. */
const SLAB = 6;
const sunk = (b: Box): Box => ({ ...b, y: b.y + SLAB });
export const PLATES: readonly Box[] = [
	sunk(plot(-58, 18, 60, 250, SLAB)),
	sunk(plot(-208, 18, -18, 60, SLAB))
];

/** The two roads, centre lines from end to end, and their half width. */
export const ROAD_HALF = 10;
export const ROADS: ReadonlyArray<readonly [Point, Point]> = [
	[at(-206, 0), at(ROAD_HALF, 0)],
	[at(0, -ROAD_HALF), at(0, 248)]
];

export interface Place {
	/** i18n key of its name */
	readonly label: string;
	readonly app: string;
	/** its building; the roof is a slab in the app's colour */
	readonly hall: Box;
	/** a chimney (the plant): a plain stack with a dark cap */
	readonly stack?: Box;
}

/**
 * Spaced so that no two name tags touch at any size (they scale with the drawing, so one layout is enough; the
 * e2e spec measures them at every fit screen).
 */
export const PLACES: readonly Place[] = [
	{
		label: 'auth.brand.scene.plant',
		app: 'home',
		hall: plot(-180, -138, 12, 48, 30),
		// on the left corner, clear of the label over the middle of the roof
		stack: plot(-178, -170, 14, 22, 52)
	},
	{ label: 'auth.brand.scene.godown', app: 'stock', hall: plot(-124, -82, 12, 52, 26) },
	{ label: 'auth.brand.scene.packing', app: 'orders', hall: plot(-68, -34, 12, 42, 18) },
	{ label: 'auth.brand.scene.dispatch', app: 'dispatch', hall: plot(-46, -12, 68, 104, 20) },
	{ label: 'auth.brand.scene.distributor', app: 'reports', hall: plot(-50, -12, 116, 150, 28) },
	{ label: 'auth.brand.scene.chemist', app: 'leads', hall: plot(-36, -12, 198, 226, 18) }
];

/** The roof slab on a hall, in the place's colour. */
export const ROOF = 4;

/** Where a place's label hangs: above the middle of its roof. */
export function labelAt(place: Place): Point {
	const [x, y] = topCenter(place.hall);
	return [x, y - ROOF];
}

/** Back to front: a place whose front corner is higher on the page stands behind the ones below it. */
export const PLACES_BACK_TO_FRONT: readonly Place[] = [...PLACES].sort(
	(p, q) => p.hall.y - q.hall.y
);

export interface Trip {
	readonly kind: VehicleKind;
	readonly from: Point;
	readonly via: Point;
	readonly to: Point;
	readonly app: string;
	readonly duration: number;
	readonly delay: number;
	/** i18n key of words riding with it; they ride under it, clear of the places' names */
	readonly label?: string;
}

/**
 * Who drives where. The back lanes carry the vans (plant to godown to packing; dispatch to the distributor and on to
 * the chemist), the front lane of the town road the rep on a bike. Each has its own round trip and starting point,
 * so the scene never moves in step.
 */
export const TRIPS: readonly Trip[] = [
	{
		kind: 'van',
		from: at(-158, 5),
		via: at(-103, 5),
		to: at(-51, 5),
		app: 'dispatch',
		duration: 34,
		delay: 4
	},
	{
		kind: 'van',
		from: at(-158, -5),
		via: at(-103, -5),
		to: at(-51, -5),
		app: 'dispatch',
		duration: 34,
		delay: 21
	},
	{
		kind: 'van',
		from: at(-5, 86),
		via: at(-5, 133),
		to: at(-5, 212),
		app: 'dispatch',
		duration: 38,
		delay: 21
	},
	{
		kind: 'bike',
		from: at(5, 28),
		via: at(5, 133),
		to: at(5, 212),
		app: 'team',
		duration: 30,
		delay: 12,
		label: 'auth.brand.scene.rep'
	}
];

/**
 * The sign-in panel's world: a pharma PCD business at a glance, in the scene's own units (the viewBox). Five places,
 * big enough to read (owner review 2026-11-28): the company's road runs down from the plant past the godown (where
 * stock is packed) to dispatch at the corner; there it turns up the town road to the distributor and the chemist.
 * Every place stands behind its road (inside the bend), so the order is simple: the ground, the places back to
 * front, the vehicles on the roads, then the names.
 *
 * Each name is an HTML tag (`WorldName`) at a fixed text size, not part of the drawing, so it stays readable
 * whatever scale the drawing has. A tag stands beside its building with the corner nearest it on a point of the
 * scene (so it grows away from the building), joined to the building by a short leader line; the field rep's
 * tag rides above the bike (over the roofs it passes, never over another name). The unit test proves, at the smallest scale that shows names, that no tag lies over
 * a building or another tag, that every tag is inside the drawing and that each is nearest its own building; as
 * the scale grows the tags only shrink toward their points, so it holds at every larger one.
 *
 * Pure data. `AuthArt` only paints it; the words are i18n keys.
 */
import {
	boxAt,
	nearestOnOutline,
	silhouette,
	step,
	type Anchor,
	type Box,
	type Point
} from '#lib/components/world/iso.ts';
import type { VehicleKind } from '#lib/components/world/vehicles.ts';

/**
 * Wide and short, like the room the panel leaves it (about 2.5 : 1 on a 1280 x 585 screen), so the words, which scale
 * with the drawing, stay at 12 px or more there.
 */
export const VIEW = { width: 540, height: 212 } as const;

/** The corner where the two roads meet; every place is a step from it along the ground axes. */
const CORNER: Point = [256, 188];
const at = (u: number, v: number): Point => step(CORNER, u, v);

/** A box over the footprint `u0..u1` x `v0..v1`, `h` high. */
function plot(u0: number, u1: number, v0: number, v1: number, h: number): Box {
	return boxAt(at((u0 + u1) / 2, (v0 + v1) / 2), u1 - u0, v1 - v0, h);
}

/** The ground: two plates (the company's yard along its road, the town along the other), their top at road level. */
const SLAB = 6;
const sunk = (b: Box): Box => ({ ...b, y: b.y + SLAB });
export const PLATES: readonly Box[] = [
	sunk(plot(-66, 18, 76, 214, SLAB)),
	sunk(plot(-206, 18, -16, 76, SLAB))
];

/** The two roads, centre lines from end to end, and their half width (two lanes of 7). */
export const ROAD_HALF = 14;
export const ROADS: ReadonlyArray<readonly [Point, Point]> = [
	[at(-204, 0), at(ROAD_HALF, 0)],
	[at(0, -ROAD_HALF), at(0, 212)]
];

/**
 * The smallest scale (screen px per scene unit) at which the names are shown: under it (a panel under 389 px wide)
 * they cannot stand without crowding each other, and `WorldStage` hides them (the drawing is decoration).
 */
export const MIN_SCALE = 0.72;

/** How a name tag is sized, in screen px (`WorldName`: the `--text-meta` size, `px-3 py-1.5`): for the layout's tests. */
export const NAME_TAG = { text: 13, padX: 12, padY: 6, glyph: 7.4 } as const;

/** The tag's width and height in px for words of `length` letters (an average glyph width, a little generous). */
export function nameTagPx(length: number): { width: number; height: number } {
	return {
		width: Math.ceil(length * NAME_TAG.glyph + 2 * NAME_TAG.padX),
		height: NAME_TAG.text + 2 * NAME_TAG.padY
	};
}

export interface Place {
	/** i18n key of its name */
	readonly label: string;
	readonly app: string;
	/** its building; the roof is a slab in the app's colour */
	readonly hall: Box;
	/** a chimney (the plant): a plain stack with a dark cap */
	readonly stack?: Box;
	/** its name tag: `anchor`, a corner or an edge of the tag, stands on the scene point `at` */
	readonly tag: { readonly at: Point; readonly anchor: Anchor };
}

const PLANT = plot(-194, -140, 20, 62, 40);
const GODOWN = plot(-116, -62, 20, 70, 28);
const DISPATCH = plot(-46, -16, 20, 60, 26);
/** tall, so its name sits level with its top in the open sky over the godown */
const DISTRIBUTOR = plot(-60, -16, 100, 146, 48);
const CHEMIST = plot(-40, -16, 170, 200, 24);

export const PLACES: readonly Place[] = [
	{
		label: 'auth.brand.scene.plant',
		app: 'home',
		hall: PLANT,
		stack: plot(-148, -140, 54, 62, 56),
		// beside its left wall, growing left
		tag: { at: [92, 91], anchor: 'tr' }
	},
	{
		label: 'auth.brand.scene.godown',
		app: 'stock',
		hall: GODOWN,
		// across the road from its front corner, growing left
		tag: { at: [204, 147], anchor: 'tr' }
	},
	{
		label: 'auth.brand.scene.dispatch',
		app: 'dispatch',
		hall: DISPATCH,
		// beside its right wall, growing right
		tag: { at: [304, 140], anchor: 'tl' }
	},
	{
		label: 'auth.brand.scene.distributor',
		app: 'reports',
		hall: DISTRIBUTOR,
		// in the sky over the godown, growing left from its roof's left corner
		tag: { at: [334, 37], anchor: 'br' }
	},
	{
		label: 'auth.brand.scene.chemist',
		app: 'leads',
		hall: CHEMIST,
		// over its roof, centred
		tag: { at: [421, 40], anchor: 'b' }
	}
];

/** The leader from a place's tag to the nearest point of its building (a hall or its chimney). */
export function leaderOf(place: Place): readonly [Point, Point] {
	const outlines = [place.hall, ...(place.stack ? [place.stack] : [])].map(silhouette);
	const ends = outlines.map((o) => nearestOnOutline(place.tag.at, o));
	const end = ends.reduce((best, p) =>
		Math.hypot(p[0] - place.tag.at[0], p[1] - place.tag.at[1]) <
		Math.hypot(best[0] - place.tag.at[0], best[1] - place.tag.at[1])
			? p
			: best
	);
	return [place.tag.at, end];
}

/** The roof slab on a hall, in the place's colour. */
export const ROOF = 4;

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
	/** i18n key of the name that rides above it */
	readonly label?: string;
}

/**
 * Who drives where. Two vans shuttle the company road (plant, godown, dispatch), one in each lane and half a trip
 * apart; one runs the town road's far lane (dispatch, distributor, chemist); the rep rides the near lane out to the
 * chemist. Each has its own round trip and starting point, so the scene never moves in step.
 */
export const TRIPS: readonly Trip[] = [
	{
		kind: 'van',
		from: at(-163, 7),
		via: at(-89, 7),
		to: at(-31, 7),
		app: 'dispatch',
		duration: 34,
		delay: 4
	},
	{
		kind: 'van',
		from: at(-163, -7),
		via: at(-89, -7),
		to: at(-31, -7),
		app: 'dispatch',
		duration: 34,
		delay: 21
	},
	{
		kind: 'van',
		from: at(-7, 40),
		via: at(-7, 123),
		to: at(-7, 185),
		app: 'dispatch',
		duration: 38,
		delay: 12
	},
	{
		kind: 'bike',
		from: at(7, 110),
		via: at(7, 140),
		to: at(7, 170),
		app: 'team',
		duration: 26,
		delay: 6,
		label: 'auth.brand.scene.rep'
	}
];

/** How far over the ground a rider's name hangs: clear of the rider's head. */
export const RIDER_LIFT = 23;

/** The tag that rides with a trip's vehicle: centred above where it starts (`WorldName` carries it along the road). */
export function riderTag(trip: Trip): { at: Point; anchor: Anchor } {
	return { at: [trip.from[0], trip.from[1] - RIDER_LIFT], anchor: 'b' };
}

/**
 * The sign-in panel's world: a pharma PCD business at a glance, in the scene's own units (the viewBox). Five places,
 * big enough to read (owner review 2026-11-28): the company's road runs down from the plant past the godown (where
 * stock is packed) to dispatch at the corner; there it turns up the town road to the distributor and the chemist.
 * Every place stands behind its road (inside the bend), so the order is simple: the ground, the places back to
 * front, the vehicles on the roads, then the names.
 *
 * Each name sits on a tag BESIDE its building, joined to it by a leader line, never over a roof or another tag:
 * level with it in open sky where there is room, otherwise in front of it across the road. The field rep's tag
 * rides under the bike on the near lane of the town road, a band no other name uses. The unit test proves all of it
 * in scene units; the tags scale with the drawing, so it holds at every screen size.
 *
 * Pure data. `AuthArt` only paints it; the words are i18n keys.
 */
import { boxAt, footprint, step, type Box, type Point } from '#lib/components/world/iso.ts';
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

/** A corner of a box's footprint (`l`eft, `f`ront, `r`ight), `z` up its wall. */
function corner(box: Box, which: 'l' | 'f' | 'r', z: number): Point {
	const [x, y] = footprint(box)[which];
	return [x, y - z];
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

/** How far a level tag stands from its building. */
export const REACH = 8;

export interface Place {
	/** i18n key of its name */
	readonly label: string;
	readonly app: string;
	/** its building; the roof is a slab in the app's colour */
	readonly hall: Box;
	/** a chimney (the plant): a plain stack with a dark cap */
	readonly stack?: Box;
	/** its name tag: level with `at` on one side, or centred at `tagAt` (in front, across the road) */
	readonly tag: { readonly at: Point; readonly side?: 'left' | 'right'; readonly tagAt?: Point };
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
		tag: { at: corner(PLANT, 'l', 26), side: 'left' }
	},
	{
		label: 'auth.brand.scene.godown',
		app: 'stock',
		hall: GODOWN,
		tag: { at: corner(GODOWN, 'f', 4), tagAt: [77, 159] }
	},
	{
		label: 'auth.brand.scene.dispatch',
		app: 'dispatch',
		hall: DISPATCH,
		tag: { at: corner(DISPATCH, 'f', 4), tagAt: [167, 189] }
	},
	{
		label: 'auth.brand.scene.distributor',
		app: 'reports',
		hall: DISTRIBUTOR,
		// level with its roof's left corner, in the sky over the godown
		tag: { at: corner(DISTRIBUTOR, 'l', 46), tagAt: [235, 55] }
	},
	{
		label: 'auth.brand.scene.chemist',
		app: 'leads',
		hall: CHEMIST,
		tag: { at: corner(CHEMIST, 'r', 10), side: 'right' }
	}
];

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
	/** i18n key of words riding with it; they ride under it, clear of the places' names */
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

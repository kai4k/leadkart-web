/**
 * The campus: where each building, queue and van stands in the world (the geometry of Pebble World's "campus",
 * in the scene's own units). Pure data plus two small rules, so the art is a list of boxes and the Home only
 * says WHICH are there and how full their queues are.
 */
import { lifted, topCenter, type Box, type Point } from '#lib/components/world/iso.ts';
import type { Station, StationKey } from './schemas.ts';

export const SCENE = { width: 1150, height: 664 } as const;

/** The ground: the plate, the isle on it, the outcrop the road leaves from. */
export const GROUND = {
	plate: { x: 656, y: 634.6, a: 643.8, b: 411.8, h: 13 },
	isle: { x: 656, y: 589.7, a: 580, b: 348, h: 37.7 },
	outcrop: { x: 1109.9, y: 612.2, a: 272.6, b: 43.5, h: 14.5 }
} as const satisfies Record<string, Box>;

/** Parking lots (ground quads) and the road (from the gate to the way out). */
export const LOTS: ReadonlyArray<readonly [Point, Point, Point, Point]> = [
	[
		[479.1, 121.4],
		[641.5, 202.6],
		[540, 253.3],
		[377.6, 172.1]
	],
	[
		[647.3, 217.1],
		[803.9, 295.4],
		[714, 340.3],
		[557.4, 262]
	],
	[
		[812.6, 302.6],
		[963.4, 378],
		[876.4, 421.5],
		[725.6, 346.1]
	],
	[
		[261.6, 234.5],
		[397.9, 302.6],
		[302.2, 350.5],
		[165.9, 282.3]
	],
	[
		[522.6, 365],
		[664.7, 436],
		[548.7, 494],
		[406.6, 423]
	]
];
/** The road out, as `WorldRoad` draws it: its centre line from the gate to the way out, and its half width. */
export const ROAD = {
	from: [279, 160.5] as Point,
	to: [1131.6, 586.8] as Point,
	half: 17.4,
	/** the dashes stop short of both ends, and are thicker than the sign-in world's (this scene is twice as big) */
	inset: 14.5,
	dash: { width: 2.6, on: 8, off: 12 }
} as const;

/** A building: its walls, and the roof slab in its app's colour. */
export interface Building {
	readonly key: StationKey;
	readonly walls: readonly Box[];
	readonly roof: readonly Box[];
}

export const BUILDINGS: readonly Building[] = [
	{
		key: 'leads',
		walls: [
			{ x: 354.4, y: 175, a: 23.2, b: 23.2, h: 72.5 },
			{ x: 284.8, y: 209.8, a: 23.2, b: 23.2, h: 72.5 }
		],
		roof: [{ x: 284.8, y: 141.4, a: 31.3, b: 100.9, h: 13.4 }]
	},
	{
		key: 'orders',
		walls: [{ x: 519.7, y: 254.8, a: 145, b: 104.4, h: 42.1 }],
		roof: [lifted({ x: 519.7, y: 254.8, a: 145, b: 104.4, h: 6 }, 42.1)]
	},
	{
		key: 'stock',
		walls: [{ x: 693.7, y: 341.7, a: 139.2, b: 92.8, h: 60.9 }],
		roof: [{ x: 693.7, y: 283.2, a: 143.8, b: 97.4, h: 4.7 }]
	},
	{
		key: 'dispatch',
		walls: [{ x: 774.9, y: 367.9, a: 37.7, b: 75.4, h: 36.3 }],
		roof: [{ x: 899.6, y: 362.9, a: 94.5, b: 48.1, h: 5.2 }]
	},
	{
		key: 'team',
		walls: [
			{ x: 258.7, y: 318.5, a: 72.5, b: 75.4, h: 49.3 },
			{ x: 302.2, y: 340.3, a: 43.5, b: 49.3, h: 26.1 }
		],
		roof: [{ x: 302.2, y: 316.5, a: 47.6, b: 53.4, h: 4 }]
	},
	{
		key: 'payments',
		walls: [
			{ x: 569, y: 473.7, a: 121.8, b: 75.4, h: 34.8 },
			{ x: 566.1, y: 417.2, a: 87, b: 46.4, h: 9.3 }
		],
		roof: [{ x: 551.6, y: 450.5, a: 127.6, b: 98.6, h: 5.8 }]
	}
];

/** The dispatch depot's canopy posts (thin boxes). */
export const POSTS: readonly Box[] = [
	{ x: 816.7, y: 358, a: 3.5, b: 3.4, h: 40.6 },
	{ x: 853.2, y: 339.7, a: 3.5, b: 3.5, h: 40.6 },
	{ x: 899.6, y: 399.5, a: 3.5, b: 3.5, h: 40.6 },
	{ x: 936.1, y: 381.2, a: 3.4, b: 3.5, h: 40.6 }
];

/** The shape of one parcel (a carton) and of an unpaid invoice (a flat stack). */
export const PARCEL = { a: 7.5, b: 5.8, h: 5.8 } as const;
export const INVOICE = { a: 11.6, b: 7.5, h: 2.6 } as const;

/** Where the queue in front of a station stands: the first slots fill first. */
export const QUEUE_SLOTS: Partial<Record<StationKey, readonly Point[]>> = {
	leads: [
		[352.7, 192.1],
		[344, 196.5],
		[335.3, 200.8],
		[365.4, 198.5],
		[356.7, 202.8],
		[348, 207.2],
		[378.2, 204.9],
		[369.5, 209.2],
		[360.8, 213.6],
		[390.9, 211.3],
		[382.2, 215.6]
	],
	orders: [
		[529.6, 280.6],
		[520.9, 284.9],
		[512.2, 289.3],
		[542.3, 286.9],
		[533.6, 291.3],
		[524.9, 295.6],
		[555.1, 293.3]
	],
	stock: [
		[706.5, 369],
		[697.8, 373.4],
		[689.1, 377.7],
		[719.2, 375.4],
		[710.5, 379.7]
	],
	payments: [
		[432.7, 435.1],
		[449.5, 443.5],
		[466.3, 452],
		[483.2, 460.4],
		[500, 468.8],
		[516.8, 477.2],
		[533.6, 485.6]
	]
};

/** Trees: a trunk and a crown, standing where the shadows are. */
export const TREES: readonly Point[] = [
	[260.3, 216.1],
	[488.9, 324.8],
	[730.1, 451],
	[915.2, 401.7],
	[816.2, 297.2],
	[391.2, 356.9],
	[689, 497.4],
	[138, 259.6],
	[344.4, 374.2],
	[617.4, 504.8]
];

/**
 * The vans on the road out: the ground point of slot 0 (on the road's centre line), and the step to the next slot.
 * The vans are the shared world's (`vehicleParts`), parked and facing the way out (down the road, `+u`).
 */
export const VAN = {
	first: [949, 495.5] as Point,
	step: [43.3, 21.65] as Point,
	heading: '+u',
	slots: 4
} as const;

/** What a slot of the queue holds: a late parcel (red), one waiting over a day (amber), or an ordinary one. */
export type ParcelTone = 'late' | 'over' | 'plain';

/** The queue a station draws: late ones first, then the over-a-day ones, then the plain ones, up to the slots there are. */
export function queueOf(station: Station): Array<{ at: Point; tone: ParcelTone }> {
	const slots = QUEUE_SLOTS[station.key] ?? [];
	const { waiting, over_24h, late } = station.queue;
	const total = Math.min(slots.length, Math.max(waiting, over_24h + late));
	return slots.slice(0, total).map((at, i) => ({
		at,
		tone: i < late ? 'late' : i < late + over_24h ? 'over' : 'plain'
	}));
}

/** The vans to draw (the late ones first; the scene has room for four). */
export function vansOf<T extends { id: string; late_days: number }>(vans: readonly T[]): T[] {
	return [...vans]
		.sort((a, b) => b.late_days - a.late_days || a.id.localeCompare(b.id))
		.slice(0, VAN.slots);
}

/** Where slot `i` of the road stands. */
export function vanAt(i: number): Point {
	return [VAN.first[0] + VAN.step[0] * i, VAN.first[1] + VAN.step[1] * i];
}

/** The point a station's label hangs from: the top of its tallest wall. */
export function labelAnchor(building: Building): Point {
	const tallest = [...building.walls].sort((p, q) => q.h - p.h)[0];
	if (!tallest) return [0, 0];
	const [x, y] = topCenter(tallest);
	return [x, y - (building.roof.length > 0 ? 6 : 0)];
}

/** The part of the scene a set of stations needs: the whole campus, or the part without the staff buildings. */
export function viewRectOf(keys: readonly StationKey[]): {
	x: number;
	y: number;
	w: number;
	h: number;
} {
	const staff = keys.includes('leads') || keys.includes('team') || keys.includes('payments');
	return staff
		? { x: 0, y: 0, w: SCENE.width, h: SCENE.height }
		: { x: 230, y: 60, w: 920, h: 604 };
}

/** The same as an SVG `viewBox` string. */
export function viewBoxOf(keys: readonly StationKey[]): string {
	const { x, y, w, h } = viewRectOf(keys);
	return `${x} ${y} ${w} ${h}`;
}

/** A scene point as percentages of the visible part, for HTML labels laid over the drawing. */
export function percentOf(rect: { x: number; y: number; w: number; h: number }, at: Point) {
	return { left: ((at[0] - rect.x) / rect.w) * 100, top: ((at[1] - rect.y) / rect.h) * 100 };
}

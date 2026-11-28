/**
 * The vehicles of the isometric world, as boxes: a delivery van (a plain cargo body and a lower cab in its colour at
 * the end it drives toward) and a field rep's bike (a frame on two wheels with a rider). One pure function turns a
 * kind, a ground point and a heading into the parts to draw, back to front, so the component only paints them.
 */
import { boxAt, lifted, step, type Box, type Heading, type Point } from './iso.ts';

export type VehicleKind = 'van' | 'bike';
/** `body` and `frame` are neutral; `cab` and `rider` wear the vehicle's colour. */
export type PartRole = 'body' | 'cab' | 'frame' | 'rider';

export interface VehicleParts {
	/** back to front */
	readonly boxes: ReadonlyArray<{ readonly role: PartRole; readonly box: Box }>;
	/** the ground points under the wheels on the side the viewer sees */
	readonly wheels: readonly Point[];
	/** a wheel's radii, and how far its centre stands off the ground */
	readonly wheel: { readonly rx: number; readonly ry: number; readonly z: number };
	/** the rider's head (a bike) and its radius */
	readonly head?: { readonly at: Point; readonly r: number };
	/** where a label riding with it hangs from */
	readonly top: Point;
}

/** Scene units: sized to read at a glance on a 1280 x 585 screen. The body rides on its wheels (`lift`). */
const VAN = {
	length: 30,
	width: 12,
	height: 13,
	cab: 9,
	cabHeight: 10,
	lift: 2,
	axle: 9.5,
	wheel: { rx: 2.6, ry: 3.1, z: 2.2 }
};
const BIKE = {
	length: 15,
	width: 3,
	height: 3.4,
	lift: 3.4,
	rider: 4,
	riderHeight: 8,
	axle: 5.4,
	head: 3,
	wheel: { rx: 2.6, ry: 3.2, z: 3 }
};

/** The ground point `t` ahead of `at` along the heading, and `side` across it. */
function ahead(at: Point, h: Heading, t: number, side = 0): Point {
	const s = h[0] === '+' ? t : -t;
	return h[1] === 'u' ? step(at, s, side) : step(at, side, s);
}

/** A box `len` long along the heading and `wid` across, centred `t` ahead of `at`, standing `z` off the ground. */
function part(
	at: Point,
	h: Heading,
	t: number,
	len: number,
	wid: number,
	height: number,
	z: number
): Box {
	const c = ahead(at, h, t);
	const box = h[1] === 'u' ? boxAt(c, len, wid, height) : boxAt(c, wid, len, height);
	return lifted(box, z);
}

/** Toward the viewer (down the screen) the front of a vehicle is nearer than its back, so it is drawn last. */
const frontIsNearer = (h: Heading): boolean => h === '+u' || h === '-v';

/** The wheels sit on the long side the viewer sees: the `-v` side of a run along u, the `+u` side of one along v. */
function wheels(at: Point, h: Heading, axle: number, side: number): Point[] {
	const across = h[1] === 'u' ? -side : side;
	return [ahead(at, h, -axle, across), ahead(at, h, axle, across)];
}

function van(at: Point, h: Heading): VehicleParts {
	const { length, width, height, cab, cabHeight, lift, axle } = VAN;
	const body = {
		role: 'body',
		box: part(at, h, -cab / 2, length - cab, width, height, lift)
	} as const;
	const front = {
		role: 'cab',
		box: part(at, h, length / 2 - cab / 2, cab, width - 1, cabHeight, lift)
	} as const;
	const c = ahead(at, h, -cab / 2);
	return {
		boxes: frontIsNearer(h) ? [body, front] : [front, body],
		wheels: wheels(at, h, axle, width / 2),
		wheel: VAN.wheel,
		top: [c[0], c[1] - lift - height]
	};
}

function bike(at: Point, h: Heading): VehicleParts {
	const { length, width, height, lift, rider, riderHeight, axle, head } = BIKE;
	const seat = lift + height;
	const r = ahead(at, h, -1);
	const crown = r[1] - seat - riderHeight;
	return {
		boxes: [
			{ role: 'frame', box: part(at, h, 0, length, width, height, lift) },
			{ role: 'rider', box: part(at, h, -1, rider, rider, riderHeight, seat) }
		],
		wheels: wheels(at, h, axle, 0),
		wheel: BIKE.wheel,
		head: { at: [r[0], crown - head + 0.5], r: head },
		top: [r[0], crown - 2 * head]
	};
}

const DRAW: Record<VehicleKind, (at: Point, h: Heading) => VehicleParts> = { van, bike };

/** The parts of a vehicle standing at `at` and facing `h`. */
export function vehicleParts(kind: VehicleKind, at: Point, h: Heading): VehicleParts {
	return DRAW[kind](at, h);
}

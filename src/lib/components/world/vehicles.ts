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
	/** the rider's head (a bike) */
	readonly head?: Point;
	/** where a label riding with it hangs from */
	readonly top: Point;
}

/** Scene units. The body rides on its wheels (`lift`). */
const VAN = { length: 22, width: 10, height: 10, cab: 7, cabHeight: 7.5, lift: 1.5, axle: 6.5 };
const BIKE = {
	length: 10,
	width: 2.4,
	height: 2.6,
	lift: 2.4,
	rider: 3,
	riderHeight: 6,
	axle: 3.6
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
		top: [c[0], c[1] - lift - height]
	};
}

function bike(at: Point, h: Heading): VehicleParts {
	const { length, width, height, lift, rider, riderHeight, axle } = BIKE;
	const seat = lift + height;
	const r = ahead(at, h, -0.8);
	return {
		boxes: [
			{ role: 'frame', box: part(at, h, 0, length, width, height, lift) },
			{ role: 'rider', box: part(at, h, -0.8, rider, rider, riderHeight, seat) }
		],
		wheels: wheels(at, h, axle, 0),
		head: [r[0], r[1] - seat - riderHeight - 2],
		top: [r[0], r[1] - seat - riderHeight - 4]
	};
}

const DRAW: Record<VehicleKind, (at: Point, h: Heading) => VehicleParts> = { van, bike };

/** The parts of a vehicle standing at `at` and facing `h`. */
export function vehicleParts(kind: VehicleKind, at: Point, h: Heading): VehicleParts {
	return DRAW[kind](at, h);
}

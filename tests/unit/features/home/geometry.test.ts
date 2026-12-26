/**
 * The pure geometry behind the world and the charts: the isometric box, the campus queues and vans, the pins, the
 * route curve and the two small charts. A drawing is only as right as the numbers under it.
 */
import { describe, expect, it } from 'vitest';
import { homeSummary } from '../../../support/home-fixtures.ts';
import {
	boxFaces,
	footprint,
	headingOf,
	lifted,
	strip,
	topCenter
} from '#lib/components/world/iso.ts';
import { vehicleParts } from '#lib/components/world/vehicles.ts';
import { barHeights } from '#lib/components/data/charts/bar-heights.ts';
import {
	BUILDINGS,
	QUEUE_SLOTS,
	ROAD,
	VAN,
	queueOf,
	vanAt,
	vansOf,
	viewBoxOf,
	viewRectOf
} from '#lib/features/home/campus-layout.ts';
import { initialStation, pinsOf, vanPinsOf } from '#lib/features/home/campus-pins.ts';

describe('isometric boxes', () => {
	it('reproduces the reference orders hall: its three faces from the front corner and the lengths', () => {
		const faces = boxFaces({ x: 519.7, y: 254.8, a: 145, b: 104.4, h: 42.1 });
		// left wall: left corner, front corner, then both lifted by the height (the reference polygon)
		expect(faces.left).toBe('374.7,182.3 519.7,254.8 519.7,212.7 374.7,140.2');
		expect(faces.right).toBe('519.7,254.8 624.1,202.6 624.1,160.5 519.7,212.7');
		expect(faces.top).toBe('374.7,140.2 519.7,212.7 624.1,160.5 479.1,88');
	});

	it('finds the four corners of a footprint and the middle of the top', () => {
		const box = { x: 100, y: 100, a: 40, b: 20, h: 10 };
		const { f, l, r, k } = footprint(box);
		expect(f).toEqual([100, 100]);
		expect(l).toEqual([60, 80]);
		expect(r).toEqual([120, 90]);
		expect(k).toEqual([80, 70]);
		// the middle of the diamond: halfway between the left and right corners, then lifted by the height
		expect(topCenter(box)).toEqual([90, 85 - 10]);
	});

	it('lifts a box straight up by its height', () => {
		expect(lifted({ x: 5, y: 50, a: 1, b: 1, h: 1 }, 12).y).toBe(38);
	});
});

describe('the campus', () => {
	const campus = homeSummary('owner').widgets.campus!;

	it('puts late parcels first, then the amber ones, then the plain ones, up to the slots there are', () => {
		const payments = campus.stations.find((s) => s.key === 'payments')!;
		const tones = queueOf(payments).map((q) => q.tone);
		expect(tones).toEqual(['late', 'late', 'late', 'plain', 'plain', 'plain', 'plain']);
		const leads = campus.stations.find((s) => s.key === 'leads')!;
		expect(queueOf(leads)).toHaveLength(11);
		expect(queueOf(leads).filter((q) => q.tone === 'over')).toHaveLength(3);
	});

	it('never draws more parcels than the station has slots, and none for a station without a queue', () => {
		const flood = {
			key: 'orders',
			count: 99,
			attention: 0,
			queue: { waiting: 500, over_24h: 0, late: 0 }
		} as const;
		expect(queueOf(flood)).toHaveLength(QUEUE_SLOTS.orders!.length);
		expect(queueOf({ ...flood, key: 'dispatch' })).toEqual([]);
	});

	it('draws the late vans first and only as many as the road has room for', () => {
		const many = Array.from({ length: 7 }, (_, i) => ({
			id: `CN-${i}`,
			late_days: i === 5 ? 3 : 0
		}));
		const shown = vansOf(many);
		expect(shown).toHaveLength(VAN.slots);
		expect(shown[0]!.id).toBe('CN-5');
		expect(vanAt(0)).toEqual([...VAN.first]);
		expect(vanAt(1)[0]).toBeCloseTo(VAN.first[0] + VAN.step[0]);
	});

	it('parks the vans on the road, one behind another along it, facing the way out', () => {
		// the road runs along the u axis (2:1 down-right) and the vans stand on its centre line
		expect(headingOf(ROAD.from, ROAD.to)).toBe(VAN.heading);
		const vans = Array.from({ length: VAN.slots }, (_, i) => vanAt(i));
		for (const [x, y] of vans) {
			expect(y - ROAD.from[1] - (x - ROAD.from[0]) / 2, 'on the centre line').toBeCloseTo(0, 0);
			expect(x).toBeGreaterThan(ROAD.from[0]);
			expect(x).toBeLessThan(ROAD.to[0]);
		}
		// a whole van (the shared one) is shorter than the step to the next, so none overlaps
		const van = vehicleParts('van', [0, 0], VAN.heading);
		expect(van.boxes.reduce((n, p) => n + p.box.a, 0)).toBeLessThan(VAN.step[0]);
	});

	it('draws the road with the shared strip: its first corner is the old hand-written quad', () => {
		expect(strip(ROAD.from, ROAD.to, ROAD.half).startsWith('261.6,169.2 ')).toBe(true);
	});

	it('shows the whole campus when a staff building is in the data, the depot end alone when not', () => {
		expect(viewRectOf(['orders', 'leads'])).toMatchObject({ x: 0, w: 1150 });
		expect(viewRectOf(['orders', 'stock', 'dispatch']).x).toBeGreaterThan(0);
		expect(viewBoxOf(['team'])).toBe('0 0 1150 664');
	});

	it('hangs one pin per station that is in the data, inside the visible scene', () => {
		const pins = pinsOf(campus);
		expect(pins.map((p) => p.key).sort()).toEqual(
			['dispatch', 'leads', 'orders', 'payments', 'stock', 'team'].sort()
		);
		for (const pin of pins) {
			expect(pin.left, pin.key).toBeGreaterThan(0);
			expect(pin.left, pin.key).toBeLessThan(100);
			expect(pin.top, pin.key).toBeGreaterThan(0);
			expect(pin.top, pin.key).toBeLessThan(100);
		}
		const office = homeSummary('office').widgets.campus!;
		expect(
			pinsOf(office)
				.map((p) => p.key)
				.sort()
		).toEqual(['dispatch', 'orders', 'stock']);
	});

	it('colours attention by risk: late and overdue are red, waiting is amber, none has no chip', () => {
		const byKey = Object.fromEntries(pinsOf(campus).map((p) => [p.key, p.attention]));
		expect(byKey.payments).toEqual({ tone: 'danger', count: 3 });
		expect(byKey.dispatch).toEqual({ tone: 'danger', count: 2 });
		expect(byKey.orders).toEqual({ tone: 'warning', count: 3 });
		expect(byKey.leads).toBeNull();
	});

	it('hangs a label under each van drawn and opens on the station with a card', () => {
		expect(vanPinsOf(campus)).toHaveLength(4);
		expect(vanPinsOf(campus)[0]).toMatchObject({ city: 'Latur', lateDays: 2 });
		expect(initialStation(campus)).toBe('payments');
		expect(initialStation(homeSummary('office').widgets.campus!)).toBe('dispatch');
	});

	it('has a building for every station key and each stands on the isle', () => {
		expect(BUILDINGS.map((b) => b.key).sort()).toEqual([
			'dispatch',
			'leads',
			'orders',
			'payments',
			'stock',
			'team'
		]);
		for (const b of BUILDINGS) expect(b.walls.length).toBeGreaterThan(0);
	});
});

describe('the charts', () => {
	it('draws bars relative to the best day and keeps an empty week flat', () => {
		expect(barHeights([0, 50, 100])).toEqual([0, 0.5, 1]);
		expect(barHeights([0, 0, 0])).toEqual([0, 0, 0]);
	});
});

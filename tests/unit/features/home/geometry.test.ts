/**
 * The pure geometry behind the world and the charts: the isometric box, the campus queues and vans, the pins, the
 * route curve and the two small charts. A drawing is only as right as the numbers under it.
 */
import { describe, expect, it } from 'vitest';
import { homeSummary } from '../../../support/home-fixtures.ts';
import { boxFaces, footprint, lifted, topCenter } from '#lib/components/world/iso.ts';
import {
	aheadPercent,
	barHeights,
	CHART,
	neededPerDay,
	salesChart
} from '#lib/features/home/charts.ts';
import {
	BUILDINGS,
	QUEUE_SLOTS,
	VAN,
	queueOf,
	vanAt,
	vansOf,
	viewBoxOf,
	viewRectOf
} from '#lib/features/home/campus-layout.ts';
import { initialStation, pinsOf, vanPinsOf } from '#lib/features/home/campus-pins.ts';
import {
	nearbyPoints,
	pathThrough,
	routePoints,
	ROUTE_VIEW
} from '#lib/features/home/route-layout.ts';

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

describe('the route curve', () => {
	it('spreads the stops evenly from the start to the end of the curve', () => {
		const points = routePoints(5);
		expect(points).toHaveLength(5);
		expect(points[0]).toEqual([96, 292]);
		expect(points[4]).toEqual([548, 276]);
		for (const [x, y] of points) {
			expect(x).toBeGreaterThanOrEqual(0);
			expect(x).toBeLessThanOrEqual(ROUTE_VIEW.width);
			expect(y).toBeGreaterThanOrEqual(0);
			expect(y).toBeLessThanOrEqual(ROUTE_VIEW.height);
		}
	});
	it('handles none, one and many', () => {
		expect(routePoints(0)).toEqual([]);
		expect(routePoints(1)).toHaveLength(1);
		expect(routePoints(8)).toHaveLength(8);
	});
	it('draws a path through the points and spots for nearby leads, never more than it has', () => {
		expect(pathThrough([])).toBe('');
		expect(pathThrough([[1, 2]])).toBe('M1,2');
		expect(
			pathThrough([
				[0, 0],
				[10, 10],
				[20, 0]
			])
		).toBe('M0,0 Q10,10 15,5 L20,0');
		expect(nearbyPoints(2)).toHaveLength(2);
		expect(nearbyPoints(99).length).toBeLessThanOrEqual(4);
	});
});

describe('the charts', () => {
	const sales = homeSummary('owner').widgets.sales_target!;

	it('compares with last month in whole percent', () => {
		expect(aheadPercent(sales)).toBe(12);
		expect(aheadPercent({ sold_paise: 50, previous_pace_paise: 100 })).toBe(-50);
		expect(aheadPercent({ sold_paise: 50, previous_pace_paise: 0 })).toBe(0);
	});

	it('says what each remaining day must sell, or nothing once the goal is met or the month is over', () => {
		expect(neededPerDay(sales)).toBe(Math.ceil((240000000 - 184000000) / 6));
		expect(neededPerDay({ ...sales, sold_paise: sales.goal_paise })).toBeNull();
		expect(neededPerDay({ ...sales, day: 30 })).toBeNull();
	});

	it('keeps the sales line inside the plot, with the goal at the top and today at the end of the line', () => {
		const chart = salesChart(sales);
		expect(chart.goalY).toBe(CHART.top);
		expect(chart.line.startsWith('M')).toBe(true);
		expect(chart.today.x).toBeGreaterThan(CHART.left);
		expect(chart.today.x).toBeLessThan(CHART.width);
		expect(chart.today.y).toBeGreaterThan(chart.goalY);
		expect(chart.yTicks.map((t) => t.paise)).toEqual([0, 120000000, 240000000]);
		expect(chart.xTicks.at(-1)?.day).toBe(30);
		expect(chart.area.endsWith('Z')).toBe(true);
	});

	it('survives a month with no sales yet', () => {
		const chart = salesChart({ ...sales, sold_paise: 0, series: [] });
		expect(chart.line).toBe('');
		expect(chart.area).toBe('');
		expect(Number.isFinite(chart.today.x)).toBe(true);
	});

	it('draws bars relative to the best day and keeps an empty week flat', () => {
		expect(barHeights([0, 50, 100])).toEqual([0, 0.5, 1]);
		expect(barHeights([0, 0, 0])).toEqual([0, 0, 0]);
	});
});

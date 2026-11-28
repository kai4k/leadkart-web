/**
 * The sign-in world's layout (`layouts/auth-scene.ts`), in the scene's own units (owner review 2026-11-28: "bigger,
 * labels beside"): five places, each name on a tag BESIDE its building, never over any building (a roof, a wall, a
 * chimney) nor over another tag, all inside the drawing; the field rep's tag, which rides with the bike, never
 * crosses a building or a place's tag anywhere on its road; every trip runs straight along one road. The tags scale
 * with the drawing, so what holds here holds at every screen size (the e2e spec measures the painted result too).
 */
import { describe, expect, it } from 'vitest';
import {
	TAG,
	footprint,
	headingOf,
	tagWidth,
	type Box,
	type Point
} from '#lib/components/world/iso.ts';
import { vehicleParts } from '#lib/components/world/vehicles.ts';
import { PLACES, REACH, TRIPS, VIEW } from '#lib/layouts/auth-scene.ts';
import en from '../../../src/lib/i18n/locales/en.json';

type Rect = { left: number; right: number; top: number; bottom: number };

const words = (key: string): string => {
	const leaf = key.split('.').at(-1) as keyof typeof en.auth.brand.scene;
	return en.auth.brand.scene[leaf];
};
const H = TAG.size * TAG.height;

function rectAt([x, y]: Point, text: string): Rect {
	const w = tagWidth(text);
	return { left: x - w / 2, right: x + w / 2, top: y - H / 2, bottom: y + H / 2 };
}

/** Where WorldLabel puts a place's tag. */
function placeTag(p: (typeof PLACES)[number]): Rect {
	const text = words(p.label);
	const { at, side, tagAt } = p.tag;
	if (tagAt) return rectAt(tagAt, text);
	const w = tagWidth(text);
	const dx = side === 'left' ? -REACH - w / 2 : REACH + w / 2;
	return rectAt([at[0] + dx, at[1]], text);
}

/** The outline a box makes on screen: its two ground corners in front, and its top. */
function silhouette(b: Box): Point[] {
	const { f, l, r, k } = footprint(b);
	const up = (p: Point): Point => [p[0], p[1] - b.h];
	return [l, f, r, up(r), up(k), up(l)];
}

/** Separating axis test: an axis-aligned rect against a convex polygon. */
function hits(rect: Rect, poly: Point[]): boolean {
	const box: Point[] = [
		[rect.left, rect.top],
		[rect.right, rect.top],
		[rect.right, rect.bottom],
		[rect.left, rect.bottom]
	];
	const axes: Point[] = [
		[1, 0],
		[0, 1]
	];
	poly.forEach((p, i) => {
		const q = poly[(i + 1) % poly.length]!;
		axes.push([q[1] - p[1], p[0] - q[0]]);
	});
	return axes.every(([ax, ay]) => {
		const proj = (pts: Point[]) => pts.map(([x, y]) => x * ax + y * ay);
		const a = proj(box);
		const b = proj(poly);
		return Math.max(...a) > Math.min(...b) && Math.max(...b) > Math.min(...a);
	});
}

const apart = (p: Rect, q: Rect): boolean =>
	p.right <= q.left || q.right <= p.left || p.bottom <= q.top || q.bottom <= p.top;

const buildings = PLACES.flatMap((p) => [p.hall, ...(p.stack ? [p.stack] : [])]).map(silhouette);
const tags = PLACES.map((p) => ({ key: p.label, rect: placeTag(p) }));

describe('the sign-in world layout', () => {
	it('names five places, the story of the business in order', () => {
		expect(PLACES.map((p) => words(p.label))).toEqual([
			'Plant',
			'Godown & packing',
			'Dispatch',
			'Distributor',
			'Chemist'
		]);
	});

	it('no tag lies over any building, and no two tags touch', () => {
		// the checker itself: a tag on a building's front corner hits it, one far off does not
		const plant = PLACES[0]!.hall;
		expect(hits(rectAt(footprint(plant).f, 'x'), silhouette(plant))).toBe(true);
		expect(hits(rectAt([plant.x + 300, plant.y], 'x'), silhouette(plant))).toBe(false);
		for (const t of tags) {
			buildings.forEach((b, i) =>
				expect(hits(t.rect, b), `${t.key} over building ${i}`).toBe(false)
			);
		}
		for (const [i, p] of tags.entries()) {
			for (const q of tags.slice(i + 1))
				expect(apart(p.rect, q.rect), `${p.key} / ${q.key}`).toBe(true);
		}
	});

	it('every tag is inside the drawing', () => {
		for (const { key, rect } of tags) {
			expect(rect.left, key).toBeGreaterThanOrEqual(0);
			expect(rect.right, key).toBeLessThanOrEqual(VIEW.width);
			expect(rect.top, key).toBeGreaterThanOrEqual(0);
			expect(rect.bottom, key).toBeLessThanOrEqual(VIEW.height);
		}
	});

	it('the riding tag (the field rep) crosses no building and no place tag anywhere on its road', () => {
		const riders = TRIPS.filter((t) => t.label);
		expect(riders.map((t) => words(t.label!))).toEqual(['Field rep']);
		for (const t of riders) {
			const text = words(t.label!);
			for (let i = 0; i <= 40; i++) {
				const s = i / 40;
				const at: Point = [
					t.from[0] + (t.to[0] - t.from[0]) * s,
					t.from[1] + (t.to[1] - t.from[1]) * s
				];
				const rect = rectAt([at[0], at[1] + TAG.lift + H / 2], text);
				expect(rect.bottom, 'inside the drawing').toBeLessThanOrEqual(VIEW.height);
				buildings.forEach((b, j) =>
					expect(hits(rect, b), `rep at ${s} over building ${j}`).toBe(false)
				);
				for (const p of tags) expect(apart(rect, p.rect), `rep at ${s} / ${p.key}`).toBe(true);
			}
		}
	});

	it('every trip runs straight along one road, its stop between its two ends', () => {
		for (const t of TRIPS) {
			const out = headingOf(t.from, t.to);
			expect(headingOf(t.from, t.via)).toBe(out);
			expect(headingOf(t.via, t.to)).toBe(out);
			// on the line: a 2:1 run, |dy| = |dx| / 2
			expect(Math.abs(t.to[1] - t.from[1])).toBeCloseTo(Math.abs(t.to[0] - t.from[0]) / 2, 5);
		}
	});

	it('the vans are big against the drawing: one van is at least a twentieth of its width', () => {
		const van = vehicleParts('van', [0, 0], '+u');
		const length = van.boxes.reduce((n, p) => n + p.box.a, 0);
		expect(length * 20).toBeGreaterThanOrEqual(VIEW.width);
	});
});

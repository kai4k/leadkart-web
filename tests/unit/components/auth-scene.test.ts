/**
 * The sign-in world's layout (`layouts/auth-scene.ts`), in the scene's own units. The names are HTML tags at a fixed
 * text size (owner review 2026-11-28: "bigger, labels beside"; final review FA-I2), so a tag takes more of the
 * drawing the smaller the drawing is. Each tag grows from one point of the scene (its anchor), so a tag at a larger
 * scale lies inside the same tag at a smaller one: what holds at `MIN_SCALE`, the smallest scale that shows names,
 * holds at every larger one. At `MIN_SCALE`: five places, each name beside its building and nearest to it (by a
 * margin), never over any building (a roof, a wall, a chimney) nor over another tag, all inside the drawing; the
 * field rep's tag, which rides above the bike, never crosses a place's tag anywhere on its road (it passes over a
 * roof, which is only drawing); every trip runs straight along one road. The e2e spec measures the painted result at the screens.
 */
import { describe, expect, it } from 'vitest';
import {
	ANCHOR,
	headingOf,
	nearestOnOutline,
	silhouette,
	type Point
} from '#lib/components/world/iso.ts';
import { vehicleParts } from '#lib/components/world/vehicles.ts';
import {
	MIN_SCALE,
	PLACES,
	TRIPS,
	VIEW,
	leaderOf,
	nameTagPx,
	riderTag,
	type Place
} from '#lib/layouts/auth-scene.ts';
import en from '../../../src/lib/i18n/locales/en.json';

type Rect = { left: number; right: number; top: number; bottom: number };

const words = (key: string): string => {
	const leaf = key.split('.').at(-1) as keyof typeof en.auth.brand.scene;
	return en.auth.brand.scene[leaf];
};

/** The tag of `text` anchored at `at`, at `scale` screen px per scene unit, in scene units. */
function tagRect(at: Point, anchor: keyof typeof ANCHOR, text: string, scale: number): Rect {
	const { width, height } = nameTagPx(text.length);
	const [w, h] = [width / scale, height / scale];
	const [fx, fy] = ANCHOR[anchor];
	const left = at[0] - fx * w;
	const top = at[1] - fy * h;
	return { left, right: left + w, top, bottom: top + h };
}
const placeTag = (p: Place, scale: number): Rect =>
	tagRect(p.tag.at, p.tag.anchor, words(p.label), scale);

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

/** The distance from a rect to an outline: the nearest of the rect's border points. */
function distance(rect: Rect, poly: Point[]): number {
	let best = Infinity;
	const near = (p: Point) => {
		const q = nearestOnOutline(p, poly);
		best = Math.min(best, Math.hypot(p[0] - q[0], p[1] - q[1]));
	};
	for (let x = rect.left; x <= rect.right; x += 2) {
		near([x, rect.top]);
		near([x, rect.bottom]);
	}
	for (let y = rect.top; y <= rect.bottom; y += 2) {
		near([rect.left, y]);
		near([rect.right, y]);
	}
	return best;
}

const outlinesOf = (p: Place): Point[][] =>
	[p.hall, ...(p.stack ? [p.stack] : [])].map((b) => silhouette(b));
const buildings = PLACES.flatMap(outlinesOf);
const SCALES = [MIN_SCALE, 0.8, 1, 1.5, 2.5];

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

	it('no tag lies over any building, and no two tags touch, at every scale that shows names', () => {
		// the checker itself: a tag on a building's front corner hits it, one far off does not
		const plant = silhouette(PLACES[0]!.hall);
		const corner = plant[1]!;
		expect(hits(tagRect(corner, 'bl', 'x', 1), plant)).toBe(true);
		expect(hits(tagRect([corner[0] + 300, corner[1]], 'tl', 'x', 1), plant)).toBe(false);
		for (const scale of SCALES) {
			const tags = PLACES.map((p) => ({ key: p.label, rect: placeTag(p, scale) }));
			for (const t of tags) {
				buildings.forEach((b, i) =>
					expect(hits(t.rect, b), `${t.key} over building ${i} at ${scale}`).toBe(false)
				);
			}
			for (const [i, p] of tags.entries()) {
				for (const q of tags.slice(i + 1))
					expect(apart(p.rect, q.rect), `${p.key} / ${q.key} at ${scale}`).toBe(true);
			}
		}
	});

	it('every tag is inside the drawing', () => {
		for (const scale of SCALES) {
			for (const p of PLACES) {
				const rect = placeTag(p, scale);
				expect(rect.left, p.label).toBeGreaterThanOrEqual(0);
				expect(rect.right, p.label).toBeLessThanOrEqual(VIEW.width);
				expect(rect.top, p.label).toBeGreaterThanOrEqual(0);
				expect(rect.bottom, p.label).toBeLessThanOrEqual(VIEW.height);
			}
		}
	});

	it('each tag is nearest its own building, by a margin (Dispatch no longer reads as the godown second name)', () => {
		for (const scale of SCALES) {
			PLACES.forEach((p, i) => {
				const rect = placeTag(p, scale);
				const own = Math.min(...outlinesOf(p).map((o) => distance(rect, o)));
				const others = PLACES.flatMap((q, j) => (j === i ? [] : outlinesOf(q))).map((o) =>
					distance(rect, o)
				);
				expect(own * 1.5, `${p.label} at ${scale}`).toBeLessThanOrEqual(Math.min(...others));
			});
		}
	});

	it('the leader runs from the tag to its own building and is short', () => {
		for (const p of PLACES) {
			const [from, to] = leaderOf(p);
			expect(from).toEqual(p.tag.at);
			expect(Math.hypot(to[0] - from[0], to[1] - from[1]), p.label).toBeLessThan(15);
		}
	});

	it('the riding tag (the field rep) crosses no place tag anywhere on its road, and stays inside the drawing', () => {
		const riders = TRIPS.filter((t) => t.label);
		expect(riders.map((t) => words(t.label!))).toEqual(['Field rep']);
		for (const t of riders) {
			const text = words(t.label!);
			const start = riderTag(t);
			for (const scale of SCALES) {
				for (let i = 0; i <= 40; i++) {
					const s = i / 40;
					const at: Point = [
						start.at[0] + (t.to[0] - t.from[0]) * s,
						start.at[1] + (t.to[1] - t.from[1]) * s
					];
					const rect = tagRect(at, start.anchor, text, scale);
					expect(rect.top, 'inside the drawing').toBeGreaterThanOrEqual(0);
					expect(rect.right, 'inside the drawing').toBeLessThanOrEqual(VIEW.width);
					for (const p of PLACES)
						expect(apart(rect, placeTag(p, scale)), `rep at ${s} / ${p.label} at ${scale}`).toBe(
							true
						);
				}
			}
		}
	});

	it('every trip runs straight along one road, its stop between its two ends', () => {
		for (const t of TRIPS) {
			const out = headingOf(t.from, t.via);
			expect(headingOf(t.from, t.to)).toBe(out);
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

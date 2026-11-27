/**
 * The sign-in world's layout (`layouts/auth-scene.ts`), in the scene's own units: the name tags never touch and stay
 * inside the drawing, and every trip runs straight along one road with its stop on the way. The tags scale with the
 * drawing, so what holds here holds at every screen size (the e2e spec measures the painted result too).
 */
import { describe, expect, it } from 'vitest';
import { TAG, headingOf, tagWidth } from '#lib/components/world/iso.ts';
import { PLACES, TRIPS, VIEW, labelAt } from '#lib/layouts/auth-scene.ts';
import en from '../../../src/lib/i18n/locales/en.json';

const words = (key: string): string => {
	const leaf = key.split('.').at(-1) as keyof typeof en.auth.brand.scene;
	return en.auth.brand.scene[leaf];
};

const tags = PLACES.map((p) => {
	const [x, y] = labelAt(p);
	const w = tagWidth(words(p.label));
	const h = TAG.size * TAG.height;
	return {
		key: p.label,
		left: x - w / 2,
		right: x + w / 2,
		top: y - TAG.lift - h,
		bottom: y - TAG.lift
	};
});

describe('the sign-in world layout', () => {
	it('names six places, each with an English word', () => {
		expect(PLACES.map((p) => words(p.label))).toEqual([
			'Plant',
			'Godown',
			'Packing',
			'Dispatch',
			'Distributor',
			'Chemist'
		]);
	});

	it('no two name tags touch', () => {
		for (const [i, p] of tags.entries()) {
			for (const q of tags.slice(i + 1)) {
				const apart =
					p.right <= q.left || q.right <= p.left || p.bottom <= q.top || q.bottom <= p.top;
				expect(apart, `${p.key} / ${q.key}`).toBe(true);
			}
		}
	});

	it('every tag is inside the drawing', () => {
		for (const t of tags) {
			expect(t.left, t.key).toBeGreaterThanOrEqual(0);
			expect(t.right, t.key).toBeLessThanOrEqual(VIEW.width);
			expect(t.top, t.key).toBeGreaterThanOrEqual(0);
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
});

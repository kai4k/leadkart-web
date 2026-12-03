import { describe, expect, it } from 'vitest';
import { GST_SLAB_OPTIONS, GST_SLABS_BPS, slabFromText } from '#lib/utils/gst-slabs.ts';

describe('the GST slabs (GST 2.0)', () => {
	it('are 0, 5, 18 and 40 percent, as basis points', () => {
		expect([...GST_SLABS_BPS]).toEqual([0, 500, 1800, 4000]);
	});

	it('are offered as a select: the basis points as the value, the percent as the label', () => {
		expect(GST_SLAB_OPTIONS).toEqual([
			{ value: '0', label: '0%' },
			{ value: '500', label: '5%' },
			{ value: '1800', label: '18%' },
			{ value: '4000', label: '40%' }
		]);
	});

	it('read back from a select: a retired rate or a blank names no slab', () => {
		expect(slabFromText('1800')).toBe(1800);
		expect(slabFromText('0')).toBe(0);
		expect(slabFromText('1200')).toBeUndefined();
		expect(slabFromText('')).toBeUndefined();
	});
});

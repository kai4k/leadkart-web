import { describe, expect, it } from 'vitest';
import {
	billSlabOptions,
	GST_SLAB_OPTIONS,
	GST_SLABS_BPS,
	slabFromText
} from '#lib/utils/gst-slabs.ts';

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

describe('the slabs an old bill could carry', () => {
	it('before 22 September 2025 include 12 and 28 percent', () => {
		expect(billSlabOptions('2025-09-21').map((o) => o.label)).toEqual([
			'0%',
			'5%',
			'12%',
			'18%',
			'28%'
		]);
	});

	it('from 22 September 2025 are the current ones', () => {
		expect(billSlabOptions('2025-09-22')).toEqual(GST_SLAB_OPTIONS);
	});
});

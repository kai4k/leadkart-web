/** Pasted rate rows, and the flag on a quoted line that had no PTS rate. */
import { describe, expect, it } from 'vitest';
import { parseRateLines } from '#lib/features/price-lists/rate-lines.ts';
import { lineTableRows } from '#lib/features/orders/view-models.ts';
import { fakeOrderLine } from '../../../support/fake/vitest.ts';

describe('parseRateLines', () => {
	it('reads one SKU and rate per line, typed or pasted from a sheet', () => {
		expect(parseRateLines('AMX-500, 12.50\n\nPCM 650\t7\r\nOLD-1,0')).toEqual({
			items: [
				{ sku: 'AMX-500', rate_paise: 1250 },
				{ sku: 'PCM 650', rate_paise: 700 },
				{ sku: 'OLD-1', rate_paise: 0 }
			],
			badLines: []
		});
	});

	it('names the lines it cannot read', () => {
		expect(parseRateLines('AMX-500\nPCM, -1\n, 5\nX, ten\nY, 1.234').badLines).toEqual([
			1, 2, 3, 4, 5
		]);
	});
});

describe('a line with no PTS rate', () => {
	it('is flagged on its price', () => {
		const line = fakeOrderLine({ quantity: 1, pts_rate_missing: true }, { seed: 'pts-flag' });
		expect(lineTableRows([line])[0]![2]).toMatchObject({ sub: 'No PTS rate for this customer' });
	});
});

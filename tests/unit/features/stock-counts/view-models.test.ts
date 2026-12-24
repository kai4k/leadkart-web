import { describe, expect, it } from 'vitest';
import type { StockCount, StockCountLine } from '#lib/features/stock-counts/schemas.ts';
import {
	countedOf,
	differenceText,
	expectedPacks,
	stockCountNote,
	stockCountProgress
} from '#lib/features/stock-counts/view-models.ts';
import { StockCountDto } from '#lib/api/generated/contract/schema/StockCountDto.ts';
import { fake } from '../../../support/fake/vitest';

const line = (over: Partial<StockCountLine>) => ({ on_hand: 5, ...over }) as StockCountLine;
const count = (over: Partial<StockCount>) =>
	fake(StockCountDto, {
		state: 'open',
		line_count: 3,
		counted_count: 2,
		difference_count: 0,
		return_reason: undefined,
		...over
	}) as StockCount;

describe('stock count view models', () => {
	it('takes a whole number of packs, none or more', () => {
		expect(countedOf('0')).toBe(0);
		expect(countedOf('12')).toBe(12);
		for (const typed of ['', ' ', '-1', '1.5', 'x']) expect(countedOf(typed)).toBeNull();
	});

	it('expects what the system held when counted, else what it holds now', () => {
		expect(expectedPacks(line({ system_qty: 7 }))).toBe(7);
		expect(expectedPacks(line({}))).toBe(5);
	});

	it('words a difference', () => {
		expect(differenceText(line({}))).toBe('—');
		expect(differenceText(line({ difference: 0 }))).toBe('Matches');
		expect(differenceText(line({ difference: 2 }))).toBe('+2');
		expect(differenceText(line({ difference: -3 }))).toBe('−3');
	});

	it('says how far a count is and where it stands', () => {
		expect(stockCountProgress(count({ difference_count: 1 }))).toBe('2 of 3 counted · 1 differ');
		expect(stockCountNote(count({}))).toBeNull();
		expect(stockCountNote(count({ return_reason: 'Rack 2' }))).toContain('Rack 2');
		for (const state of ['submitted', 'posted', 'cancelled'] as const) {
			expect(stockCountNote(count({ state }))).toBeTruthy();
		}
	});
});

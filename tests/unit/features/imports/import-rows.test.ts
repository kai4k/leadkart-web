/**
 * Which later rows a recheck left stale (`laterStale`, reviews M-6, O-1, R2-2): a ready row that takes what a rechecked
 * row now takes, and a row to fix for `clashes_with` on a value a rechecked row gave up.
 */
import { describe, expect, it } from 'vitest';
import { laterStale } from '#lib/features/imports/import-rows.ts';
import type { DraftRow, RowVerdict } from '#lib/features/imports/types.ts';

const row = (index: number, verdict: RowVerdict, excluded = false): DraftRow<{ k: string }> => ({
	index,
	source: [],
	values: {},
	row: { k: String(index) },
	verdict,
	excluded
});
const ready = (key: string, ...values: string[]): RowVerdict => ({
	state: 'ready',
	warnings: [],
	takes: { key, values }
});
const clash = (key?: string, ...values: string[]): RowVerdict => ({
	state: 'fix',
	errors: { gstin: ['clashes_with'] },
	...(key ? { takes: { key, values } } : {})
});

describe('laterStale', () => {
	it("a clash's kept values: named when a row before it freed one of them, not when it freed another", () => {
		// row 0 gave up v0 and now takes v1
		const rows = [
			row(0, ready('k0', 'v1')),
			row(1, clash('k1', 'v0')),
			row(2, clash('k2', 'v9')),
			row(3, ready('k3', 'v1')),
			row(4, ready('k4', 'v7'))
		];
		expect(laterStale(rows, [0], () => ['v0'])).toEqual([1, 3]);
		// freeing a value no clash kept names none of them; the ready repeat of v1 still is
		expect(laterStale(rows, [0], () => ['v5'])).toEqual([3]);
	});

	it('a clash Go answered at once (no kept values) is named whenever a row before it freed a value', () => {
		const rows = [row(0, ready('k0')), row(1, clash()), row(2, ready('k2', 'v2'))];
		expect(laterStale(rows, [0], () => ['v0'])).toEqual([1]);
		expect(laterStale(rows, [0], () => [])).toEqual([]);
	});

	it('a row left out takes nothing: what it held is freed', () => {
		const rows = [row(0, ready('k0', 'v0'), true), row(1, clash('k1', 'v0'))];
		expect(laterStale(rows, [0], () => ['v0'])).toEqual([1]);
	});
});

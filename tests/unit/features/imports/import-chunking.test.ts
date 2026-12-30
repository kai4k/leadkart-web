import { describe, expect, it } from 'vitest';
import { chunkRows, ChunkTooLargeError } from '#lib/features/imports/import-chunking.ts';

const json = (rows: unknown[]) => JSON.stringify({ dry_run: true, rows });
const bytes = (s: string) => new TextEncoder().encode(s).length;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

describe('chunkRows', () => {
	it('cuts at 500 rows', () => {
		const chunks = chunkRows(range(1201), json);
		expect(chunks.map((c) => c.length)).toEqual([500, 500, 201]);
		expect(chunks.flat()).toEqual(range(1201));
	});

	it('cuts before 960,000 bytes, counted as UTF-8', () => {
		// 50,000 × "é" is 100,000 bytes of UTF-8 but 50,000 UTF-16 units: a length count would fit 19 per chunk
		const rows = range(20).map(() => 'é'.repeat(50_000));
		const chunks = chunkRows(rows, json);
		expect(chunks.map((c) => c.length)).toEqual([9, 9, 2]);
		for (const c of chunks) expect(bytes(json(c))).toBeLessThanOrEqual(960_000);
	});

	it('never splits a group', () => {
		const group = (n: number) => (n >= 3 && n <= 5 ? 'cycle' : undefined);
		expect(chunkRows(range(10), json, { maxRows: 4, groupOf: group })).toEqual([
			[0, 1, 2],
			[3, 4, 5, 6],
			[7, 8, 9]
		]);
	});

	it('keeps a group together even when its rows are apart', () => {
		const group = (n: number) => (n % 3 === 0 ? 'g' : undefined);
		expect(chunkRows(range(7), json, { maxRows: 3, groupOf: group })).toEqual([
			[0, 3, 6],
			[1, 2, 4],
			[5]
		]);
	});

	it('throws for one row over the limit, naming the row', () => {
		expect(() => chunkRows(['a', 'b'.repeat(960_000)], json)).toThrow(ChunkTooLargeError);
		try {
			chunkRows(['a', 'b', 'c'.repeat(960_000)], json);
		} catch (error) {
			expect(error).toMatchObject({ index: 2, rows: 1 });
		}
		expect.assertions(2);
	});

	it('throws for a group over the limit, in bytes or in rows', () => {
		const one = () => 'g';
		expect(() =>
			chunkRows(['a'.repeat(600_000), 'b'.repeat(600_000)], json, { groupOf: one })
		).toThrow(ChunkTooLargeError);
		expect(() => chunkRows(range(5), json, { maxRows: 4, groupOf: one })).toThrow(
			ChunkTooLargeError
		);
	});

	it('no rows, no chunks', () => {
		expect(chunkRows([], json)).toEqual([]);
	});
});

import { describe, expect, it } from 'vitest';
import {
	assumedKeys,
	dryRunAgain,
	planRequests,
	requestBody,
	verdictsOf
} from '#lib/features/imports/import-request-bodies.ts';
import type { DraftRow, RowVerdict } from '#lib/features/imports/types.ts';
import { fakeKind, perRowKind, type FakeRow, type KeyedRow } from './fake-kind.ts';

const ID = '5d9c8a1e-2b3f-4a5b-8c6d-7e8f9a0b1c2d';

function keyed(
	rows: ReadonlyArray<readonly [string, string]>,
	verdict: (i: number) => RowVerdict = () => ({ state: 'unchecked' })
): DraftRow<KeyedRow>[] {
	return rows.map(([key, name], index) => ({
		index,
		source: [key, name],
		values: { source_key: key, name },
		row: { source_key: key, name },
		verdict: verdict(index),
		excluded: false
	}));
}

describe('verdictsOf', () => {
	const chunk = keyed([
		['a', 'A'],
		['b', 'B'],
		['c', 'C'],
		['d', 'D']
	]);

	it('a strict answer gives the verdicts it always gave: ready or created, else a fix', () => {
		const people: DraftRow<FakeRow>[] = chunk.map((row) => ({
			...row,
			row: { name: row.row.name }
		}));
		const answers = [
			{ index: 0, state: 'created' as const, warnings: ['w'] },
			{ index: 1, state: 'to_fix' as const, errors: { name: ['invalid'] } }
		];
		expect([...verdictsOf(people, answers, false)]).toEqual([
			[0, { state: 'ready', warnings: ['w'] }],
			[1, { state: 'fix', errors: { name: ['invalid'] } }]
		]);
		expect(verdictsOf(people, [{ ...answers[0]!, id: ID }], true).get(0)).toEqual({
			state: 'created',
			id: ID,
			warnings: ['w']
		});
	});

	it('a per-row answer says how a row lands; a commit holds a to-fix row in the inbox', () => {
		const answers = [
			{ index: 0, state: 'created' as const, notes: [{ field: 'gstin', code: 'invalid' }] },
			{ index: 1, state: 'incomplete' as const, missing: ['phone'] },
			{ index: 2, state: 'already_there' as const, id: ID },
			{ index: 3, state: 'to_fix' as const, errors: { '': ['duplicate_in_workbook'] } }
		];
		expect([...verdictsOf(chunk, answers, false)]).toEqual([
			[0, { state: 'ready', warnings: [], notes: [{ field: 'gstin', code: 'invalid' }] }],
			[1, { state: 'ready', warnings: [], lands: 'incomplete', missing: ['phone'] }],
			[2, { state: 'ready', warnings: [], lands: 'already_there' }],
			[3, { state: 'fix', errors: { '': ['duplicate_in_workbook'] } }]
		]);
		const committed = verdictsOf(
			chunk,
			answers.map((a) => ({ ...a, id: ID })),
			true
		);
		expect(committed.get(1)).toEqual({
			state: 'created',
			id: ID,
			warnings: [],
			lands: 'incomplete',
			missing: ['phone']
		});
		expect(committed.get(3)).toEqual({
			state: 'held',
			errors: { '': ['duplicate_in_workbook'] }
		});
	});
});

describe('assumedKeys', () => {
	const { kind } = perRowKind();
	const ready: RowVerdict = { state: 'ready', warnings: [] };

	it('the keys of a chunk that an earlier row outside it, judged to land, holds', () => {
		const rows = keyed(
			[
				['a', 'A'],
				['b', 'B'],
				['c', 'C'],
				['a', 'A again'],
				['b', 'B again'],
				['z', 'Z']
			],
			(i) => (i < 3 ? ready : { state: 'unchecked' })
		);
		expect(assumedKeys(kind, rows, rows.slice(3))).toEqual({ suppliers: ['a', 'b'] });
	});

	it('leaves out a row to fix, left out, already there or in the chunk; a strict kind assumes nothing', () => {
		const rows = keyed(
			[
				['a', 'A'],
				['b', 'B'],
				['c', 'C'],
				['d', 'D'],
				['a', 'A'],
				['b', 'B'],
				['c', 'C'],
				['d', 'D']
			],
			(i) =>
				i === 0
					? { state: 'fix', errors: { name: ['invalid'] } }
					: i === 2
						? { ...ready, lands: 'already_there' }
						: ready
		);
		rows[1] = { ...rows[1]!, excluded: true };
		expect(assumedKeys(kind, rows, rows.slice(3))).toBeUndefined();
		const { kind: strict } = fakeKind();
		expect(assumedKeys(strict, rows as never, rows.slice(4) as never)).toBeUndefined();
	});
});

describe('requests of a per-row kind', () => {
	const { kind } = perRowKind();
	const source = (rows: DraftRow<KeyedRow>[]) => ({
		kind,
		importId: ID,
		fileName: 'people.xlsx',
		rows
	});

	it('a dry run carries the keys it assumes; a commit never does', () => {
		const rows = keyed([['a', 'A']]);
		const assume = { suppliers: ['a'] };
		expect(
			requestBody(source(rows), rows, new Set(), { dryRun: true, last: true, assume })
		).toMatchObject({ dry_run: true, assume_keys: assume });
		expect(
			requestBody(source(rows), rows, new Set(), { dryRun: false, last: true, assume })
		).not.toHaveProperty('assume_keys');
		expect(
			requestBody(source(rows), rows, new Set(), { dryRun: true, last: true })
		).not.toHaveProperty('assume_keys');
	});

	it('a chunk is cut with room for every key it could assume', () => {
		// 400 rows of 2,000-character keys: 800 kB of rows alone fit one request, the keys again do not
		const long = (i: number) => `${i}`.padStart(2000, 'k');
		const rows = keyed(Array.from({ length: 400 }, (_, i) => [long(i), 'N'] as const));
		const chunks = planRequests(source(rows), rows);
		expect(chunks.length).toBeGreaterThan(1);
		for (const chunk of chunks) {
			const keys = { suppliers: chunk.map((row) => row.row.source_key) };
			const body = requestBody(source(rows), chunk, new Set(), {
				dryRun: true,
				last: false,
				assume: keys
			});
			expect(new TextEncoder().encode(JSON.stringify(body)).length).toBeLessThan(960_000);
		}
	});
});

// review N-1 (the M-2 bound): a value goes back with the key of the ready row that claimed it, so what a chunk could
// carry back is costed with the longest such key, never the chunk's own short keys
describe('dryRunAgain', () => {
	it('cuts the chunk by the longest key a claim may name', () => {
		const long = 'K'.repeat(600_000);
		const rows = keyed(
			[
				[long, 'A'],
				['b', 'B'],
				['c', 'C']
			],
			(i) =>
				i === 0
					? { state: 'ready', warnings: [], takes: { key: long, values: ['V0'] } }
					: { state: 'unchecked' }
		);
		const chunk = rows.slice(1);
		const results = [
			{ index: 0, state: 'created' as const, takes: { key: 'b', values: ['V0'] } },
			{ index: 1, state: 'created' as const, takes: { key: 'c', values: ['V1'] } }
		];
		const size = (n: number, taken: Record<string, string>) =>
			n * 10 + JSON.stringify(taken).length;
		// two values with the claimer's 600 kB key are past the body limit: one row goes again, the other starts the next
		expect(dryRunAgain(rows, chunk, results, size)).toEqual({ rows: 1, taken: { V0: long } });
	});
});

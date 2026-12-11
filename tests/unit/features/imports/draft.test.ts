import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('#lib/features/imports/read-file.ts', () => ({ readSpreadsheet: vi.fn() }));
import { readSpreadsheet } from '#lib/features/imports/read-file.ts';
import { createImportDraft } from '#lib/features/imports/draft.svelte.ts';
import type { ImportKind, RowVerdict, SourceTable } from '#lib/features/imports/types.ts';
import { reactiveProps } from '../../helpers/reactive-props.svelte.ts';
import { fakeKind, people, tableOf, type FakeRow } from './fake-kind.ts';

beforeEach(() => vi.mocked(readSpreadsheet).mockReset());

async function loaded(kind: ImportKind<FakeRow>, table: SourceTable) {
	vi.mocked(readSpreadsheet).mockResolvedValueOnce(table);
	const draft = createImportDraft(kind);
	await draft.load(new File(['x'], 'team.xlsx'));
	return draft;
}

describe('createImportDraft', () => {
	it('draft: recognised headers skip Columns', async () => {
		const { kind } = fakeKind();
		const draft = await loaded(kind, tableOf(['Asha']));
		expect(draft.fileName).toBe('team.xlsx');
		expect(draft.step).toBe('values');
		expect(draft.columns).toEqual({ name: 0, boss: 1, tag: 2 });
		expect(draft.hasDraft).toBe(true);

		const noSets = await loaded(fakeKind({ valueSets: [] }).kind, tableOf(['Asha']));
		expect(noSets.step).toBe('review');
		expect(noSets.rows.map((r) => r.values.name)).toEqual(['Asha']);
	});

	it('draft: Next is blocked until every required field has a column', async () => {
		const { kind } = fakeKind();
		const draft = await loaded(kind, tableOf(['Asha'], ['Who', 'Boss', 'Tag']));
		expect(draft.step).toBe('columns');
		expect(draft.columns).toEqual({ name: null, boss: 1, tag: 2 });
		expect(draft.canNext).toBe(false);
		draft.next();
		expect(draft.step).toBe('columns');

		draft.setColumn('name', 0);
		expect(draft.canNext).toBe(true);
		draft.next();
		expect(draft.step).toBe('values');
	});

	it('Review holds every row of the file, with the local checks as verdicts', async () => {
		const { kind } = fakeKind();
		const draft = await loaded(kind, tableOf(['Asha', 'Ravi', 'asha']));
		draft.next();
		expect(draft.step).toBe('review');
		expect(draft.rows.map((r) => [r.index, r.values.name, r.verdict.state])).toEqual([
			[0, 'Asha', 'unchecked'],
			[1, 'Ravi', 'unchecked'],
			[2, 'asha', 'fix']
		]);
		expect(draft.rows[2]!.verdict).toEqual({
			state: 'fix',
			errors: { name: ['duplicate_in_import'] }
		});
		expect(draft.counts).toEqual({
			all: 3,
			ready: 0,
			fix: 1,
			excluded: 0,
			created: 0,
			held: 0,
			toSend: 0
		});
	});

	it('a mapped value reaches the row; Back and Next keep the edits', async () => {
		const { kind } = fakeKind();
		const table = tableOf(['Asha']);
		table.rows[0]![2] = 'Sales';
		const draft = await loaded(kind, table);
		draft.setValue('tags', 'SALES', 't1');
		expect(draft.maps).toEqual({ tags: { sales: 't1' } });
		draft.next();
		expect(draft.rows[0]!.row).toEqual({ name: 'Asha', tag: 't1' });

		draft.edit(0, 'name', 'Asha Rao');
		draft.back();
		expect(draft.step).toBe('values');
		draft.next();
		expect(draft.rows[0]!.row).toEqual({ name: 'Asha Rao', tag: 't1' });
	});

	it('an edit to a value the file never spelled is matched against the whole list', async () => {
		const list = reactiveProps({
			options: [
				{ value: 't1', label: 'Tag one' },
				{ value: 't2', label: 'Tag two' }
			]
		});
		const { kind } = fakeKind();
		const sets = kind.valueSets.map((set) => ({
			...set,
			target: { kind: 'options' as const, options: () => list.options }
		}));
		const table = tableOf(['Asha']);
		table.rows[0]![2] = 'Tag one';
		const draft = await loaded({ ...kind, valueSets: sets }, table);
		draft.next();
		expect(draft.rows[0]!.row.tag).toBe('t1');

		draft.edit(0, 'tag', '  tag TWO ');
		expect(draft.rows[0]!.row.tag).toBe('t2');
	});

	it('an edit rebuilds the row and its local checks; the row waits for a recheck', async () => {
		const { kind } = fakeKind({ valueSets: [] });
		const draft = await loaded(kind, tableOf(['Asha', 'asha']));
		draft.setVerdicts(new Map([[0, { state: 'ready', warnings: [] }]]));
		draft.edit(1, 'name', 'Ravi');
		expect(draft.rows.map((r) => [r.row.name, r.verdict.state])).toEqual([
			['Asha', 'ready'],
			['Ravi', 'unchecked']
		]);
		draft.edit(0, 'name', 'ravi');
		expect(draft.rows.map((r) => r.verdict)).toEqual([
			{ state: 'unchecked' },
			{ state: 'fix', errors: { name: ['duplicate_in_import'] } }
		]);
	});

	it("a value written as a target label is matched as the list loads; the person's choice stands", async () => {
		const list = reactiveProps({ options: [{ value: 't9', label: 'Something else' }] });
		const { kind } = fakeKind();
		const sets = kind.valueSets.map((set) => ({
			...set,
			target: { kind: 'options' as const, options: () => list.options }
		}));
		const draft = await loaded(
			{ ...kind, valueSets: sets },
			{
				sheet: 'Sheet1',
				headers: ['Name', 'Boss', 'Tag'],
				rows: [
					['a', '', ' Tag ONE '],
					['b', '', 'two']
				],
				rowNumbers: [2, 3]
			}
		);

		expect(draft.maps).toEqual({}); // the list has no such label (yet)

		list.options = [
			{ value: 't1', label: 'tag one' },
			{ value: 't2', label: 'Two' }
		];
		expect(draft.maps.tags).toEqual({ 'tag one': 't1', two: 't2' });
		draft.setValue('tags', 'two', ''); // the person leaves "two" unmatched
		expect(draft.maps.tags).toEqual({ 'tag one': 't1' });

		draft.setValue('tags', 'Tag ONE', 't2');
		expect(draft.maps.tags).toEqual({ 'tag one': 't2' });

		list.options = [...list.options, { value: 't3', label: 'Three' }]; // a reload keeps the person's choices
		expect(draft.maps.tags).toEqual({ 'tag one': 't2' });
	});

	it('a pick does not rescan the rows: the distinct values are read once per file and columns', async () => {
		const { kind } = fakeKind();
		const skip = vi.fn(() => false);
		const counted = { ...kind, valueSets: kind.valueSets.map((set) => ({ ...set, skip })) };
		const draft = await loaded(counted, {
			...tableOf(['a', 'b', 'c']),
			rows: [
				['a', '', 'one'],
				['b', '', 'two'],
				['c', '', 'one']
			]
		});
		expect(draft.maps).toEqual({});
		const scans = skip.mock.calls.length;
		expect(scans).toBeGreaterThan(0);

		draft.setValue('tags', 'one', 't1');
		draft.setValue('tags', 'two', '');
		expect(draft.maps.tags).toEqual({ one: 't1' });
		expect(draft.values.tags?.map((v) => v.value)).toEqual(['one', 'two']);
		expect(skip).toHaveBeenCalledTimes(scans);

		draft.setColumn('tag', null); // a column change does read the file again
		expect(draft.values.tags).toEqual([]);
		draft.setColumn('tag', 2);
		expect(draft.values.tags).toHaveLength(2);
		expect(skip.mock.calls.length).toBeGreaterThan(scans);
	});

	it('a row left out is counted apart and put back', async () => {
		const { kind } = fakeKind({ valueSets: [] });
		const draft = await loaded(kind, tableOf(people(3)));
		draft.setVerdicts(
			new Map([
				[0, { state: 'ready', warnings: [] }],
				[1, { state: 'ready', warnings: [] }]
			])
		);
		draft.exclude(1, true);
		expect(draft.counts).toEqual({
			all: 3,
			ready: 1,
			fix: 0,
			excluded: 1,
			created: 0,
			held: 0,
			toSend: 1
		});
		draft.exclude(1, false);
		expect(draft.counts.ready).toBe(2);
	});

	it('one import id for the draft; a reset starts a new import', async () => {
		const { kind } = fakeKind();
		const draft = await loaded(kind, tableOf(['Asha']));
		const first = draft.importId;
		expect(first).toMatch(/^[0-9a-f-]{36}$/);
		draft.next();
		expect(draft.importId).toBe(first);
		draft.reset();
		expect(draft.step).toBe('upload');
		expect(draft.hasDraft).toBe(false);
		expect(draft.rows).toEqual([]);
		expect(draft.importId).not.toBe(first);
	});

	it('each file loaded is a new import', async () => {
		const { kind } = fakeKind();
		const draft = await loaded(kind, tableOf(['Asha']));
		const first = draft.importId;
		vi.mocked(readSpreadsheet).mockResolvedValueOnce(tableOf(['Ravi']));
		await draft.load(new File(['y'], 'more.xlsx'));
		expect(draft.importId).not.toBe(first);
	});

	it('a created row keeps its verdict; a row left out or flagged takes no verdict from Go', async () => {
		const { kind } = fakeKind({ valueSets: [] });
		const draft = await loaded(kind, tableOf(['Asha', 'Ravi', 'asha', 'Meera']));
		const id = crypto.randomUUID();
		draft.setVerdicts(new Map([[0, { state: 'created', id, warnings: [] }]]));
		draft.exclude(3, true);
		const ready: RowVerdict = { state: 'ready', warnings: [] };
		draft.setVerdicts(
			new Map([
				[0, ready],
				[1, ready],
				[2, ready],
				[3, ready]
			])
		);
		expect(draft.rows.map((r) => r.verdict.state)).toEqual([
			'created',
			'ready',
			'fix',
			'unchecked'
		]);
		expect(draft.rows[0]!.createdId).toBe(id);
	});

	it('a file that cannot be read leaves the draft on Upload and says why', async () => {
		const { kind } = fakeKind();
		const failure = new Error('unreadable');
		vi.mocked(readSpreadsheet).mockRejectedValueOnce(failure);
		const draft = createImportDraft(kind);
		await expect(draft.load(new File(['x'], 'notes.txt'))).rejects.toBe(failure);
		expect(draft.step).toBe('upload');
		expect(draft.hasDraft).toBe(false);
	});
});

/**
 * A small kind of import for the draft, checker, runner and view-model tests: people with a name, a boss (by name)
 * and a tag mapped through a value set. Its `order` is the file reversed, so a test sees the kind's order is used.
 * Go's answers are the gateway's one row shape (`RowAnswer`); a name starting `bad` fails with `invalid`. `perRowKind`
 * is a kind that lands row by row (the workbook kinds): a source key and a name.
 */
import { vi } from 'vitest';
import { takenValue } from '#lib/features/imports/import-taken-values.ts';
import type {
	BulkImportBody,
	ChunkAnswer,
	ImportKind,
	RowAnswer,
	SourceTable
} from '#lib/features/imports/types.ts';

export interface FakeRow {
	name: string;
	boss?: string;
	tag?: string;
}

export const HEADERS = ['Name', 'Boss', 'Tag'];

/** Go's verdicts for a request: every row ok (with a new id on a commit) unless its name starts `bad`; a commit with a failing row is refused. */
export function judge(body: BulkImportBody<FakeRow>): ChunkAnswer {
	const results = body.rows.map((row, index): RowAnswer =>
		row.name.startsWith('bad')
			? { index, state: 'to_fix', errors: { name: ['invalid'] } }
			: {
					index,
					state: 'created',
					id: body.dry_run ? undefined : crypto.randomUUID(),
					warnings: []
				}
	);
	return { refused: !body.dry_run && results.some((r) => r.state === 'to_fix'), results };
}

export function fakeKind(overrides: Partial<ImportKind<FakeRow>> = {}) {
	const send = vi.fn((body: BulkImportBody<FakeRow>, _commandId: string): Promise<ChunkAnswer> =>
		Promise.resolve(judge(body))
	);
	const kind: ImportKind<FakeRow> = {
		key: 'users',
		title: 'people',
		noun: 'person',
		fields: [
			{ key: 'name', label: 'Name', required: true, aliases: ['full name'], editor: 'text' },
			{ key: 'boss', label: 'Boss', required: false, aliases: ['manager'], editor: 'text' },
			{ key: 'tag', label: 'Tag', required: false, aliases: [], editor: 'tags' }
		],
		valueSets: [
			{
				key: 'tags',
				label: 'Tags',
				plural: 'tags',
				column: 'tag',
				target: { kind: 'options', options: () => [{ value: 't1', label: 'Tag one' }] },
				required: false
			}
		],
		template: { file: '/import-templates/people.xlsx', headers: HEADERS, example: [] },
		recognise: (headers) =>
			headers.join('|').toLowerCase() === HEADERS.join('|').toLowerCase()
				? { name: 0, boss: 1, tag: 2 }
				: null,
		toRow: (values, match) => ({
			name: values.name ?? '',
			...(values.boss ? { boss: values.boss } : {}),
			...(values.tag ? { tag: match('tags', values.tag) ?? values.tag } : {})
		}),
		order: (rows) => ({ order: rows.map((r) => r.index).reverse(), groupOf: () => undefined }),
		context: (row) => row.row,
		recheckSet: (index) => (index === 0 ? [0] : [index, 0]),
		localChecks: (rows) => {
			const seen = new Set<string>();
			const found = new Map<number, Record<string, string[]>>();
			for (const row of rows) {
				const name = row.values.name?.toLowerCase() ?? '';
				if (seen.has(name)) found.set(row.index, { name: ['duplicate_in_import'] });
				seen.add(name);
			}
			return found;
		},
		errorCopy: { boss_unknown: 'No such boss.' },
		send,
		...overrides
	};
	return { kind, send: (overrides.send as typeof send | undefined) ?? send };
}

/** A file of people named `names` (row numbers as Excel shows them: the header is row 1, a blank row 3 dropped). */
export function tableOf(
	names: readonly string[],
	headers: readonly string[] = HEADERS
): SourceTable {
	return {
		sheet: 'Sheet1',
		headers: [...headers],
		rows: names.map((name) => [name, '', '']),
		rowNumbers: names.map((_, i) => (i === 0 ? 2 : i + 3))
	};
}

/** `count` people named p0, p1… */
export const people = (count: number) => Array.from({ length: count }, (_, i) => `p${i}`);

/** A deferred answer: the test decides when a call lands. */
export function deferred<T>() {
	let resolve!: (value: T) => void;
	let reject!: (reason: unknown) => void;
	const promise = new Promise<T>((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
}

/** A row of a per-row kind: its source key and its name. */
export interface KeyedRow {
	source_key: string;
	name: string;
}

/**
 * Go's per-row answer: a name starting `bad` is to fix, `gap` lands incomplete (missing `phone`), `old` is already
 * there; a key on an earlier row of the request, or assumed, is `duplicate_in_workbook`. A commit lands every row
 * (to-fix rows are held), never refused. Each `#tag` of a name is a unique value the row takes (as the gateway names it,
 * with its kind); one an earlier row of the request took, or the request carries as taken, is `clashes_with`.
 */
export function judgeKeyed(body: BulkImportBody<KeyedRow>): ChunkAnswer {
	const seen = new Set(body.assume_keys?.suppliers ?? []);
	const took = new Set(Object.keys(body.taken ?? {}));
	const results = body.rows.map((row, index): RowAnswer => {
		const repeat = seen.has(row.source_key);
		seen.add(row.source_key);
		const id = body.dry_run ? undefined : crypto.randomUUID();
		if (repeat) return { index, state: 'to_fix', errors: { '': ['duplicate_in_workbook'] } };
		if (row.name.startsWith('bad'))
			return { index, state: 'to_fix', errors: { name: ['invalid'] } };
		const values = [...row.name.matchAll(/#(\w+)/g)].map(([, tag]) =>
			takenValue('suppliers', tag!)
		);
		if (values.some((value) => took.has(value)))
			return { index, state: 'to_fix', errors: { gstin: ['clashes_with'] } };
		values.forEach((value) => took.add(value));
		const takes = values.length > 0 ? { takes: { key: row.source_key, values } } : {};
		if (row.name.startsWith('gap'))
			return { index, state: 'incomplete', id, missing: ['phone'], ...takes };
		if (row.name.startsWith('old'))
			return { index, state: 'already_there', id: '00000000-0000-4000-8000-000000000001' };
		return { index, state: 'created', id, ...takes };
	});
	return { refused: false, results };
}

/** A per-row kind over `Key, Name` files, in file order, with nothing to match. */
export function perRowKind(overrides: Partial<ImportKind<KeyedRow>> = {}) {
	const send = vi.fn((body: BulkImportBody<KeyedRow>, _commandId: string): Promise<ChunkAnswer> =>
		Promise.resolve(judgeKeyed(body))
	);
	const kind: ImportKind<KeyedRow> = {
		key: 'suppliers',
		title: 'people',
		noun: 'person',
		fields: [
			{ key: 'source_key', label: 'Key', required: true, aliases: [], editor: 'text' },
			{ key: 'name', label: 'Name', required: true, aliases: [], editor: 'text' }
		],
		valueSets: [],
		template: { file: '/import-templates/keyed.xlsx', headers: ['Key', 'Name'], example: [] },
		recognise: () => ({ source_key: 0, name: 1 }),
		toRow: (values) => ({ source_key: values.source_key ?? '', name: values.name ?? '' }),
		order: (rows) => ({ order: rows.map((r) => r.index), groupOf: () => undefined }),
		context: (row) => row.row,
		recheckSet: (index) => [index],
		localChecks: () => new Map(),
		errorCopy: {},
		send,
		perRow: {
			keysOf: (row) => [{ kind: overrides.key ?? 'suppliers', key: row.source_key }],
			labels: { phone: 'Mobile' },
			cellOf: { full_name: 'name' }
		},
		...overrides
	};
	return { kind, send };
}

/** A `Key, Name` file of `[key, name]` rows. */
export function keyedTable(rows: ReadonlyArray<readonly [string, string]>): SourceTable {
	return {
		sheet: 'Sheet1',
		headers: ['Key', 'Name'],
		rows: rows.map(([key, name]) => [key, name]),
		rowNumbers: rows.map((_, i) => i + 2)
	};
}

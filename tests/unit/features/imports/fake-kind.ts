/**
 * A small kind of import for the draft, checker, runner and view-model tests: people with a name, a boss (by name)
 * and a tag mapped through a value set. Its `order` is the file reversed, so a test sees the kind's order is used.
 * Go's answers are faked from the generated row-result schema; a name starting `bad` fails with `invalid`.
 */
import { vi } from 'vitest';
import { BulkImportRowResult } from '#lib/api/generated/contract/users.ts';
import type {
	BulkImportBody,
	ChunkAnswer,
	ImportKind,
	SourceTable
} from '#lib/features/imports/types.ts';
import { valueKey } from '#lib/features/imports/values.ts';
import { fake } from '../../../support/fake/vitest.ts';

export interface FakeRow {
	name: string;
	boss?: string;
	tag?: string;
}

export const HEADERS = ['Name', 'Boss', 'Tag'];

/** Go's verdicts for a request: every row ok (with a new id on a commit) unless its name starts `bad`; a commit with a failing row is refused. */
export function judge(body: BulkImportBody<FakeRow>): ChunkAnswer {
	const results = body.rows.map((row, index) =>
		row.name.startsWith('bad')
			? fake(BulkImportRowResult, { index, ok: false, errors: { name: ['invalid'] } })
			: fake(BulkImportRowResult, {
					index,
					ok: true,
					id: body.dry_run ? undefined : crypto.randomUUID(),
					errors: undefined,
					warnings: []
				})
	);
	return { refused: !body.dry_run && results.some((r) => !r.ok), results };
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
		toRow: (values, maps) => ({
			name: values.name ?? '',
			...(values.boss ? { boss: values.boss } : {}),
			...(values.tag ? { tag: maps.tags?.[valueKey(values.tag)] ?? values.tag } : {})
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

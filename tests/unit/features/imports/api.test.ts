import { afterEach, describe, expect, it, vi } from 'vitest';
import { ImportLogEntry } from '#lib/api/generated/contract/imports.ts';
import { BulkLandedRow } from '#lib/api/generated/contract/purchase.ts';
import { BulkImportRowResult } from '#lib/api/generated/contract/users.ts';
import { NotFoundError } from '#lib/api/errors.ts';
import {
	getImport,
	listImportsPage,
	sendChunk,
	sendLandingChunk
} from '#lib/features/imports/api.ts';
import { fake } from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

const IMPORT_ID = '6b0e1c52-7f0a-4d43-9a43-0f6f1d2b8e11';
const ENTRY = fake(ImportLogEntry, { id: IMPORT_ID, kind: 'users', file_name: 'team.xlsx' });

function answer(body: unknown, status = 200) {
	const fetchMock = vi.fn().mockResolvedValue(
		new Response(JSON.stringify(body), {
			status,
			headers: { 'content-type': status >= 400 ? 'application/problem+json' : 'application/json' }
		})
	);
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}
const urlOf = (fetchMock: ReturnType<typeof answer>) =>
	new URL(String(fetchMock.mock.calls[0]![0]), 'http://x');

describe('imports gateway: the import log', () => {
	it('asks /v1/imports for one kind, with the cursor, and answers a page', async () => {
		const fetchMock = answer({ imports: [ENTRY], has_more: true, next_cursor: 'abc' });
		const page = await listImportsPage('users', 'abc');
		const url = urlOf(fetchMock);
		expect(url.pathname).toBe('/api/v1/imports');
		expect(Object.fromEntries(url.searchParams)).toEqual({ kind: 'users', cursor: 'abc' });
		expect(page).toMatchObject({
			items: [{ id: IMPORT_ID, kind: 'users', file_name: 'team.xlsx' }],
			has_more: true,
			next_cursor: 'abc'
		});
	});

	it('the first page sends no cursor; the last page has none', async () => {
		const fetchMock = answer({ imports: [], has_more: false });
		const page = await listImportsPage('users', undefined);
		expect(Object.fromEntries(urlOf(fetchMock).searchParams)).toEqual({ kind: 'users' });
		expect(page).toEqual({ items: [], has_more: false, next_cursor: undefined });
	});

	it('refuses an answer that is not the contract', async () => {
		answer({ imports: [{ id: 'not-a-uuid' }], has_more: false });
		await expect(listImportsPage('users', undefined)).rejects.toThrow();
	});
});

describe('imports gateway: one import', () => {
	it('asks /v1/imports/{importId} and answers the line', async () => {
		const fetchMock = answer(ENTRY);
		await expect(getImport(IMPORT_ID)).resolves.toMatchObject({
			id: IMPORT_ID,
			file_name: 'team.xlsx'
		});
		expect(urlOf(fetchMock).pathname).toBe(`/api/v1/imports/${IMPORT_ID}`);
	});

	it('keeps the id inside its path segment', async () => {
		const fetchMock = answer(ENTRY);
		await getImport('a/b');
		expect(urlOf(fetchMock).pathname).toBe('/api/v1/imports/a%2Fb');
	});

	it("another company's import, or one the caller may not read, is a NotFoundError", async () => {
		answer({ type: 'about:blank', title: 'Not Found', status: 404, code: 'not_found' }, 404);
		await expect(getImport(IMPORT_ID)).rejects.toBeInstanceOf(NotFoundError);
	});
});

describe('imports gateway: one chunk', () => {
	const COMMAND_ID = '0f8a3c4e-5b6d-4e7f-8a9b-1c2d3e4f5a6b';
	const BODY = {
		dry_run: false,
		import_id: IMPORT_ID,
		file_name: 'team.xlsx',
		last_chunk: true,
		rows: [{ email: 'a@example.com' }, { email: 'b@example.com' }]
	};
	const results = () => [
		fake(BulkImportRowResult, { index: 0, ok: true }),
		fake(BulkImportRowResult, { index: 1, ok: false, errors: { email: ['invalid'] } })
	];

	it('sendChunk posts the body with X-Command-Id and answers each row as created or to fix', async () => {
		const [first, second] = results();
		const fetchMock = answer({ results: [first, second] });
		const answered = await sendChunk('/v1/users/bulk', BODY, COMMAND_ID);
		const [url, init] = fetchMock.mock.calls[0]!;
		expect(new URL(String(url), 'http://x').pathname).toBe('/api/v1/users/bulk');
		expect((init as RequestInit).method).toBe('POST');
		expect(new Headers((init as RequestInit).headers).get('X-Command-Id')).toBe(COMMAND_ID);
		expect(JSON.parse(String((init as RequestInit).body))).toEqual(BODY);
		expect(answered).toEqual({
			refused: false,
			results: [
				{ index: 0, state: 'created', id: first!.id, warnings: first!.warnings ?? [] },
				{ index: 1, state: 'to_fix', errors: { email: ['invalid'] } }
			]
		});
	});

	it('sendChunk turns a 422 import_chunk_refused into { refused: true, results }', async () => {
		const rows = results();
		answer({ type: 'about:blank', status: 422, error: 'import_chunk_refused', results: rows }, 422);
		await expect(sendChunk('/v1/users/bulk', BODY, COMMAND_ID)).resolves.toMatchObject({
			refused: true,
			results: [
				{ index: 0, state: 'created' },
				{ index: 1, state: 'to_fix', errors: { email: ['invalid'] } }
			]
		});
	});

	it('any other failure stays an error', async () => {
		answer({ type: 'about:blank', status: 409, error: 'import_conflict' }, 409);
		await expect(sendChunk('/v1/users/bulk', BODY, COMMAND_ID)).rejects.toMatchObject({
			code: 'import_conflict'
		});
	});

	it('refuses an answer that is not the contract', async () => {
		answer({ results: [{ index: -1, ok: 'yes' }] });
		await expect(sendChunk('/v1/users/bulk', BODY, COMMAND_ID)).rejects.toThrow();
	});
});

describe('imports gateway: one chunk of a per-row kind', () => {
	const COMMAND_ID = '0f8a3c4e-5b6d-4e7f-8a9b-1c2d3e4f5a6b';
	const BODY = {
		dry_run: true,
		import_id: IMPORT_ID,
		file_name: 'suppliers.xlsx',
		last_chunk: true,
		assume_keys: { suppliers: ['S1'] },
		rows: [{ source_key: 'S1', name: 'Asha Pharma' }]
	};
	const RECORD = '5d9c8a1e-2b3f-4a5b-8c6d-7e8f9a0b1c2d';

	it("posts the body with X-Command-Id to the kind's route", async () => {
		const fetchMock = answer({ import_id: IMPORT_ID, results: [] });
		await sendLandingChunk('/v1/purchase/suppliers/bulk', BODY, COMMAND_ID);
		const [url, init] = fetchMock.mock.calls[0]!;
		expect(new URL(String(url), 'http://x').pathname).toBe('/api/v1/purchase/suppliers/bulk');
		expect(new Headers((init as RequestInit).headers).get('X-Command-Id')).toBe(COMMAND_ID);
		expect(JSON.parse(String((init as RequestInit).body))).toEqual(BODY);
	});

	it('answers every state as one row shape: reasons by field (the row itself under ""), notes, the missing fields', async () => {
		answer({
			import_id: IMPORT_ID,
			results: [
				fake(BulkLandedRow, {
					index: 0,
					state: 'incomplete',
					id: RECORD,
					missing_fields: [{ field: 'drug_licence', blocks: ['receiving_goods'] }],
					notes: [{ field: 'gstin', code: 'invalid', original: '27ABC' }],
					reasons: undefined
				}),
				fake(BulkLandedRow, {
					index: 1,
					state: 'to_fix',
					id: undefined,
					reasons: [
						{ code: 'required', field: 'name' },
						{ code: 'too_long', field: 'name' },
						{ code: 'duplicate_in_workbook', ref: { kind: 'suppliers', source_key: 'S1' } }
					],
					notes: undefined,
					missing_fields: undefined
				}),
				fake(BulkLandedRow, {
					index: 2,
					state: 'already_there',
					id: RECORD,
					reasons: undefined,
					notes: undefined,
					missing_fields: undefined
				})
			]
		});
		await expect(
			sendLandingChunk('/v1/purchase/suppliers/bulk', BODY, COMMAND_ID)
		).resolves.toEqual({
			refused: false,
			results: [
				{
					index: 0,
					state: 'incomplete',
					id: RECORD,
					notes: [{ field: 'gstin', code: 'invalid', original: '27ABC' }],
					missing: ['drug_licence']
				},
				{
					index: 1,
					state: 'to_fix',
					errors: { name: ['required', 'too_long'], '': ['duplicate_in_workbook'] }
				},
				{ index: 2, state: 'already_there', id: RECORD }
			]
		});
	});

	it('a per-row commit is never refused: any failure stays an error', async () => {
		answer({ type: 'about:blank', status: 409, error: 'import_conflict' }, 409);
		await expect(
			sendLandingChunk('/v1/purchase/suppliers/bulk', BODY, COMMAND_ID)
		).rejects.toMatchObject({ code: 'import_conflict' });
	});

	it('refuses an answer that is not the contract', async () => {
		answer({ import_id: IMPORT_ID, results: [{ index: 0, source_key: 'S1', state: 'maybe' }] });
		await expect(
			sendLandingChunk('/v1/purchase/suppliers/bulk', BODY, COMMAND_ID)
		).rejects.toThrow();
	});
});

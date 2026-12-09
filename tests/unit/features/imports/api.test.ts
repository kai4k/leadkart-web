import { afterEach, describe, expect, it, vi } from 'vitest';
import { ImportLogEntry } from '#lib/api/generated/contract/imports.ts';
import { NotFoundError } from '#lib/api/errors.ts';
import { getImport, listImportsPage } from '#lib/features/imports/api.ts';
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

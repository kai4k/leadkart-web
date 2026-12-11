/**
 * The team import's gateway (`users/import/api.ts`): one chunk to POST /v1/users/bulk, read only by the lazy import
 * kind so the users gateway, on first loads, does not carry the import's chunk call.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BulkImportRowResult, BulkImportUserRow } from '#lib/api/generated/contract/users.ts';
import { bulkImportUsers } from '#lib/features/users/import/api.ts';
import { fake } from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

describe('team import gateway', () => {
	it('posts one chunk with X-Command-Id to /v1/users/bulk and answers every row', async () => {
		const results = [fake(BulkImportRowResult, { index: 0, ok: true })];
		const fetchMock = vi.fn().mockResolvedValue(
			new Response(JSON.stringify({ results }), {
				status: 200,
				headers: { 'content-type': 'application/json' }
			})
		);
		vi.stubGlobal('fetch', fetchMock);
		const body = {
			dry_run: true,
			import_id: '6b0e1c52-7f0a-4d43-9a43-0f6f1d2b8e11',
			file_name: 'team.xlsx',
			last_chunk: true,
			rows: [fake(BulkImportUserRow)]
		};

		const answer = await bulkImportUsers(body, 'cmd-1');

		const [url, init] = fetchMock.mock.calls[0]!;
		expect(new URL(String(url), 'http://x').pathname).toBe('/api/v1/users/bulk');
		expect(new Headers((init as RequestInit).headers).get('X-Command-Id')).toBe('cmd-1');
		expect(answer.refused).toBe(false);
		expect(answer.results).toHaveLength(1);
	});
});

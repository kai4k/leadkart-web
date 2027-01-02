/** The documents panel pages through a member's documents with Go's cursor. */
import { describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ asked: [] as (string | undefined)[] }));

vi.mock('#lib/api/bff-client.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	api: {
		get: vi.fn((_path: string, _schema: unknown, opts: { query: { cursor?: string } }) => {
			h.asked.push(opts.query.cursor);
			return Promise.resolve(
				opts.query.cursor
					? { items: [], has_more: false }
					: {
							// a full page: a short one is searched past by itself, without the button
							items: Array.from({ length: 20 }, (_, i) => ({
								id: `d${i}`,
								title: `Document ${i}`,
								kind: 'pan',
								uploaded_at: '2026-01-01T00:00:00Z',
								uploaded_by: { name: 'A' }
							})),
							has_more: true,
							next_cursor: 'c2'
						}
			);
		})
	}
}));
vi.mock('#lib/features/auth/index.ts', async () => ({
	P: (await import('#lib/features/auth/permissions.ts')).P,
	session: { can: () => false, canAny: () => false, capabilities: undefined }
}));

import EmployeeDocumentsPanel from '#lib/features/employee-documents/components/EmployeeDocumentsPanel.svelte';
import { show } from '../../helpers/mount-with-query.ts';
import { shown } from '../../helpers/wait.ts';

vi.stubGlobal(
	'IntersectionObserver',
	class {
		observe() {}
		disconnect() {}
	}
);

describe('documents', () => {
	it("loads the next page with Go's cursor", async () => {
		show(EmployeeDocumentsPanel, { member: '00000000-0000-4000-8000-000000000001' });
		await shown('section', 'Load more');
		const more = [...document.querySelectorAll('button')].find((b) =>
			b.textContent?.includes('Load more')
		)!;
		more.click();
		await vi.waitFor(() => expect(h.asked).toContain('c2'));
	});
});

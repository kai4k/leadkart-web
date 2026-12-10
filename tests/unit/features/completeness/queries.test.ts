/**
 * "Complete your data" is read under `queryRoots.completeness`: the Import inbox's Retry and Dismiss invalidate that
 * root (their open-rows count moves), so the Home card and the page read it again.
 */
import { describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/svelte-query';

const seen = vi.hoisted(() => ({ key: undefined as readonly unknown[] | undefined }));
vi.mock('@tanstack/svelte-query', async (importOriginal) => ({
	...(await importOriginal()),
	createQuery: (options: () => { queryKey: readonly unknown[] }) => {
		seen.key = options().queryKey;
		return {};
	}
}));

import { queryRoots } from '#lib/api/query-keys.ts';
import { dataCompletenessQuery } from '#lib/features/completeness/queries.ts';

describe('dataCompletenessQuery', () => {
	it('is keyed under queryRoots.completeness, the root an inbox retry or dismiss invalidates', async () => {
		dataCompletenessQuery();
		const key = seen.key!;
		expect(key.slice(0, queryRoots.completeness.length)).toEqual([...queryRoots.completeness]);

		const qc = new QueryClient();
		qc.setQueryData(key, { to_fix: [] });
		await qc.invalidateQueries({ queryKey: [...queryRoots.completeness] });
		expect(qc.getQueryState(key)?.isInvalidated).toBe(true);
	});
});

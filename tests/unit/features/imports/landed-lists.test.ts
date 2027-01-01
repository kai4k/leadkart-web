import { describe, expect, it } from 'vitest';
import { queryRoots } from '#lib/api/query-keys.ts';
import { listsOf } from '#lib/features/imports/landed-lists.ts';

describe('what an import re-reads', () => {
	it('re-reads the leads and tasks a leads workbook writes', () => {
		for (const kind of ['leads', 'lead_follow_ups'] as const)
			expect(listsOf(kind)).toEqual(
				expect.arrayContaining([queryRoots.crmLeads, queryRoots.tasks, queryRoots.imports])
			);
	});
});

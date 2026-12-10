/**
 * The import log's query keys, a leaf: the wizard's queries (`queries.ts`) read them, and so does the Import inbox,
 * whose retry moves an import's counts, without loading the wizard.
 */
import { queryRoots } from '#lib/api/query-keys.ts';
import type { ImportKindKey } from './types.ts';

export const importsKeys = {
	all: queryRoots.imports,
	lists: () => [...importsKeys.all, 'list'] as const,
	list: (kind: ImportKindKey) => [...importsKeys.lists(), kind] as const,
	details: () => [...importsKeys.all, 'detail'] as const,
	detail: (id: string) => [...importsKeys.details(), id] as const
};

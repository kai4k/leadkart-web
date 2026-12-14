/**
 * TanStack Query hooks for the import log: the past imports of one kind (loaded as the list scrolls) and one import.
 * A run re-reads them from its commit mutation (`runner.svelte.ts`) through the shared `imports` root.
 */
import { createQuery } from '@tanstack/svelte-query';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api.ts';
import type { ImportKindKey, ImportLogEntry } from './types.ts';

export const importsKeys = {
	all: queryRoots.imports,
	list: (kind: ImportKindKey) => [...importsKeys.all, 'list', kind] as const,
	detail: (id: string) => [...importsKeys.all, 'detail', id] as const
};

/**
 * Every page of the company's imports of `kind()`, newest first. `enabled` holds the read back (Go answers 403 to a
 * caller who may not import that kind).
 */
export function pastImportsList(
	kind: () => ImportKindKey,
	enabled: () => boolean = () => true
): InfiniteList<ImportLogEntry> {
	return createInfiniteList<ImportLogEntry>({
		read: () => ({
			queryKey: importsKeys.list(kind()),
			queryFn: ({ cursor, signal }) => api.listImportsPage(kind(), cursor, signal)
		}),
		enabled
	});
}

/** One import's line of the log. */
export function importQuery(id: () => string) {
	return createQuery(() => {
		const importId = id();
		return {
			queryKey: importsKeys.detail(importId),
			queryFn: ({ signal }: { signal: AbortSignal }) => api.getImport(importId, signal),
			enabled: Boolean(importId)
		};
	});
}

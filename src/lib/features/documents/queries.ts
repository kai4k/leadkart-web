import { createQuery } from '@tanstack/svelte-query';
import { queryRoots } from '#lib/api/query-keys.ts';
import * as api from './api';
import type { DocumentRef } from './types';

export const shareLinksKey = (source: DocumentRef) =>
	[...queryRoots.documents, source.kind, source.id, 'share-links'] as const;

/** The document's links, read while `open` (its sheet). */
export const shareLinksQuery = (source: () => DocumentRef, open: () => boolean) =>
	createQuery(() => {
		const ref = source();
		return {
			queryKey: shareLinksKey(ref),
			queryFn: ({ signal }: { signal: AbortSignal }) => api.listShareLinks(ref, signal),
			enabled: open()
		};
	});

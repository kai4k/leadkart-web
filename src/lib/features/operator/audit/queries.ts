/**
 * TanStack Query hooks for the platform-access trail. The list pages by cursor as it scrolls;
 * the filters (company, day range) are part of the key, so changing one starts a fresh list.
 */
import type { LoadTransport } from '#lib/api/client.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type { PlatformAccessDto, PlatformAccessFilters } from './schemas';

const auditKeys = {
	all: ['platform-audit'] as const,
	list: (f: PlatformAccessFilters) =>
		[...auditKeys.all, 'access', f.tenant ?? 'all', f.from ?? '', f.to ?? ''] as const
};

/** Every page of the trail, newest first; `getFilters` is read reactively. */
export function platformAccessInfiniteQuery(
	getFilters: () => PlatformAccessFilters = () => ({ tenant: null })
): InfiniteList<PlatformAccessDto> {
	return createInfiniteList<PlatformAccessDto>({
		queryKey: () => platformAccessRead(getFilters()).queryKey,
		queryFn: (ctx) => platformAccessRead(getFilters()).queryFn(ctx)
	});
}

/** One filter's trail read: its key and its page read (the list, and the first screen a load reads). */
export const platformAccessRead = (f: PlatformAccessFilters, via?: LoadTransport) => ({
	queryKey: auditKeys.list(f),
	queryFn: ({ cursor, signal }: { cursor: string | undefined; signal: AbortSignal }) =>
		api.listPlatformAccess(
			{ tenant: f.tenant ?? undefined, from: f.from, to: f.to, cursor },
			signal,
			via
		)
});

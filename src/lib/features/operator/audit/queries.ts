/**
 * TanStack Query hooks for the platform-access trail. The list pages by cursor as it scrolls;
 * the filters (company, day range) are part of the key, so changing one starts a fresh list.
 */
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type { PlatformAccessDto } from './schemas';

/** What Go filters the trail by here: a company (null for all) and `from` (inclusive) / `to` (exclusive), RFC 3339. */
export interface PlatformAccessFilters {
	tenant: string | null;
	from?: string;
	to?: string;
}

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
		queryKey: () => auditKeys.list(getFilters()),
		queryFn: ({ cursor, signal }) => {
			const f = getFilters();
			return api.listPlatformAccess(
				{ tenant: f.tenant ?? undefined, from: f.from, to: f.to, cursor },
				signal
			);
		}
	});
}

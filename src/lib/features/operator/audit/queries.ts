/**
 * TanStack Query hooks for the platform-access trail. The list pages by cursor as it scrolls;
 * the company filter is part of the key, so changing it starts a fresh list.
 */
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type { PlatformAccessDto } from './schemas';

const auditKeys = {
	all: ['platform-audit'] as const,
	list: (tenant: string | null) => [...auditKeys.all, 'access', tenant ?? 'all'] as const
};

/** Every page of the trail, newest first; `getTenant` (a company id, or null for all) is read reactively. */
export function platformAccessInfiniteQuery(
	getTenant: () => string | null = () => null
): InfiniteList<PlatformAccessDto> {
	return createInfiniteList<PlatformAccessDto>({
		queryKey: () => auditKeys.list(getTenant()),
		queryFn: ({ cursor, signal }) =>
			api.listPlatformAccess({ tenant: getTenant() ?? undefined, cursor }, signal)
	});
}

/** TanStack Query reads for the distribution rules. */
import { createQuery } from '@tanstack/svelte-query';
import type { LoadTransport } from '#lib/api/bff-client.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import * as api from './api';

export const distributionKeys = {
	rules: () => [...queryRoots.crmLeads, 'distribution-rules'] as const
};

export const distributionRead = (via?: LoadTransport) => ({
	queryKey: distributionKeys.rules(),
	queryFn: ({ signal }: { signal: AbortSignal }) => api.getDistributionRules(signal, via)
});

export const distributionQuery = () => createQuery(() => distributionRead());

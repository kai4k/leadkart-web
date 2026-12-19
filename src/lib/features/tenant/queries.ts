import { createQuery } from '@tanstack/svelte-query';
import type { LoadTransport } from '#lib/api/client.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import * as api from './api';

export const drugLicencesKey = (tenantId: string) =>
	[...queryRoots.tenants, tenantId, 'drug-licences'] as const;

export const drugLicencesRead = (tenantId: string, via?: LoadTransport) => ({
	queryKey: drugLicencesKey(tenantId),
	queryFn: ({ signal }: { signal: AbortSignal }) => api.listDrugLicences(tenantId, signal, via)
});

export const drugLicencesQuery = (tenantId: () => string) =>
	createQuery(() => drugLicencesRead(tenantId()));

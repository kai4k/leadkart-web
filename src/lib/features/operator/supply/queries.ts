/** TanStack Query reads for the Supply console. Keys are `['supply', ...]`. */
import { createQuery } from '@tanstack/svelte-query';
import type { LoadTransport } from '#lib/api/bff-client.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type {
	CatalogueLead,
	CatalogueListParams,
	ContactCall,
	ContactListParams,
	ContactRow,
	ContactUpload,
	Entitlement,
	PilotListParams
} from './schemas';

export const supplyKeys = {
	all: queryRoots.supply,
	contactsRoot: () => [...supplyKeys.all, 'contacts'] as const,
	contacts: (params: ContactListParams) => [...supplyKeys.contactsRoot(), params] as const,
	contact: (id: string) => [...supplyKeys.all, 'contact', id] as const,
	calls: (id: string) => [...supplyKeys.all, 'calls', id] as const,
	tiers: () => [...supplyKeys.all, 'tiers'] as const,
	discountRule: () => [...supplyKeys.all, 'discount-rule'] as const,
	catalogueRoot: () => [...supplyKeys.all, 'catalogue'] as const,
	catalogue: (params: CatalogueListParams) => [...supplyKeys.catalogueRoot(), params] as const,
	listing: (id: string) => [...supplyKeys.all, 'listing', id] as const,
	uploadsRoot: () => [...supplyKeys.all, 'uploads'] as const,
	uploads: (sort: string | undefined) => [...supplyKeys.uploadsRoot(), sort ?? ''] as const,
	upload: (id: string) => [...supplyKeys.all, 'upload', id] as const,
	pilotsRoot: () => [...supplyKeys.all, 'pilots'] as const,
	pilots: (params: PilotListParams) => [...supplyKeys.pilotsRoot(), params] as const,
	entitlement: (tenantId: string) => [...supplyKeys.all, 'entitlement', tenantId] as const
};

type PageRead = { cursor: string | undefined; signal: AbortSignal };

export const contactsRead = (params: ContactListParams, via?: LoadTransport) => ({
	queryKey: supplyKeys.contacts(params),
	queryFn: ({ cursor, signal }: PageRead) => api.listContacts({ ...params, cursor }, signal, via)
});

export function contactsList(
	getParams: () => ContactListParams,
	enabled: () => boolean = () => true
): InfiniteList<ContactRow> {
	return createInfiniteList<ContactRow>({ read: () => contactsRead(getParams()), enabled });
}

/** While Go is publishing a verified contact the pane re-reads it, until its lead exists. */
const PUBLISH_POLL_MS = 2000;

export function contactQuery(getId: () => string) {
	return createQuery(() => ({
		queryKey: supplyKeys.contact(getId()),
		queryFn: ({ signal }) => api.getContact(getId(), signal),
		refetchInterval: (query) => (query.state.data?.publishing ? PUBLISH_POLL_MS : false)
	}));
}

export function callsList(getId: () => string): InfiniteList<ContactCall> {
	return createInfiniteList<ContactCall>({
		read: () => ({
			queryKey: supplyKeys.calls(getId()),
			queryFn: ({ cursor, signal }: PageRead) => api.listCalls(getId(), cursor, signal)
		})
	});
}

export const tiersRead = (via?: LoadTransport) => ({
	queryKey: supplyKeys.tiers(),
	queryFn: ({ signal }: { signal: AbortSignal }) => api.listTiers(signal, via)
});

export function tiersQuery(enabled: () => boolean = () => true) {
	return createQuery(() => ({ ...tiersRead(), enabled: enabled() }));
}

export const uploadsRead = (sort: string | undefined, via?: LoadTransport) => ({
	queryKey: supplyKeys.uploads(sort),
	queryFn: ({ cursor, signal }: PageRead) => api.listUploads({ sort, cursor }, signal, via)
});

export function uploadsList(getSort: () => string | undefined): InfiniteList<ContactUpload> {
	return createInfiniteList<ContactUpload>({ read: () => uploadsRead(getSort()) });
}

/** While Go verifies an approved upload's contacts, its counts are read again. */
export function uploadQuery(getId: () => string) {
	return createQuery(() => ({
		queryKey: supplyKeys.upload(getId()),
		queryFn: ({ signal }) => api.getUpload(getId(), signal),
		refetchInterval: (query) => (query.state.data?.state === 'approving' ? PUBLISH_POLL_MS : false)
	}));
}

export const catalogueRead = (params: CatalogueListParams, via?: LoadTransport) => ({
	queryKey: supplyKeys.catalogue(params),
	queryFn: ({ cursor, signal }: PageRead) => api.listCatalogue({ ...params, cursor }, signal, via)
});

export function catalogueList(getParams: () => CatalogueListParams): InfiniteList<CatalogueLead> {
	return createInfiniteList<CatalogueLead>({ read: () => catalogueRead(getParams()) });
}

export function listingQuery(getId: () => string) {
	return createQuery(() => ({
		queryKey: supplyKeys.listing(getId()),
		queryFn: ({ signal }) => api.getListing(getId(), signal)
	}));
}

export const pilotsRead = (params: PilotListParams, via?: LoadTransport) => ({
	queryKey: supplyKeys.pilots(params),
	queryFn: ({ cursor, signal }: PageRead) =>
		api.listEntitlements({ ...params, cursor }, signal, via)
});

export function pilotsList(
	getParams: () => PilotListParams,
	enabled: () => boolean
): InfiniteList<Entitlement> {
	return createInfiniteList<Entitlement>({
		read: () => pilotsRead(getParams()),
		enabled
	});
}

export function entitlementQuery(getTenantId: () => string) {
	return createQuery(() => ({
		queryKey: supplyKeys.entitlement(getTenantId()),
		queryFn: ({ signal }) => api.getEntitlement(getTenantId(), signal)
	}));
}

export function discountRuleQuery(enabled: () => boolean) {
	return createQuery(() => ({
		queryKey: supplyKeys.discountRule(),
		queryFn: ({ signal }: { signal: AbortSignal }) => api.getDiscountRule(signal),
		enabled: enabled()
	}));
}

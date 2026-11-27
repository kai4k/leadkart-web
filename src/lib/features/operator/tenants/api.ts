import { seg } from '#lib/utils/path-segment.ts';
import { api } from '#lib/api/client.ts';
import {
	cursorQuery,
	fetchAllPages,
	toPage,
	type CursorParams,
	type Page
} from '#lib/api/pagination.ts';
import {
	registerTenantResponseSchema,
	listAllTenantsResponseSchema,
	tenantDtoSchema
} from './schemas';
import type {
	TenantDto,
	RegisterTenantRequest,
	RegisterTenantResponse,
	SuspendTenantRequest,
	ListAllTenantsResponse
} from './types';

/** Register a new tenant + seed admin. Go answers 201 with the IDs of the three created records
 *  (`tenant_id`, `person_id`, `membership_id`; no DTO: the one write that is not a GET-identical answer,
 *  internal/identity/ports RegisterTenantResponse); the seed-admin credentials are the caller's input
 *  and must be conveyed out-of-band (UI surfaces them post-201). */
export function registerTenant(req: RegisterTenantRequest): Promise<RegisterTenantResponse> {
	return api.postJson('/v1/tenants', req, registerTenantResponseSchema);
}

/** A lifecycle write answers the tenant as GET returns it (ADR 0074), or `null`: 204, the caller cannot read it. */
export function suspendTenant(
	tenantId: string,
	req: SuspendTenantRequest
): Promise<TenantDto | null> {
	return api.postResource(`/v1/tenants/${seg(tenantId)}/suspend`, req, tenantDtoSchema);
}

export function activateTenant(tenantId: string): Promise<TenantDto | null> {
	return api.postResource(`/v1/tenants/${seg(tenantId)}/activate`, {}, tenantDtoSchema);
}

/** The companies per lifecycle status over the whole platform, whatever the filters (first page only). */
export type TenantStatusCounts = NonNullable<ListAllTenantsResponse['status_counts']>;

export interface ListTenantsParams extends CursorParams {
	status?: TenantDto['status'];
	/** 2 to 100 characters: slug, legal name or display name (Go: 400 `search_query_too_short` / `_too_long`). */
	q?: string;
}

/**
 * One keyset page of companies, operator-scoped (platform.tenants.view; C3-3): the platform company on top of the
 * first page, `status` and `q` applied by Go, and `status_counts` (the chips) riding the first page.
 */
export async function listTenantsPage(
	params: ListTenantsParams,
	signal?: AbortSignal
): Promise<{ page: Page<TenantDto>; counts?: TenantStatusCounts }> {
	const envelope = await api.get('/v1/platform/tenants', listAllTenantsResponseSchema, {
		query: { status: params.status, q: params.q, ...cursorQuery(params) },
		signal
	});
	return { page: toPage(envelope, 'tenants'), counts: envelope.status_counts };
}

/**
 * Every company, following the cursor to the last page: for a lookup that must not miss one (a person's memberships
 * name their company from this list). The list pane pages and filters on the server instead (`listTenantsPage`).
 */
export async function listTenants(
	signal?: AbortSignal
): Promise<Pick<ListAllTenantsResponse, 'tenants'>> {
	const all = await fetchAllPages<TenantDto>(
		async (cursor) => (await listTenantsPage({ cursor }, signal)).page,
		{ signal }
	);
	return { tenants: all.items };
}

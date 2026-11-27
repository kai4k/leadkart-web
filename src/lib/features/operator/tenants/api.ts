import { seg } from '#lib/utils/path-segment.ts';
import { api } from '#lib/api/client.ts';
import { cursorQuery, fetchAllPages, toPage } from '#lib/api/pagination.ts';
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

/**
 * Every company, operator-scoped (platform.tenants.view). `GET /v1/platform/tenants` is a keyset page (C3-3, default
 * 50, the platform company on top of the first), so this follows the cursor to the last page: the list pane filters
 * and counts over all of them, and a person's memberships name their company from this list. Go's own `status`, `q`
 * and `status_counts` are for a pane that filters on the server.
 */
export async function listTenants(
	signal?: AbortSignal
): Promise<Pick<ListAllTenantsResponse, 'tenants'>> {
	const all = await fetchAllPages<TenantDto>(
		async (cursor) =>
			toPage(
				await api.get('/v1/platform/tenants', listAllTenantsResponseSchema, {
					query: cursorQuery({ cursor }),
					signal
				}),
				'tenants'
			),
		{ signal }
	);
	return { tenants: all.items };
}

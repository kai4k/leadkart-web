import { seg } from '#lib/utils/path-segment.ts';
import { api } from '#lib/api/client.ts';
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

/** List all tenants — operator-scoped (platform.tenants.view).
 *  Calls GET /v1/platform/tenants which returns the full collection. */
export function listTenants(signal?: AbortSignal): Promise<ListAllTenantsResponse> {
	return api.get('/v1/platform/tenants', listAllTenantsResponseSchema, { signal });
}

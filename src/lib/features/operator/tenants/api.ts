import { seg } from '#lib/utils/path-segment.ts';
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { codeOnField } from '#lib/api/api-errors.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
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
	return api.postJson('/v1/tenants', req, registerTenantResponseSchema).catch((err: unknown) => {
		// Go names no field on a breached or common temporary password: it is the first admin's
		throw codeOnField(err, 'password_breached', 'admin_password');
	});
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
 * first page, `status` and `q` applied by Go, and `status_counts` (the chips) riding the first page as its `meta`.
 */
export async function listTenantsPage(
	params: ListTenantsParams,
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<TenantDto, TenantStatusCounts>> {
	const envelope = await api.get('/v1/platform/tenants', listAllTenantsResponseSchema, {
		query: { status: params.status, q: params.q, ...cursorQuery(params) },
		signal,
		via
	});
	const page = toPage<'tenants', TenantDto, TenantStatusCounts>(envelope, 'tenants');
	if (envelope.status_counts) page.meta = envelope.status_counts;
	return page;
}

/**
 * Gateway for the platform-access trail: `GET /v1/platform/audit/access` (`platform.audit.view`).
 * Operator-only, so it lives under `features/operator` where `/v1/platform/*` is allowed.
 */
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import { listPlatformAccessResponseSchema, type PlatformAccessDto } from './schemas';

export interface PlatformAccessParams extends CursorParams {
	/** The operator's person id. */
	operator?: string;
	/** The company that was entered. */
	tenant?: string;
	/** Rows at or after this time (RFC 3339). */
	from?: string;
	/** Rows before this time (RFC 3339). */
	to?: string;
}

export async function listPlatformAccess(
	params: PlatformAccessParams = {},
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<PlatformAccessDto>> {
	const page = await api.get('/v1/platform/audit/access', listPlatformAccessResponseSchema, {
		query: {
			operator: params.operator,
			tenant: params.tenant,
			from: params.from,
			to: params.to,
			...cursorQuery(params)
		},
		signal,
		via
	});
	return toPage({ ...page, next_cursor: page.next_cursor ?? undefined }, 'entries');
}

/**
 * Gateway for the Home screens: one call per Home. Components never call it: they go through `queries.ts`.
 */
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { HomeLayout } from '#lib/api/generated/contract/home.ts';
import {
	homeSummarySchema,
	type HomeLayoutDto,
	myRemindersSchema,
	purchaseSummarySchema,
	type HomeKind,
	type HomeSummary,
	type MyReminders,
	type PurchaseSummaryDto
} from './schemas.ts';
import type { HomePeriod } from './home-date-period.ts';

/**
 * `GET /v1/crm/reminders?responsible=me`: the first `pageSize` reminders that remind the caller (soonest first), plus
 * a leaver's held for them as their manager. Read here, with the generated contract, so the Home page never loads
 * the Leads app.
 */
export function getMyReminders(
	pageSize: number,
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<MyReminders> {
	return api.get('/v1/crm/reminders', myRemindersSchema, {
		query: { responsible: 'me', page_size: pageSize },
		signal,
		via
	});
}

/**
 * `GET /v1/home/summary?kind=&period=`: the widgets of one Home that the caller may see, inside the widest scope their
 * role grants (ADR 0076). A widget the caller may not see is absent from the answer.
 */
export function getHomeSummary(
	kind: HomeKind,
	period: HomePeriod = 'this_month',
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<HomeSummary> {
	return api.get('/v1/home/summary', homeSummarySchema, {
		query: { kind, period },
		signal,
		via
	});
}

/** `PUT /v1/home/layouts?kind=`: saves over `version`; 409 when the saved layout moved since. */
export function putHomeLayout(
	kind: HomeKind,
	body: Pick<HomeLayoutDto, 'lanes' | 'hidden' | 'version'>
): Promise<HomeLayoutDto> {
	return api.putJson('/v1/home/layouts', body, HomeLayout, { query: { kind } });
}

/** `POST /v1/home/layout-resets?kind=`: back to the role's board. */
export function resetHomeLayout(kind: HomeKind): Promise<HomeLayoutDto> {
	return api.postJson('/v1/home/layout-resets', {}, HomeLayout, { query: { kind } });
}

/**
 * `GET /v1/purchase/summary`: what waits to be received, billed and paid (Home's Purchase card; it is not part of the
 * Home summary). Any purchase read opens it; a section the caller may not read is absent. Read here, with the
 * generated contract, so the Home page never loads the Purchase app or its schemas.
 */
export function getPurchaseSummary(
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<PurchaseSummaryDto> {
	return api.get('/v1/purchase/summary', purchaseSummarySchema, { signal, via });
}

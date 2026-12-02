/**
 * Gateway for the Home screens: one call per Home. Components never call it: they go through `queries.ts`.
 */
import { api } from '#lib/api/client.ts';
import { summarySchema, type PurchaseSummaryDto } from '#lib/features/purchase/schemas.ts';
import {
	homeSummarySchema,
	myRemindersSchema,
	type HomeKind,
	type HomeSummary,
	type MyReminders
} from './schemas.ts';

/**
 * `GET /v1/crm/reminders?responsible=me`: the first `pageSize` reminders that remind the caller (soonest first), plus
 * a leaver's held for them as their manager. Read here, with the generated contract, so the Home page never loads
 * the Leads app.
 */
export function getMyReminders(pageSize: number, signal?: AbortSignal): Promise<MyReminders> {
	return api.get('/v1/crm/reminders', myRemindersSchema, {
		query: { responsible: 'me', page_size: pageSize },
		signal
	});
}

/**
 * `GET /v1/home/summary?kind=`: the widgets of one Home that the caller may see, inside the widest scope their
 * role grants (ADR 0076). A widget the caller may not see is absent from the answer.
 */
export function getHomeSummary(kind: HomeKind, signal?: AbortSignal): Promise<HomeSummary> {
	return api.get('/v1/home/summary', homeSummarySchema, { query: { kind }, signal });
}

/**
 * `GET /v1/purchase/summary`: what waits to be received, billed and paid (Home's Purchase card; it is not part of the
 * Home summary). Any purchase read opens it; a section the caller may not read is absent. Read here, with Purchase's
 * own schema, so the Home page never loads the Purchase app.
 */
export function getPurchaseSummary(signal?: AbortSignal): Promise<PurchaseSummaryDto> {
	return api.get('/v1/purchase/summary', summarySchema, { signal });
}

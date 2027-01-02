/** Gateway for the company's workday rules and holiday calendar (`/v1/people`). HTTP shape and parse only. */
import { MAX_PAGE_SIZE } from '#lib/api/pagination.ts';
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	holidayListSchema,
	workdayPolicySchema,
	type HolidayBody,
	type HolidayList,
	type PatchWorkdayPolicy,
	type WorkdayPolicy
} from './schemas';

const RULES = '/v1/people/workday-rules';
const HOLIDAYS = '/v1/people/holidays';

export function getWorkdayPolicy(
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<WorkdayPolicy> {
	return api.get(RULES, workdayPolicySchema, { signal, via });
}

/** Only the settings sent change, against the version read (409 `version_conflict`). */
export function patchWorkdayPolicy(body: PatchWorkdayPolicy): Promise<WorkdayPolicy | null> {
	return api.patchResource(RULES, body, workdayPolicySchema);
}

/** Go pages this list by size only (no cursor): the most it gives, and the screen says when there are more. */
export function listHolidays(
	year: number,
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<HolidayList> {
	return api.get(HOLIDAYS, holidayListSchema, {
		query: { year, page_size: MAX_PAGE_SIZE },
		signal,
		via
	});
}

export const addHoliday = (body: HolidayBody) => api.post(HOLIDAYS, body);

export const renameHoliday = (id: string, name: string) =>
	api.patch(`${HOLIDAYS}/${seg(id)}`, { name });

export const deactivateHoliday = (id: string, reason: string) =>
	api.post(`${HOLIDAYS}/${seg(id)}/deactivate`, { reason });

export const reactivateHoliday = (id: string) => api.post(`${HOLIDAYS}/${seg(id)}/reactivate`, {});

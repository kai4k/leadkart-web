import { createQuery } from '@tanstack/svelte-query';
import type { LoadTransport } from '#lib/api/bff-client.ts';
import { ConflictError } from '#lib/api/api-errors.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import * as api from './api';
import type { HolidayBody, PatchWorkdayPolicy } from './schemas';

const policyKey = [...queryRoots.people, 'workday-rules'] as const;
const holidaysKey = [...queryRoots.people, 'holidays'] as const;

const workdayPolicyRead = (via?: LoadTransport) => ({
	queryKey: policyKey,
	queryFn: ({ signal }: { signal: AbortSignal }) => api.getWorkdayPolicy(signal, via)
});

export function workdayPolicyQuery() {
	return createQuery(() => workdayPolicyRead());
}

export function holidaysQuery(year: () => number) {
	return createQuery(() => ({
		queryKey: [...holidaysKey, year()] as const,
		queryFn: ({ signal }: { signal: AbortSignal }) => api.listHolidays(year(), signal)
	}));
}

export function saveWorkdayPolicyMutation() {
	return createResourceMutation({
		fn: (body: PatchWorkdayPolicy) => api.patchWorkdayPolicy(body),
		invalidate: () => [policyKey],
		invalidateOnError: (_vars, error) => (error instanceof ConflictError ? [policyKey] : []),
		successToast: 'Workday rules saved',
		inlineErrors: true
	});
}

export function addHolidayMutation() {
	return createResourceMutation({
		fn: (body: HolidayBody) => api.addHoliday(body),
		invalidate: () => [holidaysKey],
		successToast: 'Holiday added',
		inlineErrors: true
	});
}

export function renameHolidayMutation() {
	return createResourceMutation({
		fn: (v: { id: string; name: string }) => api.renameHoliday(v.id, v.name),
		invalidate: () => [holidaysKey],
		successToast: 'Holiday renamed',
		inlineErrors: true
	});
}

export function deactivateHolidayMutation() {
	return createResourceMutation({
		fn: (v: { id: string; reason: string }) => api.deactivateHoliday(v.id, v.reason),
		invalidate: () => [holidaysKey],
		successToast: 'Holiday removed'
	});
}

export function reactivateHolidayMutation() {
	return createResourceMutation({
		fn: (v: { id: string }) => api.reactivateHoliday(v.id),
		invalidate: () => [holidaysKey],
		successToast: 'Holiday restored'
	});
}

import { createQuery } from '@tanstack/svelte-query';
import type { LoadTransport } from '#lib/api/bff-client.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type { Report, ReportBox, ReportForm } from './schemas';

const root = [...queryRoots.people, 'daily-reports'] as const;
const keys = {
	lists: () => [...root, 'list'] as const,
	report: (id: string) => [...root, 'report', id] as const,
	today: () => [...root, 'today'] as const
};

type PageContext = { cursor: string | undefined; signal: AbortSignal };

export const reportsRead = (box: ReportBox, via?: LoadTransport) => ({
	queryKey: [...keys.lists(), box] as const,
	queryFn: ({ cursor, signal }: PageContext) => api.listReports({ box, cursor }, signal, via)
});

export function reportList(box: () => ReportBox): InfiniteList<Report> {
	return createInfiniteList<Report>({ read: () => reportsRead(box()) });
}

export const reportQuery = (id: () => string) =>
	createQuery(() => ({
		queryKey: keys.report(id()),
		queryFn: ({ signal }) => api.getReport(id(), signal)
	}));

export const todayRead = (via?: LoadTransport) => ({
	queryKey: keys.today(),
	queryFn: ({ signal }: { signal: AbortSignal }) => api.reportToday(signal, via)
});

export const todayQuery = (enabled: () => boolean) =>
	createQuery(() => ({ ...todayRead(), enabled: enabled() }));

export const createReportMutation = () =>
	createResourceMutation({
		fn: (body: ReportForm) => api.createReport(body),
		invalidate: () => [keys.lists(), keys.today()],
		successToast: 'Draft saved',
		inlineErrors: true
	});

export const editReportMutation = () =>
	createResourceMutation({
		fn: ({ id, body }: { id: string; body: ReportForm }) => api.editReport(id, body),
		invalidate: (v) => [keys.report(v.id), keys.lists(), keys.today()],
		successToast: 'Draft saved',
		inlineErrors: true
	});

function move<V extends { id: string }>(fn: (v: V) => Promise<void>, successToast: string) {
	return createResourceMutation({
		fn,
		invalidate: (v: V) => [keys.report(v.id), keys.lists(), keys.today()],
		invalidateOnError: (v: V) => [keys.report(v.id), keys.lists()],
		successToast,
		inlineErrors: true
	});
}

export const submitReportMutation = () =>
	move((v: { id: string }) => api.submitReport(v.id), 'Report submitted');

export const approveReportMutation = () =>
	move(
		(v: { id: string; comment: string }) => api.decideReport(v.id, 'approve', v.comment),
		'Report approved'
	);

export const returnReportMutation = () =>
	move(
		(v: { id: string; comment: string }) => api.decideReport(v.id, 'return', v.comment),
		'Report sent back'
	);

/**
 * The running totals of a bill being entered: the form is sent after a pause in the typing, and the last figures Go
 * answered stay on screen, marked out of date, until it answers for what is there now.
 */
import type { QueryClient } from '@tanstack/svelte-query';
import { billPreviewQuery } from './queries';
import type { BillPreview, BillPreviewBody } from './schemas';

export function createBillPreview(
	getBody: () => BillPreviewBody | undefined,
	{ client, delayMs = 400 }: { client?: () => QueryClient; delayMs?: number } = {}
) {
	let settled = $state.raw<BillPreviewBody>();
	$effect(() => {
		const body = getBody();
		if (!body) {
			settled = undefined;
			return;
		}
		const timer = setTimeout(() => (settled = body), delayMs);
		return () => clearTimeout(timer);
	});

	const query = billPreviewQuery(() => settled, client);
	let good = $state.raw<{ asked: string; preview: BillPreview }>();
	$effect(() => {
		if (!settled) good = undefined;
		else if (query.data) good = query.data;
	});

	const current = $derived(JSON.stringify(getBody()));
	return {
		/** the last answer, which may be for earlier figures */
		get amounts() {
			return good?.preview;
		},
		get stale() {
			return good !== undefined && good.asked !== current;
		},
		/** why there is no answer for what is on the form now: Go's refusal, or a fetch that failed */
		get failure() {
			return query.isError && JSON.stringify(settled) === current ? query.error : undefined;
		},
		get pending() {
			return query.isFetching;
		},
		retry() {
			void query.refetch();
		}
	};
}

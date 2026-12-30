import { createQuery } from '@tanstack/svelte-query';
import type { LoadTransport } from '#lib/api/bff-client.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type { BoardRow, Review, ReviewForm } from './schemas';

const root = [...queryRoots.people, 'reviews'] as const;
const keys = {
	lists: () => [...root, 'list'] as const,
	review: (id: string) => [...root, 'review', id] as const,
	summary: (member: string, month: string) => [...root, 'summary', member, month] as const
};

type PageContext = { cursor: string | undefined; signal: AbortSignal };

export const myReviewsRead = (via?: LoadTransport) => ({
	queryKey: [...keys.lists(), 'mine'] as const,
	queryFn: ({ cursor, signal }: PageContext) => api.listMyReviews({ cursor }, signal, via)
});

const boardRead = (month: string, via?: LoadTransport) => ({
	queryKey: [...keys.lists(), 'board', month] as const,
	queryFn: ({ cursor, signal }: PageContext) => api.listBoard({ month, cursor }, signal, via)
});

export function myReviewList(enabled: () => boolean): InfiniteList<Review> {
	return createInfiniteList<Review>({ read: () => ({ ...myReviewsRead(), enabled: enabled() }) });
}

export function boardList(month: () => string, enabled: () => boolean): InfiniteList<BoardRow> {
	return createInfiniteList<BoardRow>({
		read: () => ({ ...boardRead(month()), enabled: enabled() })
	});
}

export const reviewQuery = (id: () => string) =>
	createQuery(() => ({
		queryKey: keys.review(id()),
		queryFn: ({ signal }) => api.getReview(id(), signal)
	}));

export const monthSummaryQuery = (member: () => string, month: () => string) =>
	createQuery(() => ({
		queryKey: keys.summary(member(), month()),
		queryFn: ({ signal }) => api.monthSummary(member(), month(), signal),
		enabled: Boolean(member()) && Boolean(month())
	}));

export const createReviewMutation = () =>
	createResourceMutation({
		fn: (v: { member: string; month: string; form: ReviewForm }) =>
			api.createReview(v.member, v.month, v.form),
		invalidate: () => [keys.lists()],
		successToast: 'Draft saved',
		inlineErrors: true
	});

function change<V extends { id: string }>(fn: (v: V) => Promise<void>, successToast: string) {
	return createResourceMutation({
		fn,
		invalidate: (v: V) => [keys.review(v.id), keys.lists()],
		invalidateOnError: (v: V) => [keys.review(v.id), keys.lists()],
		successToast,
		inlineErrors: true
	});
}

export const editReviewMutation = () =>
	change((v: { id: string; form: ReviewForm }) => api.editReview(v.id, v.form), 'Review saved');

export const shareReviewMutation = () =>
	change((v: { id: string }) => api.shareReview(v.id), 'Review shared');

export const acknowledgeReviewMutation = () =>
	change(
		(v: { id: string; comment: string }) => api.acknowledgeReview(v.id, v.comment),
		'Review acknowledged'
	);

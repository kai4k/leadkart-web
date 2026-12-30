/** Gateway for monthly reviews (`/v1/people/reviews`). HTTP shape and parse only. */
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { cursorQuery, toPage, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	createdReviewSchema,
	monthSummarySchema,
	reviewBoardSchema,
	reviewListSchema,
	reviewSchema,
	type BoardRow,
	type Review,
	type ReviewForm
} from './schemas';

const REVIEWS = '/v1/people/reviews';

export async function listMyReviews(
	params: { cursor?: string },
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<Review>> {
	const res = await api.get(REVIEWS, reviewListSchema, {
		query: { box: 'mine', ...cursorQuery(params) },
		signal,
		via
	});
	return toPage(res, 'items');
}

export async function listBoard(
	params: { month: string; cursor?: string },
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<BoardRow>> {
	const res = await api.get(`${REVIEWS}/board`, reviewBoardSchema, {
		query: { month: params.month, ...cursorQuery(params) },
		signal,
		via
	});
	return toPage(res, 'items');
}

export const getReview = (id: string, signal?: AbortSignal) =>
	api.get(`${REVIEWS}/${seg(id)}`, reviewSchema, { signal });

export const monthSummary = (member: string, month: string, signal?: AbortSignal) =>
	api.get('/v1/people/month-summary', monthSummarySchema, { query: { member, month }, signal });

/** An unchosen rating goes as null. */
const content = (form: ReviewForm) => ({
	...form,
	rating: form.rating ? Number(form.rating) : null
});

export const createReview = (member: string, month: string, form: ReviewForm) =>
	api.postJson(REVIEWS, { member, month, ...content(form) }, createdReviewSchema);

export const editReview = (id: string, form: ReviewForm) =>
	api.patch(`${REVIEWS}/${seg(id)}`, content(form));

export const shareReview = (id: string) => api.post(`${REVIEWS}/${seg(id)}/share`, {});

export const acknowledgeReview = (id: string, comment: string) =>
	api.post(`${REVIEWS}/${seg(id)}/acknowledge`, { comment });

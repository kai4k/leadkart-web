/** Monthly reviews, from the generated Go contract. */
import { z } from 'zod';
import {
	CreatedReviewResponse,
	ListReviewsResponse,
	ReviewBoardResponse,
	ReviewDto,
	ReviewMonthSummaryDto
} from '#lib/api/generated/contract/people.ts';

export const reviewSchema = ReviewDto;
export const reviewListSchema = ListReviewsResponse;
export const reviewBoardSchema = ReviewBoardResponse;
export const monthSummarySchema = ReviewMonthSummaryDto;
export const createdReviewSchema = CreatedReviewResponse;

export type Review = z.output<typeof ReviewDto>;
export type BoardRow = z.output<typeof ReviewBoardResponse>['items'][number];
export type MonthSummary = z.output<typeof ReviewMonthSummaryDto>;
export type ReviewView = 'team' | 'mine';

export const reviewFormSchema = z.object({
	rating: z.string(),
	strengths: z.string().max(4000, 'form.tooLong'),
	improvements: z.string().max(4000, 'form.tooLong'),
	goals: z.string().max(4000, 'form.tooLong'),
	manager_note: z.string().max(4000, 'form.tooLong')
});
export type ReviewForm = z.input<typeof reviewFormSchema>;

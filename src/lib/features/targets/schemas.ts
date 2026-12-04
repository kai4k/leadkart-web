/**
 * Sales-target schemas: the generated contract (`GET /v1/sales-targets`, `PUT /v1/sales-targets/{periodId}`,
 * the history read), unchanged. Money is integer paise; a month is `YYYY-MM`; a team's target and its achievement
 * are rolled up by Go through the reporting tree, never added up here.
 */
import type { z } from 'zod';
import {
	SalesTargetHistoryResponse,
	SalesTargetsResponse,
	type SetSalesTargetMonthsRequest,
	type SetSalesTargetsRequest
} from '#lib/api/generated/contract/orders.ts';

export const targetsBoardSchema = SalesTargetsResponse;
export type TargetsBoard = z.output<typeof targetsBoardSchema>;
export type TargetNode = TargetsBoard['nodes'][number];

export const targetHistorySchema = SalesTargetHistoryResponse;
export type TargetHistory = z.output<typeof targetHistorySchema>;

export type SetTargetsRequest = z.input<typeof SetSalesTargetsRequest>;
export type SetTargetsPlan = SetTargetsRequest['plans'][number];

/** The save across months (a quarter spread over its months): every plan names its month. */
export type SetTargetMonthsRequest = z.input<typeof SetSalesTargetMonthsRequest>;

/** What a month is: `2026-11`. */
export type Period = string;

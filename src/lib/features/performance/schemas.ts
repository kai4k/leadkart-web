/** Activity-target schemas: the generated contract, unchanged. Money (`collections_paise`) is integer paise. */
import type { z } from 'zod';
import {
	ActivityTargetsResponse,
	type SetActivityTargetsRequest
} from '#lib/api/generated/contract/analytics.ts';

export const activityGridSchema = ActivityTargetsResponse;
export type ActivityGrid = z.output<typeof activityGridSchema>;
export type ActivityMember = ActivityGrid['members'][number];

export type SetActivityRequest = z.input<typeof SetActivityTargetsRequest>;
export type ActivityPlan = SetActivityRequest['plans'][number];

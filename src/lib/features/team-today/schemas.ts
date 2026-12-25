/** The team's day, from the generated Go contract. */
import type { z } from 'zod';
import { TeamTodayResponse } from '#lib/api/generated/contract/people.ts';

export const teamTodaySchema = TeamTodayResponse;

export type TeamRow = z.output<typeof TeamTodayResponse>['items'][number];
export type TeamSummary = z.output<typeof TeamTodayResponse>['summary'];
export type TeamFilter = { date: string; status: string; sort: string };

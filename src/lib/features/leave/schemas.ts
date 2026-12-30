/** Leave types, requests and balances, from the generated Go contract; the form rules are what Go refuses. */
import { z } from 'zod';
import { requiredText } from '#lib/api/form-field-rules.ts';
import {
	type ApplyLeaveRequest,
	type CreateLeaveTypeRequest,
	type LeaveAdjustmentRequest,
	type LeaveBalanceDto,
	LeaveBalanceRegisterResponse,
	type LeaveBalanceRegisterRowDto,
	LeaveBalancesResponse,
	LeavePreviewDto,
	LeaveRequestDetailDto,
	type LeaveRequestDto,
	type LeaveTypeDto,
	ListLeaveRequestsResponse,
	ListLeaveTypesResponse
} from '#lib/api/generated/contract/people.ts';

export const typeListSchema = ListLeaveTypesResponse;
export const requestListSchema = ListLeaveRequestsResponse;
export const requestDetailSchema = LeaveRequestDetailDto;
export const previewSchema = LeavePreviewDto;
export const balancesSchema = LeaveBalancesResponse;
export const balanceRegisterSchema = LeaveBalanceRegisterResponse;

export type LeaveType = z.output<typeof LeaveTypeDto>;
export type LeaveTypeBody = z.input<typeof CreateLeaveTypeRequest>;
export type LeaveRequest = z.output<typeof LeaveRequestDto>;
export type ApplyBody = z.input<typeof ApplyLeaveRequest>;
export type PreviewParams = Pick<
	ApplyBody,
	'leave_type_id' | 'from_date' | 'to_date' | 'from_half' | 'to_half'
>;
export type Balance = z.output<typeof LeaveBalanceDto>;
export type BalanceRow = z.output<typeof LeaveBalanceRegisterRowDto>;
export type BalanceRegisterMeta = Pick<
	z.output<typeof LeaveBalanceRegisterResponse>,
	'year' | 'types'
>;
export type AdjustmentBody = z.input<typeof LeaveAdjustmentRequest>;
export type LeaveBox = 'mine' | 'to_decide' | 'all';

/** Go caps a quota, a carry-forward and an adjustment at 730 half days, a year of days. */
const MAX_DAYS = 365;
const DAYS = /^\d+(\.5)?$/;

const dayCount = z
	.string()
	.regex(DAYS, 'form.invalid')
	.refine((v) => Number(v) <= MAX_DAYS, 'form.tooLong');

export const typeFormSchema = z.object({
	code: z
		.string()
		.trim()
		.regex(/^[A-Z0-9]{1,4}$/, 'form.invalid'),
	name: requiredText(60),
	paid: z.boolean(),
	unlimited: z.boolean(),
	half_day_allowed: z.boolean(),
	quota_days: dayCount,
	carry_days: dayCount
});
export type TypeForm = z.input<typeof typeFormSchema>;

export const applyFormSchema = z
	.object({
		leave_type_id: z.string().min(1, 'form.required'),
		from_date: z.string().min(1, 'form.required'),
		to_date: z.string().min(1, 'form.required'),
		from_half: z.enum(['full', 'second_half']),
		to_half: z.enum(['full', 'first_half']),
		reason: z.string().max(500, 'form.tooLong')
	})
	.refine((v) => v.to_date >= v.from_date, { path: ['to_date'], message: 'form.invalid' });
export type ApplyForm = z.input<typeof applyFormSchema>;

export const adjustFormSchema = z.object({
	leave_type_id: z.string().min(1, 'form.required'),
	days: z
		.string()
		.regex(/^-?\d+(\.5)?$/, 'form.invalid')
		.refine((v) => Number(v) !== 0 && Math.abs(Number(v)) <= MAX_DAYS, 'form.invalid'),
	reason: requiredText(500)
});

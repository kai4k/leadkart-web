/**
 * Tasks (work items) as Go sends them: the generated contract, unchanged. A task knows its lead (`lead_id`) when it
 * was made from one; `assigned_by_membership_id` is whoever last reassigned it (ADR 0076 G4e).
 */
import { z } from 'zod';
import { optionalText, requiredText } from '#lib/api/form-field-rules.ts';
import {
	type BulkReassignWorkItemsRequest,
	BulkReassignWorkItemsResponse,
	CreateWorkItemRequest,
	CreateWorkItemResponse,
	CreateTaskSeriesResponse,
	ListTaskSeriesResponse,
	ListWorkItemReviewsResponse,
	TaskSeriesDto,
	type TaskSeriesRequest,
	DashboardResponse,
	type ReassignWorkItemRequest,
	WorkItemDto as workItemDtoSchema,
	ListWorkItemAssignmentsResponse,
	ListWorkItemsResponse,
	TasksHandoverSummaryResponse,
	type WorkItemAssignmentDto
} from '#lib/api/generated/contract/tasks.ts';

export type WorkItem = z.output<typeof workItemDtoSchema>;
export const workItemSchema = workItemDtoSchema;
export const listWorkItemsResponseSchema = ListWorkItemsResponse;

/** A task still to be done: terminal ones (completed, cancelled) are never handed over. */
export const OPEN_STATES = ['pending', 'in_progress', 'overdue'] as const;
export type OpenState = (typeof OPEN_STATES)[number];

/**
 * `POST /v1/tasks/work-items/bulk-reassign`: either named tasks (`work_item_ids`, up to 500) or "everything of member
 * A" (`from_assignee_membership_id`), to member B with a reason. Go refuses both (`invalid_selection`); the type makes
 * the caller choose one.
 */
type BulkBody = z.input<typeof BulkReassignWorkItemsRequest>;
export type BulkReassignRequest = Pick<BulkBody, 'to_assignee_membership_id' | 'reason'> &
	(
		| { work_item_ids: string[]; from_assignee_membership_id?: undefined }
		| { work_item_ids?: undefined; from_assignee_membership_id: string }
	);

/** `{ batch_id, assigned, skipped: [{ work_item_id, code }], remaining }`. */
export const bulkReassignResponseSchema = BulkReassignWorkItemsResponse;
export type BulkReassignResult = Pick<
	z.output<typeof bulkReassignResponseSchema>,
	'batch_id' | 'assigned' | 'skipped' | 'remaining'
>;

/** `GET /v1/tasks/work-items/handover-summary?assignee=`: `{ assignee_membership_id, open, open_by_state }`. */
export const handoverSummarySchema = TasksHandoverSummaryResponse;
export type TasksHandoverSummary = z.output<typeof handoverSummarySchema>;

export const workItemAssignmentsResponseSchema = ListWorkItemAssignmentsResponse;
export type WorkItemAssignment = z.output<typeof WorkItemAssignmentDto>;

/** `GET /v1/tasks/work-items/dashboard`: the counts of the tasks a view shows. */
export const taskCountsResponseSchema = DashboardResponse;
export type TaskCounts = z.output<typeof taskCountsResponseSchema>;
/** `mine`: assigned to me only. `include_team`: the caller's whole scope. Neither: mine and the ones I assigned. */
export type TaskCountsParams = { mine?: true; include_team?: true };

// ── The list screen ─────────────────────────────────────────────────

export type TaskType = WorkItem['type'];
export type TaskPriority = WorkItem['priority'];
export type TaskState = WorkItem['state'];

/** Go's filters and sorts of `GET /v1/tasks/work-items` (`tasks.work_items`, ADR 0089). */
export interface ListTasksParams {
	state?: TaskState[];
	type?: TaskType[];
	priority?: TaskPriority[];
	/** only the tasks that are not finished */
	open?: boolean;
	/** inclusive business days (`YYYY-MM-DD`) */
	due_from?: string;
	due_to?: string;
	assignee?: string[];
	team?: string;
	/** only what waits on the caller's review (`due:asc` only) */
	box?: 'to_review';
	/** `due:asc` (default), `created:desc` or `priority:desc` */
	sort?: string;
	cursor?: string;
	page_size?: number;
}

/** The new-task form: what, who, and when (a day and a time on the business clock). */
/** Go's cap on a cancellation or reassignment reason, in UTF-8 bytes. */
export const REASON_MAX_BYTES = 1000;

export const createTaskSchema = z.object({
	title: requiredText(200, 'form.required'),
	description: optionalText(4000).optional(),
	type: CreateWorkItemRequest.shape.type,
	priority: CreateWorkItemRequest.shape.priority.unwrap(),
	assigned_to_membership_id: z.string().min(1, 'form.errors.ownerRequired'),
	due_date: z.string().min(1, 'form.required'),
	due_time: z.string().regex(/^\d{2}:\d{2}$/, 'form.required'),
	review_required: z.boolean(),
	/** blank: Go names the assigner or the assignee's manager */
	reviewer_membership_id: z.string(),
	remind_before_minutes: z.enum(['0', '15', '60', '1440'])
});
export type CreateTaskForm = z.output<typeof createTaskSchema>;
export type CreateTaskRequest = z.input<typeof CreateWorkItemRequest>;
export const createTaskResponseSchema = CreateWorkItemResponse;

/** The reassign form: the new assignee and, optionally, why. */
export const reassignTaskSchema = z.object({
	new_assignee_membership_id: z.string().min(1, 'form.errors.ownerRequired'),
	reason: optionalText(REASON_MAX_BYTES).optional()
});
export type ReassignTaskRequest = z.input<typeof ReassignWorkItemRequest>;

// ── Review ──────────────────────────────────────────────────────────

export const workItemReviewsSchema = ListWorkItemReviewsResponse;
export type WorkItemReview = z.output<typeof workItemReviewsSchema>['items'][number];

// ── Recurring tasks ─────────────────────────────────────────────────

export const taskSeriesSchema = TaskSeriesDto;
export type TaskSeries = z.output<typeof taskSeriesSchema>;
export const listTaskSeriesSchema = ListTaskSeriesResponse;
export const createTaskSeriesResponseSchema = CreateTaskSeriesResponse;
export type CreateTaskSeriesRequest = z.input<typeof TaskSeriesRequest>;

export const seriesSchema = z
	.object({
		title: requiredText(200, 'form.required'),
		description: optionalText(4000).optional(),
		type: z.enum(['manual', 'custom']),
		priority: CreateWorkItemRequest.shape.priority.unwrap(),
		assigned_to_membership_id: z.string().min(1, 'form.errors.ownerRequired'),
		review_required: z.boolean(),
		reviewer_membership_id: z.string(),
		kind: z.enum(['daily', 'weekly', 'monthly']),
		/** 0 is Sunday */
		weekdays: z.array(z.string()),
		month_day: z.number().int().gte(1).lte(31).nullable(),
		due_time: z.string().regex(/^\d{2}:\d{2}$/, 'form.required'),
		starts_on: z.string().min(1, 'form.required'),
		ends_on: z.string()
	})
	.superRefine((v, ctx) => {
		if (v.kind === 'weekly' && v.weekdays.length === 0)
			ctx.addIssue({ code: 'custom', path: ['weekdays'], message: 'form.required' });
		if (v.kind === 'monthly' && v.month_day === null)
			ctx.addIssue({ code: 'custom', path: ['month_day'], message: 'form.required' });
	});
export type SeriesForm = z.output<typeof seriesSchema>;

/** How the shared `HandoverDialog` hands over a leaver's open tasks (ADR 0076 G4e). */
import type { HandoverConfig } from '#lib/components/data/handover-config.ts';
import { createMemberPicker } from '#lib/features/users/index.ts';
import { reassignTasksMutation } from './queries';
import { taskReassignSummary } from './view-models';
import type { BulkReassignResult, WorkItem } from './schemas';

export const taskHandover: HandoverConfig<BulkReassignResult, WorkItem> = {
	noun: { one: 'task', other: 'tasks' },
	formId: 'tasks-handover-form',
	errorLines: {
		403: "You don't have permission to reassign these tasks.",
		404: 'These tasks could not be found.'
	},
	useMutation: reassignTasksMutation,
	// Go bounds the task search by the tasks scope, not the lead one (a task-only manager may not hold leads.assign)
	usePicker: () => createMemberPicker('task', { activeOnly: true }),
	summarise: taskReassignSummary
};

/** How the shared `HandoverDialog` hands over a leaver's leads (ADR 0076 L6). */
import type { HandoverConfig } from '#lib/components/data/handover-config.ts';
import { createMemberPicker } from '#lib/features/users/index.ts';
import { bookAssignMutation, bulkAssignMutation } from './queries';
import { bulkAssignSummary } from './view-models';
import type { BulkAssignResult, HandoverLead } from './schemas';

/** "Assign the whole book" of one handover (ADR 0077): the same dialog, the mutation names the batch. */
export const leadBookHandover: HandoverConfig<BulkAssignResult, HandoverLead> = {
	noun: { one: 'lead', other: 'leads' },
	formId: 'book-handover-form',
	errorLines: {
		403: "You don't have permission to reassign these leads.",
		404: 'These leads could not be found.'
	},
	useMutation: bookAssignMutation,
	usePicker: () => createMemberPicker('lead', { activeOnly: true }),
	summarise: bulkAssignSummary
};

export const leadHandover: HandoverConfig<BulkAssignResult, HandoverLead> = {
	noun: { one: 'lead', other: 'leads' },
	formId: 'handover-form',
	errorLines: {
		403: "You don't have permission to reassign these leads.",
		404: 'These leads could not be found.'
	},
	useMutation: bulkAssignMutation,
	usePicker: () => createMemberPicker('lead', { activeOnly: true }),
	summarise: bulkAssignSummary
};

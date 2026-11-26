/** How the shared `HandoverDialog` hands over a leaver's leads (ADR 0076 L6). */
import type { HandoverConfig } from '#lib/components/data/handover-config.ts';
import { createMemberPicker } from '#lib/features/users/index.ts';
import { bulkAssignMutation } from './queries';
import { bulkAssignSummary } from './view-models';
import type { BulkAssignResult, HandoverLead } from './schemas';

export const leadHandover: HandoverConfig<BulkAssignResult, HandoverLead> = {
	noun: { one: 'lead', other: 'leads' },
	formId: 'handover-form',
	errorLines: {
		403: "You don't have permission to reassign these leads.",
		404: 'These leads could not be found.'
	},
	useMutation: bulkAssignMutation,
	usePicker: () => createMemberPicker('lead'),
	summarise: bulkAssignSummary
};

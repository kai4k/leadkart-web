/**
 * The one name of a reminder's type (W3 lists 4, Task 4): a lead's reminders, the follow-ups worklist and Home's
 * "My reminders" all say it the same way. The types are the contract's (`ReminderDto.type`); the filter offers each.
 */
import type { components } from '#lib/api/generated/index.ts';

export type ReminderType = components['schemas']['ReminderDto']['type'];

const REMINDER_TYPE_LABEL: Readonly<Record<ReminderType, string>> = {
	callback: 'Callback',
	mature_lead: 'Reorder follow-up',
	manual: 'Manual',
	// a newly assigned lead's first call (Go plan T17: `first_call_hours` sets it)
	first_call: 'First call'
};

export const REMINDER_TYPES = Object.keys(REMINDER_TYPE_LABEL) as ReminderType[];

export const reminderTypeLabel = (type: ReminderType): string => REMINDER_TYPE_LABEL[type];

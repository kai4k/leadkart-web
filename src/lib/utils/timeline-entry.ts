/**
 * Display shapes for the keyset-paged histories (lead assignments, lead reminder assignments, task assignments,
 * calls): ONE entry shape the paged timeline draws, and the ONE mapper for Go's three assignment trails.
 * Pure: names arrive as a lookup, never fetched here.
 */
import { attributedTo } from './attribution.ts';
import { relativeTime } from './format.ts';

/** One event as the timeline draws it. */
export interface TimelineEntry {
	id: string;
	title: string;
	/** Relative text ("2 hours ago") and the machine-readable instant. */
	time: string;
	datetime: string;
	accent?: 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
	/** Secondary lines under the title: the first is the body, the rest are captions. */
	lines: string[];
}

/** What the three assignment trails share (Go: LeadAssignmentDto, LeadReminderAssignmentDto, WorkItemAssignmentDto). */
export interface AssignmentRow {
	id: string;
	previous_assignee_membership_id?: string;
	assignee_membership_id: string;
	/** The member who moved it; absent when platform staff did (`by_support`), who are never named (ADR 0077). */
	assigned_by_membership_id?: string;
	by_support?: boolean;
	reason?: string;
	batch_id?: string;
	assigned_at: string;
}

/** `nameOf` resolves a membership id to a name ("(left)" for a leaver, never the raw id). */
export function assignmentEntry(
	row: AssignmentRow,
	nameOf: (membershipId: string) => string
): TimelineEntry {
	const to = nameOf(row.assignee_membership_id);
	const title = row.previous_assignee_membership_id
		? `Reassigned · ${nameOf(row.previous_assignee_membership_id)} → ${to}`
		: `Assigned · ${to}`;
	// platform staff who moved it read as "LeadKart support": the operator is never named
	const who = attributedTo(
		{
			bySupport: !row.assigned_by_membership_id && Boolean(row.by_support),
			membershipId: row.assigned_by_membership_id
		},
		nameOf
	);
	const by = `By ${who}${row.batch_id ? ' · part of a bulk move' : ''}`;
	return {
		id: row.id,
		title,
		time: relativeTime(row.assigned_at),
		datetime: row.assigned_at,
		lines: row.reason ? [row.reason, by] : [by]
	};
}

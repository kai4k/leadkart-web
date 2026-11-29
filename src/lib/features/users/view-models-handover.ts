/**
 * Pure shapes for the leaver handover (ADR 0077): the request the deactivate dialog sends, the lines of
 * its counts tray, and the rows of the Handover tray on a leaver's page.
 */
import type { DeactivateUserRequest, HandoverPreview, UserDto } from './types';

export type WorkTo = 'manager' | 'member' | 'auto';

export interface HandoverChoice {
	workTo: WorkTo;
	/** The named receiver; used only with `member`. */
	workMember: string;
	/** The new manager of the reports; '' = their team lead. */
	reportsTo: string;
}

/** The body's `handover`: absent fields mean the team lead (Go's default), so nothing is sent for them. */
export function handoverRequest(choice: HandoverChoice): DeactivateUserRequest['handover'] {
	return {
		work: {
			to: choice.workTo,
			...(choice.workTo === 'member' && choice.workMember
				? { membership_id: choice.workMember }
				: {})
		},
		...(choice.reportsTo ? { reports_to_membership_id: choice.reportsTo } : {})
	};
}

function plural(n: number, one: string, many: string): string {
	return `${n} ${n === 1 ? one : many}`;
}

/** What the deactivation settles, as short lines (nothing for a count of zero). */
export function handoverTrayLines(preview: HandoverPreview | undefined): string[] {
	if (!preview) return [];
	const lines: string[] = [];
	if (preview.direct_reports > 0)
		lines.push(`${plural(preview.direct_reports, 'person reports', 'people report')} to them`);
	if (preview.pending_requests_raised > 0)
		lines.push(
			`${plural(preview.pending_requests_raised, 'permission request', 'permission requests')} they raised will be cancelled`
		);
	if (preview.requests_waiting_on_them > 0)
		lines.push(
			`${plural(preview.requests_waiting_on_them, 'request', 'requests')} waiting on them go to their team lead`
		);
	return lines;
}

type Handover = NonNullable<UserDto['handover']>;

export interface HandoverRow {
	kind: string;
	label: string;
	/** Assigned and left, in words. */
	detail: string;
	tone: 'success' | 'warning' | 'neutral';
	statusLabel: string;
}

const KIND_LABEL: Record<string, string> = { leads: 'Leads', tasks: 'Open tasks' };

/** One row per kind the modules reported, plus a running row for each that has not. */
export function handoverRows(handover: Handover): HandoverRow[] {
	const reported = new Map(handover.work.map((w) => [w.kind, w]));
	return ['leads', 'tasks'].map((kind) => {
		const label = KIND_LABEL[kind] ?? kind;
		const w = reported.get(kind as 'leads' | 'tasks');
		if (!w) return { kind, label, detail: 'Moving now', tone: 'neutral', statusLabel: 'Running' };
		if (w.left > 0)
			return {
				kind,
				label,
				detail: `${w.assigned} moved, ${w.left} still with them`,
				tone: 'warning',
				statusLabel: 'Needs an owner'
			};
		return {
			kind,
			label,
			detail: `${w.assigned} moved`,
			tone: 'success',
			statusLabel: 'Done'
		};
	});
}

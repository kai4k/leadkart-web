/**
 * Pure shapes for the leaver handover (ADR 0077): the request the deactivate dialog sends, the lines of
 * its counts tray and its choices, the rows of the Handover tray on a leaver's page, and how often a running
 * hand-over is read again. No async, no DOM, no side effects.
 */
import { plural } from '#lib/utils/format.ts';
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
			// the approver is computed: a moved report's requests go to their new manager, a report that
			// cannot move keeps waiting on the next manager up (LVR-I8)
			`${plural(preview.requests_waiting_on_them, 'request waits', 'requests wait')} on them: each goes to the requester's new manager`
		);
	return lines;
}

/** What the member holds today, for the same tray (the route reads the counts; LVR-M12). */
export function holdingsLines(holds: {
	leadsByStage?: Record<string, number>;
	reminders?: number;
	openTasks?: number;
}): { leads: string | null; tasks: string | null } {
	const leads = Object.values(holds.leadsByStage ?? {}).reduce((sum, n) => sum + n, 0);
	const reminders = holds.reminders ?? 0;
	const tasks = holds.openTasks ?? 0;
	return {
		leads:
			leads > 0
				? `They hold ${plural(leads, 'lead', 'leads')}${reminders > 0 ? `, with ${plural(reminders, 'follow-up', 'follow-ups')}` : ''}`
				: null,
		tasks: tasks > 0 ? `They hold ${plural(tasks, 'open task', 'open tasks')}` : null
	};
}

/** A name for a member id, as the screen resolved it ('' while it has not). */
export type NameOf = (id: string | undefined) => string;

/** A `NameOf` over the names a screen read (`memberNamesQuery`): '' for an id it has not resolved. */
export function nameLookup(
	names: ReadonlyMap<string, { display_name: string }> | undefined
): NameOf {
	return (id) => (id ? (names?.get(id)?.display_name ?? '') : '');
}

/**
 * The "their team lead" choice, by name (LVR-M12). The work goes to the work manager (the nearest member up the
 * chain who may work leads and tasks, LVR-I6), who is not always the team lead; when nobody may, the work waits.
 */
export function managerChoice(
	preview: HandoverPreview | undefined,
	nameOf: NameOf
): { label: string; hint?: string } {
	const lead = nameOf(preview?.effective_manager);
	const label = lead ? `Their team lead, ${lead}` : 'Their team lead';
	if (!preview) return { label };
	if (!preview.work_manager)
		return {
			label,
			hint: 'Nobody above them can work leads and tasks: the work will wait for an owner'
		};
	if (preview.work_manager !== preview.effective_manager) {
		const up = nameOf(preview.work_manager);
		return {
			label,
			hint: `${up || 'The next manager up'} takes the work: the nearest who can work leads and tasks`
		};
	}
	return { label };
}

/** The auto choice's hint: from how many teammates (none: the choice is off). */
export function autoHint(preview: HandoverPreview | undefined): string | undefined {
	if (!preview) return undefined;
	return preview.auto_candidates === 0
		? 'No teammate can take the work'
		: `The lightest-loaded of ${plural(preview.auto_candidates, 'teammate', 'teammates')}`;
}

type Handover = NonNullable<UserDto['handover']>;

export interface HandoverRow {
	kind: string;
	label: string;
	/** Assigned, to whom, and what is left, in words. */
	detail: string;
	tone: 'success' | 'warning' | 'neutral';
	statusLabel: string;
}

const KIND_LABEL: Record<string, string> = { leads: 'Leads', tasks: 'Open tasks' };

/**
 * One row per kind the modules reported, with its new owner by name (the spec's tray, LVR-M12), plus a row for
 * each that has not: running, or not finished once the hand-over needs attention (LVR-I4).
 */
export function handoverRows(handover: Handover, nameOf: NameOf = () => ''): HandoverRow[] {
	const reported = new Map(handover.work.map((w) => [w.kind, w]));
	return ['leads', 'tasks'].map((kind) => {
		const label = KIND_LABEL[kind] ?? kind;
		const w = reported.get(kind as 'leads' | 'tasks');
		if (!w)
			return handover.status === 'needs_attention'
				? { kind, label, detail: 'Did not finish', tone: 'warning', statusLabel: 'Needs attention' }
				: { kind, label, detail: 'Moving now', tone: 'neutral', statusLabel: 'Running' };
		const to = nameOf(w.to);
		const moved = `${w.assigned} moved${to && w.assigned > 0 ? ` to ${to}` : ''}`;
		if (w.left > 0)
			return {
				kind,
				label,
				detail: `${moved}, ${w.left} still with them`,
				tone: 'warning',
				statusLabel: 'Needs an owner'
			};
		return { kind, label, detail: moved, tone: 'success', statusLabel: 'Done' };
	});
}

/** The tray's other lines: the requests the deactivation cancelled and where the reports went. */
export function handoverSummaryLines(handover: Handover, nameOf: NameOf = () => ''): string[] {
	const lines: string[] = [];
	if (handover.requests_cancelled > 0)
		lines.push(
			`${plural(handover.requests_cancelled, 'permission request', 'permission requests')} cancelled, requester left`
		);
	const { moved, skipped, to } = handover.reports;
	if (moved > 0 || skipped > 0) {
		const under = nameOf(to);
		lines.push(
			`${plural(moved, 'report', 'reports')} moved${under && moved > 0 ? ` under ${under}` : ''}${skipped > 0 ? `, ${skipped} could not move` : ''}`
		);
	}
	return lines;
}

/** The ids the tray names: who took each kind, and the reports' new manager. */
export function handoverNameIds(handover: Handover): string[] {
	return [...handover.work.map((w) => w.to), handover.reports.to].filter((id): id is string =>
		Boolean(id)
	);
}

/** The hand-over still wants a person: records stayed, or a module never finished (the Team list's flag). */
export function handoverWaits(status: string | undefined): boolean {
	return status === 'needs_owner' || status === 'needs_attention';
}

/** The hand-over is still moving: the manual hand-over tools stay closed so they never race it (LVR-I10). */
export function handoverMoving(status: string | undefined): boolean {
	return status === 'running';
}

const POLL_FIRST_MS = 2000;
const POLL_MAX_MS = 30_000;
const POLL_CAP = 20;

/**
 * How long to wait before reading a running hand-over again (LVR-I4): 2 s, then half as long again each time, at
 * most 30 s, and never after 20 reads (Go marks it needs_attention after 15 minutes; a page left open stops
 * asking). Nothing to wait for once it settled or needs attention.
 */
export function handoverPollDelay(status: string | undefined, reads: number): number | false {
	if (status !== 'running' || reads >= POLL_CAP) return false;
	return Math.min(POLL_FIRST_MS * 1.5 ** Math.max(reads - 1, 0), POLL_MAX_MS);
}

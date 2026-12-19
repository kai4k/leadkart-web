/**
 * The actions of the leads list's bulk bar (the shared `BulkActionBar`; no bespoke bar): reassign, change stage,
 * change temperature and add a follow-up for the ticked leads. Each opens its own dialog; the list owns the
 * dialogs and the selection, so this file only says which actions this person has.
 */
import type { BulkAction } from '#lib/components/data/BulkActionBar.svelte';
import type { BulkSelection } from '#lib/hooks/use-bulk-selection.svelte.ts';
import { AlarmClock, Flame, Layers, UserCog, Users } from '#lib/icons/index.ts';
import type { BulkChangeResult } from './schemas';

export type LeadBulkKind = 'reassign' | 'distribute' | 'stage' | 'temperature' | 'follow-up';

/**
 * What the caller may do: `crm.leads.manage` changes leads, `crm.leads.assign` hands them over. `distribute` is on in the
 * Unassigned view only (the pool is what gets shared out) and needs the assign permission too.
 */
export type LeadBulkAccess = { manage: boolean; assign: boolean; distribute?: boolean };

export function leadBulkActions(
	access: LeadBulkAccess,
	open: (kind: LeadBulkKind) => void
): BulkAction[] {
	const action = (
		id: LeadBulkKind,
		label: string,
		shortLabel: string,
		icon: BulkAction['icon']
	): BulkAction => ({
		id,
		label,
		shortLabel,
		icon,
		onClick: () => open(id)
	});
	return [
		...(access.assign ? [action('reassign', 'Reassign', 'Reassign', UserCog)] : []),
		...(access.assign && access.distribute
			? [action('distribute', 'Hand out evenly', 'Hand out', Users)]
			: []),
		...(access.manage
			? [
					action('stage', 'Change stage', 'Stage', Layers),
					action('temperature', 'Change temperature', 'Temperature', Flame),
					action('follow-up', 'Add follow-up', 'Follow-up', AlarmClock)
				]
			: [])
	];
}

/** A lead already at the target needs nothing more: it is not ticked again (the toast counts it). */
const DONE_CODES: ReadonlySet<string> = new Set(['unchanged']);

/**
 * After a bulk change the leads that were skipped for a reason the person can act on stay ticked, so they can see which
 * ones and try again; the ones already at the target are done and are not.
 */
export function keepSkipped(
	selection: BulkSelection<{ id: string }>,
	skipped: BulkChangeResult['skipped']
): void {
	selection.clear();
	for (const s of skipped) if (!DONE_CODES.has(s.code)) selection.toggle(s.lead_id);
}

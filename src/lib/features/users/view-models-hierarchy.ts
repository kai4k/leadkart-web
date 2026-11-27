/**
 * Hierarchy view-model: what one level of the org tree asks Go. The tree is lazy: the top level is read first and a
 * member's reports are read when the member is expanded (keyset-paged per level), so no screen holds the whole
 * company. Pure; no I/O.
 */
import type { UserFilters, UserStatusFilter } from './types';

/**
 * A level of the tree: the members nobody manages, the members a given member manages directly, or the members
 * whose manager has left (they have no one above them in the active tree until someone moves them).
 */
export type OrgLevel =
	| { kind: 'roots' }
	| { kind: 'leavers' }
	| { kind: 'reports'; managerId: string };

/** The directory read one level stands for (active members: the chart of the team as it is). */
export function orgLevelParams(level: OrgLevel): {
	status: UserStatusFilter;
	filters: UserFilters;
} {
	switch (level.kind) {
		case 'roots':
			return { status: 'active', filters: { manager: 'none' } };
		case 'leavers':
			return { status: 'active', filters: { manager: 'inactive' } };
		case 'reports':
			return { status: 'active', filters: { reports_to: level.managerId } };
	}
}

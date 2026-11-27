/**
 * Pure transforms for the Team app: what the URL asks of the directory, and the row of one member. No async,
 * no DOM, no side effects.
 */
import { displayName } from '#lib/utils/person-name.ts';
import { isUuid } from '#lib/utils/uuid.ts';
import type { RoleDto, UserDto, UserFilters, UserStatusFilter } from './types';

/** What the URL holds for the members list (every value a string; `teamListParams` reads them). */
export type TeamUrlFilters = {
	q?: string;
	status?: string;
	/** `none` = no manager, `inactive` = reports to a member who has left (Go's `manager=`). */
	line?: string;
	role?: string;
};

/** The statuses `GET /users` lists (Go's `?status=`). */
export const TEAM_STATUSES: readonly UserStatusFilter[] = ['active', 'inactive', 'all'];

/** The reporting-line filter Go accepts: members with no manager, or whose manager has left. */
export const TEAM_LINES = ['none', 'inactive'] as const;
export type TeamLine = (typeof TEAM_LINES)[number];

/** Go reads 100 bytes of a search; the box stops there. */
export const TEAM_SEARCH_MAX = 100;
const TEAM_SEARCH_MIN = 2;

/** The most members a page of the directory holds: a company is read in one page, then as the list scrolls. */
export const TEAM_PAGE_SIZE = 200;

/**
 * The directory read the URL stands for. A value Go would refuse (a bogus status, a role that is not an id) is
 * read as absent, so a hand-edited URL is a plain list, never a 400. Active is the default. No person or member
 * identifier is read from the URL (CLAUDE.md rule 10).
 */
export function teamListParams(f: TeamUrlFilters): {
	status: UserStatusFilter;
	filters: UserFilters;
} {
	return {
		status: TEAM_STATUSES.find((s) => s === f.status) ?? 'active',
		filters: {
			manager: (TEAM_LINES as readonly string[]).includes(f.line ?? '')
				? (f.line as TeamLine)
				: undefined,
			role: f.role && isUuid(f.role) ? f.role : undefined
		}
	};
}

/**
 * What the search box asks Go (`GET /users?q=`: name, email, designation and department, contains, 2 to 100
 * characters): the trimmed text, cut at the longest Go takes, or nothing while it is under the shortest.
 */
export function memberSearchText(typed: string): string | undefined {
	const text = [...typed.trim()].slice(0, TEAM_SEARCH_MAX).join('');
	return [...text].length >= TEAM_SEARCH_MIN ? text : undefined;
}

export interface MemberRow {
	id: string;
	title: string;
	/** The work line: designation, then department; the email when neither is known. */
	sub: string;
	/** The roles, by name, in the order the member holds them. */
	roles: string;
}

/** One member as a list row. A role the catalogue does not know reads as nothing, never as an id. */
export function memberRow(user: UserDto, roleCatalogue: ReadonlyArray<RoleDto>): MemberRow {
	const work = [user.designation, user.department].filter(Boolean).join(' · ');
	const names = user.role_ids
		.map((id) => roleCatalogue.find((r) => r.id === id)?.name)
		.filter((n): n is string => Boolean(n));
	return {
		id: user.membership_id,
		title: displayName(user),
		sub: work || user.email,
		roles: names.join(', ')
	};
}

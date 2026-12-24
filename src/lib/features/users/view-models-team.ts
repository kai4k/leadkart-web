/**
 * Pure transforms for the Team app: what the URL asks of the directory, and the row of one member. No async,
 * no DOM, no side effects.
 */
import { formatDate } from '#lib/utils/format.ts';
import { displayName } from '#lib/utils/person-name.ts';
import { isUuid } from '#lib/utils/uuid.ts';
import type { ListSortSpec } from '#lib/hooks/use-list-sort.svelte.ts';
import type { EmploymentType, RoleDto, UserDto, UserFilters, UserStatusFilter } from './types';
import { handoverWaits } from './view-models-handover';

/**
 * The pane key of a member in Team and the hierarchy: the open member lives in `page.state` under it, never in the URL
 * (rule 10). A link from elsewhere (an inbox notice) opens a member with `paneEntryState(MEMBER_PANE, id)`.
 */
export const MEMBER_PANE = 'member';

/** What the URL holds for the members list (every value a string; `teamListParams` reads them). */
export type TeamUrlFilters = {
	status?: string;
	/** `none` = no manager, `left` = reports to a member who has left (Go's `manager=`). */
	line?: string;
	role?: string;
	/** The members one bulk import created (its id in the import log, Go's `import_id=`). */
	import?: string;
	/** Go's `employment_type=`. */
	type?: string;
	department?: string;
	/** Go's `sort=` (`TEAM_SORT`). */
	sort?: string;
};

export const EMPLOYMENT_TYPES: ReadonlyArray<{ value: EmploymentType; label: string }> = [
	{ value: 'full_time', label: 'Full time' },
	{ value: 'part_time', label: 'Part time' },
	{ value: 'contract', label: 'Contract' },
	{ value: 'intern', label: 'Intern' }
];

export const employmentTypeLabel = (value: string | undefined): string | null =>
	EMPLOYMENT_TYPES.find((t) => t.value === value)?.label ?? null;

/** The directory's sorts (Go's `identity.users` list). */
export const TEAM_SORT: ListSortSpec = {
	options: [
		{ value: 'added:desc', label: 'Recently added' },
		{ value: 'added:asc', label: 'First added' },
		{ value: 'name:asc', label: 'Name A to Z' },
		{ value: 'name:desc', label: 'Name Z to A' },
		{ value: 'joined_on:desc', label: 'Joined latest' },
		{ value: 'joined_on:asc', label: 'Joined earliest' }
	]
};

/** The statuses `GET /users` lists (Go's `?status=`). */
export const TEAM_STATUSES: readonly UserStatusFilter[] = ['active', 'inactive', 'left', 'all'];

/** The reporting-line filter Go accepts: members with no manager, or whose manager has left. */
export const TEAM_LINES = ['none', 'left'] as const;
export type TeamLine = (typeof TEAM_LINES)[number];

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
			role: f.role && isUuid(f.role) ? f.role : undefined,
			import_id: f.import && isUuid(f.import) ? f.import : undefined,
			employment_type: EMPLOYMENT_TYPES.find((t) => t.value === f.type)?.value,
			department: f.department?.trim().slice(0, 120) || undefined,
			sort: TEAM_SORT.options.find((o) => o.value === f.sort && o !== TEAM_SORT.options[0])?.value
		}
	};
}

/** The Import filter's choices: the company's past team imports, newest first, as "<file name> · <date>". */
export function importFilterOptions(
	imports: ReadonlyArray<{ id: string; file_name: string; started_at: string }>
): Array<{ value: string; label: string }> {
	return imports.map((entry) => ({
		value: entry.id,
		label: `${entry.file_name} · ${formatDate(entry.started_at)}`
	}));
}

export interface MemberRow {
	id: string;
	title: string;
	/** The work line: designation, then department; the email when neither is known. */
	sub: string;
	/** The roles, by name, in the order the member holds them. */
	roles: string;
	/**
	 * A leaver whose leads or tasks still wait for a person (ADR 0077): the handover left records behind, or a
	 * module never finished it (needs attention, LVR-I4).
	 */
	workWaiting: boolean;
}

/** The role catalogue as id → name: built once per catalogue, so a row looks its roles up instead of scanning. */
export function roleNamesById(roleCatalogue: ReadonlyArray<RoleDto>): ReadonlyMap<string, string> {
	return new Map(roleCatalogue.map((r) => [r.id, r.name]));
}

/** One member as a list row. A role the catalogue does not know reads as nothing, never as an id. */
export function memberRow(user: UserDto, roleNames: ReadonlyMap<string, string>): MemberRow {
	const work = [user.designation, user.department].filter(Boolean).join(' · ');
	const names = user.role_ids.map((id) => roleNames.get(id)).filter((n): n is string => Boolean(n));
	return {
		id: user.membership_id,
		title: displayName(user),
		sub: work || user.email,
		roles: names.join(', '),
		workWaiting: handoverWaits(user.handover?.status)
	};
}

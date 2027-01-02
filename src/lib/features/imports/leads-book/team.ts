/**
 * The leads workbook's Team sheet (`Name`, `Mobile`, `Email`) is a lookup, never an import: a lead's `Owner name` and a
 * follow-up's `By` are looked up in it for the mobile or email Go matches a member by (Go never matches a name). Pure.
 */

/** How a member is found by Go: the mobile or the sign-in email the Team sheet gives. */
export interface TeamMember {
	mobile?: string;
	email?: string;
}

/** A name the sheet gives to two different people. */
export const MORE_THAN_ONE = 'more-than-one';

const key = (name: string): string => name.trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * The lookup of a Team sheet's rows: a name (case and spaces do not matter) to its mobile and email. A name the sheet
 * gives to two different people, or to someone with neither, finds nobody: a guess would give a lead to the wrong
 * member.
 */
export function teamLookup(
	rows: readonly Readonly<Record<string, string>>[]
): (name: string) => TeamMember | typeof MORE_THAN_ONE | undefined {
	const found = new Map<string, TeamMember | null>();
	for (const row of rows) {
		const name = key(row.Name ?? '');
		const mobile = (row.Mobile ?? '').trim();
		const email = (row.Email ?? '').trim();
		// a namesake with no contact details still makes the name ambiguous
		if (!name) continue;
		const member: TeamMember = { ...(mobile ? { mobile } : {}), ...(email ? { email } : {}) };
		const earlier = found.get(name);
		found.set(
			name,
			earlier === undefined || JSON.stringify(earlier) === JSON.stringify(member) ? member : null
		);
	}
	return (name) => {
		const hit = found.get(key(name));
		if (hit === null) return MORE_THAN_ONE;
		return hit?.mobile || hit?.email ? hit : undefined;
	};
}

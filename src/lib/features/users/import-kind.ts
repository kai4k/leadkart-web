/**
 * The team kind of import (plan 2): a file of people, each with a first and last name, an email, one or more roles of
 * the company (by name) and, optionally, the email of the person they report to (a member, or another row of the
 * file) and their mobile (lane OW: an imported mobile is admin-set, so customers waiting for it are assigned to the
 * member). Imported members are created switched off (ADR 0079): activation gives them their sign-in.
 *
 * Rows are sent managers first (`orderTeamRows`), so a manager in the file exists before the people who report to
 * them; a reporting cycle in the file travels as one group, for Go to name it. Field keys are Go's row fields
 * (`role_ids`, `manager_email`), so Go's errors land on their cells. `role_ids` carries role ids only, as Go's
 * contract says: a row naming a role the company does not have is flagged here (`unknown_role`) and never sent. Call
 * `teamImportKind` while a component initialises: the roles list is a query.
 */
import { resolve } from '$app/paths';
import {
	TEMPLATES,
	type DraftRow,
	type ImportField,
	type ImportKind,
	type ValueSet
} from '#lib/features/imports/index.ts';
import { rolesListQuery } from '#lib/features/roles/index.ts';
import { INDIAN_MOBILE, tidyPhone } from '#lib/utils/indian-formats.ts';
import { bulkImportUsers } from './import/api.ts';
import { createImportManagerPicker } from './import-manager-picker.svelte.ts';
import type { BulkImportUserRow } from './types';

type TeamRow = BulkImportUserRow;
type Rows = readonly DraftRow<TeamRow>[];

const FIELDS: readonly ImportField[] = [
	{
		key: 'first_name',
		label: 'First name',
		required: true,
		aliases: ['first', 'given name', 'name'],
		editor: 'text'
	},
	{
		key: 'last_name',
		label: 'Last name',
		required: true,
		aliases: ['surname', 'family name'],
		editor: 'text'
	},
	{
		key: 'email',
		label: 'Email',
		required: true,
		aliases: ['e-mail', 'mail', 'email address'],
		editor: 'email'
	},
	{
		key: 'role_ids',
		label: 'Role',
		required: true,
		aliases: ['roles', 'designation role', 'access'],
		editor: 'tags'
	},
	{
		key: 'manager_email',
		label: 'Reports to (email)',
		required: false,
		aliases: ['reports to', 'manager', 'manager email', 'reporting manager'],
		editor: 'text'
	},
	{
		key: 'mobile',
		label: 'Mobile',
		required: false,
		aliases: ['phone', 'mobile number', 'contact number', 'whatsapp'],
		editor: 'phone'
	}
];

const ROLE_SPLIT = /[,;]/;

/** Copy for the team kind's own row codes (Go's `import_members.go`); the shared codes have the wizard's copy. */
const ERROR_COPY: Record<string, string> = {
	already_member: 'Already in your team. Reactivate them from the Team page.',
	unknown_role: 'No such role in your company.',
	role_not_assignable: 'You cannot give this role.',
	manager_not_found: 'No member or row with this email.',
	manager_left: 'This person has left the company.',
	manager_is_self: 'A person cannot report to themselves.',
	manager_cycle: 'These people report to each other.',
	manager_not_eligible: 'This person cannot be their manager.',
	manager_row_invalid: "Their manager's row needs a fix first.",
	staff_email: 'This address belongs to LeadKart staff.',
	mobile_taken: 'Another member of your team already has this mobile.',
	// a warning, not a failure: the member is created without the mobile
	mobile_invalid: 'Mobile is not an Indian mobile number: the member is added without it.'
};

/** An address as Go compares them: trimmed, lower case. */
const emailKey = (email: string | undefined): string => (email ?? '').trim().toLowerCase();

/** A mobile as Go stores it (E.164), or '' when the cell is no Indian mobile (Go warns on it and keeps nobody's). */
const mobileKey = (mobile: string | undefined): string => {
	const tidy = tidyPhone((mobile ?? '').trim());
	return INDIAN_MOBILE.test(tidy) ? tidy : '';
};

/** The roles a cell names, each once trimmed (`MR, Area Manager`). */
const rolesIn = (text: string | undefined): string[] =>
	(text ?? '')
		.split(ROLE_SPLIT)
		.map((role) => role.trim())
		.filter(Boolean);

/** Written as an address (`name@domain.tld`): a manager by email needs no matching. */
const looksLikeEmail = (value: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

// each import's rows by email, built once per rows array (a row's context and recheck set look its manager up)
const byEmailCache = new WeakMap<Rows, ReadonlyMap<string, number>>();

/** The FIRST row of each email (a later one repeats it and is never sent), by row index. */
function rowsByEmail(rows: Rows): ReadonlyMap<string, number> {
	let found = byEmailCache.get(rows);
	if (!found) {
		const map = new Map<string, number>();
		for (const row of rows) {
			const key = emailKey(row.row.email);
			if (key && !map.has(key)) map.set(key, row.index);
		}
		byEmailCache.set(rows, map);
		found = map;
	}
	return found;
}

/** The row index of `row`'s manager in `rows`, if their manager is a row of the file (never the row itself). */
function managerRow(row: DraftRow<TeamRow>, byEmail: ReadonlyMap<string, number>) {
	const at = byEmail.get(emailKey(row.row.manager_email));
	return at === undefined || at === row.index ? undefined : at;
}

/**
 * `rows` in send order: every manager in the file before the people who report to them (Kahn's order, file order
 * among the ready ones). Rows that report to each other in a loop (and the rows under them) come last; the loop's own
 * rows are one group (`groupOf`, keyed by the loop's first row), so one request carries the whole loop.
 */
export function orderTeamRows(rows: Rows): {
	order: number[];
	groupOf: (row: DraftRow<TeamRow>) => string | undefined;
} {
	const byEmail = rowsByEmail(rows);
	// each row's manager among these rows (a self-report counts here: it is a loop of one, unlike `managerRow`), and
	// who reports to each, appended in place (one pass over the rows)
	const manager = new Map<number, number>();
	const reports = new Map<number, number[]>();
	for (const row of rows) {
		const at = byEmail.get(emailKey(row.row.manager_email));
		if (at === undefined) continue;
		manager.set(row.index, at);
		const under = reports.get(at);
		if (under) under.push(row.index);
		else reports.set(at, [row.index]);
	}

	const order: number[] = [];
	const placed = new Set<number>();
	const place = (start: readonly number[]) => {
		const queue = [...start];
		for (let i = 0; i < queue.length; i++) {
			const index = queue[i];
			placed.add(index);
			order.push(index);
			for (const report of reports.get(index) ?? []) if (!placed.has(report)) queue.push(report);
		}
	};
	place(rows.filter((row) => !manager.has(row.index)).map((row) => row.index));

	// what is left reports, up its chain, into a loop: each loop is one group, then the rows under the loops. A row is
	// walked once: a walk stops at a row an earlier walk passed (its loop, if any, is found already)
	const group = new Map<number, string>();
	const walked = new Set<number>();
	for (const row of rows) {
		if (placed.has(row.index) || walked.has(row.index)) continue;
		const chain: number[] = [];
		const step = new Map<number, number>();
		let at: number | undefined = row.index;
		while (at !== undefined && !walked.has(at)) {
			walked.add(at);
			step.set(at, chain.length);
			chain.push(at);
			at = manager.get(at);
		}
		if (at === undefined || !step.has(at)) continue; // a chain into a loop an earlier walk found
		const loop = chain.slice(step.get(at));
		const key = `loop:${Math.min(...loop)}`;
		for (const index of loop) group.set(index, key);
	}
	const loops = rows.filter((row) => group.has(row.index)).map((row) => row.index);
	for (const index of loops) {
		placed.add(index);
		order.push(index);
	}
	place(loops.flatMap((index) => reports.get(index) ?? []).filter((index) => !placed.has(index)));
	return { order, groupOf: (row) => group.get(row.index) };
}

/** Values the person maps: roles by name (a cell may hold several), and a manager written by name, not by email. */
function valueSets(): ValueSet[] {
	const roles = rolesListQuery();
	// the company's active roles (the only ones a member can be given)
	const options = () =>
		(roles.data?.roles ?? []).map((role) => ({ value: role.id, label: role.name }));
	return [
		{
			key: 'roles',
			label: 'Role',
			plural: 'roles',
			column: 'role_ids',
			split: ROLE_SPLIT,
			target: { kind: 'options', options, query: roles },
			required: true
		},
		{
			key: 'manager',
			label: 'Reports to',
			plural: 'members',
			column: 'manager_email',
			skip: looksLikeEmail,
			target: { kind: 'search', picker: createImportManagerPicker },
			required: false
		}
	];
}

/** Where the imported people are listed: the Inactive members this import created. */
export function teamImportLink(scope: 'own' | 'operator', importId: string): string {
	const list =
		scope === 'operator'
			? resolve('/(app)/operator/scope/members')
			: resolve('/(app)/settings/users');
	return `${list}?status=inactive&import=${encodeURIComponent(importId)}`;
}

/** The team kind: the same for a company's own import and for LeadKart staff inside its scope (the BFF scopes the calls). */
export function teamImportKind(): ImportKind<TeamRow> {
	const template = TEMPLATES.users;
	const headers = template.headers.map((header) => header.toLowerCase());
	return {
		key: 'users',
		title: 'team',
		noun: 'team member',
		fields: FIELDS,
		valueSets: valueSets(),
		template,

		recognise(found) {
			const same =
				found.length === headers.length &&
				found.every((header, i) => header.trim().toLowerCase() === headers[i]);
			return same ? Object.fromEntries(FIELDS.map((field, i) => [field.key, i])) : null;
		},

		toRow(values, match) {
			// the matched roles only (one id per role named; `localChecks` flags a row whose roles did not all match)
			const roleIds = rolesIn(values.role_ids).flatMap((role) => match('roles', role) ?? []);
			const manager = (values.manager_email ?? '').trim();
			const managerEmail = manager ? (match('manager', manager) ?? manager) : '';
			// as written: Go reads a mobile as people write it, and warns on one that is none
			const mobile = (values.mobile ?? '').trim();
			return {
				first_name: (values.first_name ?? '').trim(),
				last_name: (values.last_name ?? '').trim(),
				email: (values.email ?? '').trim(),
				role_ids: roleIds,
				...(managerEmail ? { manager_email: managerEmail } : {}),
				...(mobile ? { mobile } : {})
			};
		},

		order: orderTeamRows,

		context(row, sentEarlier, inRequest, rows) {
			const at = managerRow(row, rowsByEmail(rows));
			return at !== undefined && sentEarlier.has(at) && !inRequest.has(at)
				? { ...row.row, manager_in_import: true }
				: row.row;
		},

		recheckSet(index, rows) {
			const byEmail = rowsByEmail(rows);
			const chain = [index];
			const seen = new Set(chain);
			for (let at = rows[index] && managerRow(rows[index], byEmail); at !== undefined;) {
				if (seen.has(at)) break;
				seen.add(at);
				chain.push(at);
				const next = rows[at];
				at = next && managerRow(next, byEmail);
			}
			return chain;
		},

		localChecks(rows) {
			const seen = new Set<string>();
			// Go finds a repeated mobile within one request only: the file's whole is checked here, as the email is
			const mobiles = new Set<string>();
			const found = new Map<number, Record<string, string[]>>();
			for (const row of rows) {
				const errors: Record<string, string[]> = {};
				const key = emailKey(row.values.email);
				if (key && seen.has(key)) errors.email = ['duplicate_in_import'];
				if (key) seen.add(key);
				const mobile = mobileKey(row.values.mobile);
				if (mobile && mobiles.has(mobile)) errors.mobile = ['duplicate_in_import'];
				if (mobile) mobiles.add(mobile);
				// a role named that matched none of the company's: never sent as text (Go's role_ids are ids)
				if (row.row.role_ids.length < rolesIn(row.values.role_ids).length)
					errors.role_ids = ['unknown_role'];
				if (Object.keys(errors).length > 0) found.set(row.index, errors);
			}
			return found;
		},

		errorCopy: ERROR_COPY,
		send: bulkImportUsers
	};
}

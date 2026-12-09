/**
 * The team kind of import (plan 2): a file of people, each with a first and last name, an email, one or more roles of
 * the company (by name) and, optionally, the email of the person they report to (a member, or another row of the
 * file). Imported members are created switched off (ADR 0079): activation gives them their sign-in.
 *
 * Rows are sent managers first (`orderTeamRows`), so a manager in the file exists before the people who report to
 * them; a reporting cycle in the file travels as one group, for Go to name it. Field keys are Go's row fields
 * (`role_ids`, `manager_email`), so Go's errors land on their cells. Call `teamImportKind` while a component
 * initialises: the roles list is a query.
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
import { bulkImportUsers } from './api';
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
	staff_email: 'This address belongs to LeadKart staff.'
};

/**
 * Text as it is compared: trimmed, lower case. An email as Go compares addresses, and a source value as the wizard keys
 * its value maps (the imports feature's `valueKey`; the kind's test holds them equal).
 */
const textKey = (text: string | undefined): string => (text ?? '').trim().toLowerCase();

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
			const key = textKey(row.row.email);
			if (key && !map.has(key)) map.set(key, row.index);
		}
		byEmailCache.set(rows, map);
		found = map;
	}
	return found;
}

/** The row index of `row`'s manager in `rows`, if their manager is a row of the file (never the row itself). */
function managerRow(row: DraftRow<TeamRow>, byEmail: ReadonlyMap<string, number>) {
	const at = byEmail.get(textKey(row.row.manager_email));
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
	const byEmail = new Map<string, number>();
	for (const row of rows) {
		const key = textKey(row.row.email);
		if (key && !byEmail.has(key)) byEmail.set(key, row.index);
	}
	// each row's manager among these rows (a self-report is a loop of one), and who reports to each
	const manager = new Map<number, number>();
	const reports = new Map<number, number[]>();
	for (const row of rows) {
		const at = byEmail.get(textKey(row.row.manager_email));
		if (at === undefined) continue;
		manager.set(row.index, at);
		reports.set(at, [...(reports.get(at) ?? []), row.index]);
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

	// what is left reports, up its chain, into a loop: each loop is one group, then the rows under the loops
	const group = new Map<number, string>();
	for (const row of rows) {
		if (placed.has(row.index) || group.has(row.index)) continue;
		const chain: number[] = [];
		const step = new Map<number, number>();
		let at: number | undefined = row.index;
		while (at !== undefined && !step.has(at) && !group.has(at)) {
			step.set(at, chain.length);
			chain.push(at);
			at = manager.get(at);
		}
		if (at === undefined || group.has(at)) continue; // a chain into a loop already found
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
			column: 'role_ids',
			split: ROLE_SPLIT,
			target: { kind: 'options', options, loading: () => roles.isPending },
			required: true
		},
		{
			key: 'manager',
			label: 'Reports to',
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

		toRow(values, maps) {
			const roleIds = (values.role_ids ?? '')
				.split(ROLE_SPLIT)
				.map((role) => role.trim())
				.filter(Boolean)
				.map((role) => maps.roles?.[textKey(role)] ?? role);
			const manager = (values.manager_email ?? '').trim();
			const managerEmail = manager ? (maps.manager?.[textKey(manager)] ?? manager) : '';
			return {
				first_name: (values.first_name ?? '').trim(),
				last_name: (values.last_name ?? '').trim(),
				email: (values.email ?? '').trim(),
				role_ids: roleIds,
				...(managerEmail ? { manager_email: managerEmail } : {})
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
			for (let at = rows[index] && managerRow(rows[index], byEmail); at !== undefined;) {
				if (chain.includes(at)) break;
				chain.push(at);
				const next = rows[at];
				at = next && managerRow(next, byEmail);
			}
			return chain;
		},

		localChecks(rows) {
			const seen = new Set<string>();
			const found = new Map<number, Record<string, string[]>>();
			for (const row of rows) {
				const key = textKey(row.values.email);
				if (!key) continue;
				if (seen.has(key)) found.set(row.index, { email: ['duplicate_in_import'] });
				seen.add(key);
			}
			return found;
		},

		errorCopy: ERROR_COPY,
		send: bulkImportUsers
	};
}

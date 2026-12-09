/**
 * The team kind of import: its template is recognised, a row maps roles by name and a manager by email, managers are
 * sent before their reports (a reporting loop travels as one group), a manager sent in an earlier request is marked
 * `manager_in_import`, a recheck carries the row's manager chain, and a repeated email is flagged before Go sees it.
 */
import { describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
	roles: {
		data: undefined as { roles: Array<{ id: string; name: string }> } | undefined,
		isPending: true
	}
}));
vi.mock('#lib/features/roles/index.ts', () => ({ rolesListQuery: () => h.roles }));

import { resolve } from '$app/paths';
import { TEMPLATES } from '#lib/features/imports/templates.ts';
import type { DraftRow } from '#lib/features/imports/types.ts';
import { valueKey } from '#lib/features/imports/values.ts';
import { orderTeamRows, teamImportKind, teamImportLink } from '#lib/features/users/import-kind.ts';
import { fileManagerOptions } from '#lib/features/users/import-manager-picker.svelte.ts';
import type { BulkImportUserRow } from '#lib/features/users/types.ts';

const AREA_MANAGER = '11111111-1111-4111-8111-111111111111';
const MR = '22222222-2222-4222-8222-222222222222';
const IMPORT = '33333333-3333-4333-8333-333333333333';

const kind = teamImportKind();
type Person = { email: string; manager?: string; first?: string; last?: string };

/** The file's rows, in file order: each person by email, reporting to `manager` (an email). */
function rowsOf(people: readonly Person[]): DraftRow<BulkImportUserRow>[] {
	return people.map((p, index) => {
		// the row's cells by field (source text, not a record Go answers)
		const values: Record<string, string> = Object.fromEntries([
			['first_name', p.first ?? `P${index}`],
			['last_name', p.last ?? 'Rao'],
			['email', p.email],
			['role_ids', 'MR'],
			['manager_email', p.manager ?? '']
		]);
		return {
			index,
			source: [],
			values,
			row: kind.toRow(values, { roles: { mr: MR } }),
			verdict: { state: 'unchecked' },
			excluded: false
		};
	});
}
const emailsIn = (rows: readonly DraftRow<BulkImportUserRow>[], order: readonly number[]) =>
	order.map((i) => rows[i].row.email);

describe('teamImportKind', () => {
	it('recognises its own template', () => {
		const headers = TEMPLATES.users?.headers ?? [];
		// each field from the template column of the same place
		const columns = Object.fromEntries(kind.fields.map((field, i) => [field.key, i]));
		expect(Object.keys(columns)).toEqual([
			'first_name',
			'last_name',
			'email',
			'role_ids',
			'manager_email'
		]);
		expect(kind.recognise(headers)).toEqual(columns);
		expect(kind.recognise(headers.map((x) => x.toUpperCase()))).toEqual(columns);
		expect(kind.recognise(['Email', ...headers.slice(1)])).toBeNull();
		expect(kind.recognise(headers.slice(0, 4))).toBeNull();
		expect(kind.template.file).toBe('/import-templates/team.xlsx');
	});

	it('maps a row with roles by name and a manager by email', () => {
		// keyed as the wizard keys its value maps
		const maps = {
			roles: { [valueKey('Area Manager')]: AREA_MANAGER, [valueKey('MR')]: MR },
			manager: { [valueKey('Arjun Patel')]: 'arjun@sunrisepharma.in' }
		};
		expect(
			kind.toRow(
				{
					first_name: ' Meera ',
					last_name: 'Sharma',
					email: ' meera@sunrisepharma.in ',
					role_ids: 'Area Manager; mr, Unknown',
					manager_email: 'Boss@SunrisePharma.in'
				},
				maps
			)
		).toEqual({
			first_name: 'Meera',
			last_name: 'Sharma',
			email: 'meera@sunrisepharma.in',
			// an unmatched role is sent as written: Go answers unknown_role on its cell
			role_ids: [AREA_MANAGER, MR, 'Unknown'],
			manager_email: 'Boss@SunrisePharma.in'
		});
		// a manager written by name maps to an email; none is no manager at all
		const byName = kind.toRow({ email: 'a@b.in', manager_email: 'Arjun Patel' }, maps);
		expect(byName.manager_email).toBe('arjun@sunrisepharma.in');
		expect(kind.toRow({ email: 'a@b.in', manager_email: ' ' }, maps)).not.toHaveProperty(
			'manager_email'
		);

		// only a manager written by name needs matching: an address is skipped
		const manager = kind.valueSets.find((set) => set.key === 'manager');
		expect(manager?.skip?.('boss@sunrisepharma.in')).toBe(true);
		expect(manager?.skip?.('Arjun Patel')).toBe(false);
	});

	it('the roles are the company’s, by name; the list says while it loads', () => {
		const roles = kind.valueSets.find((set) => set.key === 'roles');
		if (roles?.target.kind !== 'options') throw new Error('roles is a list');
		expect(roles.split?.test('A;B')).toBe(true);
		expect(roles.target.loading?.()).toBe(true);
		expect(roles.target.options()).toEqual([]);

		h.roles.isPending = false;
		h.roles.data = { roles: [{ id: MR, name: 'MR' }] };
		expect(roles.target.loading?.()).toBe(false);
		expect(roles.target.options()).toEqual([{ value: MR, label: 'MR' }]);
	});

	it('orderTeamRows puts managers first', () => {
		const rows = rowsOf([
			{ email: 'rep@x.in', manager: 'AREA@x.in' },
			{ email: 'area@x.in', manager: 'zone@x.in' },
			{ email: 'solo@x.in', manager: 'member@x.in' }, // a member of the company, not a row
			{ email: 'zone@x.in' }
		]);
		const { order, groupOf } = orderTeamRows(rows);
		expect(emailsIn(rows, order)).toEqual(['solo@x.in', 'zone@x.in', 'area@x.in', 'rep@x.in']);
		expect(rows.map(groupOf)).toEqual([undefined, undefined, undefined, undefined]);
		expect(kind.order(rows).order).toEqual(order);
	});

	it('orderTeamRows keeps a cycle in one group', () => {
		const rows = rowsOf([
			{ email: 'a@x.in', manager: 'b@x.in' },
			{ email: 'under@x.in', manager: 'a@x.in' }, // reports into the loop
			{ email: 'b@x.in', manager: 'c@x.in' },
			{ email: 'free@x.in' },
			{ email: 'c@x.in', manager: 'a@x.in' },
			{ email: 'self@x.in', manager: 'self@x.in' }
		]);
		const { order, groupOf } = orderTeamRows(rows);
		// the rows that are free first, then each loop together, then the rows under a loop
		expect(emailsIn(rows, order)).toEqual([
			'free@x.in',
			'a@x.in',
			'b@x.in',
			'c@x.in',
			'self@x.in',
			'under@x.in'
		]);
		expect(rows.map(groupOf)).toEqual([
			'loop:0',
			undefined,
			'loop:0',
			undefined,
			'loop:0',
			'loop:5'
		]);
	});

	it('context marks manager_in_import only for a manager sent earlier', () => {
		const rows = rowsOf([
			{ email: 'boss@x.in' },
			{ email: 'rep@x.in', manager: 'boss@x.in' },
			{ email: 'outside@x.in', manager: 'member@x.in' }
		]);
		const rep = rows[1];
		// the manager went in an earlier request, and is not in this one
		expect(kind.context(rep, new Set([0]), new Set([1]), rows).manager_in_import).toBe(true);
		// the manager is in this request: Go creates them first
		expect(kind.context(rep, new Set([0]), new Set([0, 1]), rows)).toBe(rep.row);
		// the manager has not been sent yet
		expect(kind.context(rep, new Set(), new Set([1]), rows)).toBe(rep.row);
		// a manager who is a member, not a row
		expect(kind.context(rows[2], new Set([0, 1]), new Set([2]), rows)).toBe(rows[2].row);
	});

	it('a recheck carries the row and its manager chain in the file, once', () => {
		const rows = rowsOf([
			{ email: 'a@x.in', manager: 'b@x.in' },
			{ email: 'b@x.in', manager: 'c@x.in' },
			{ email: 'c@x.in', manager: 'a@x.in' },
			{ email: 'd@x.in', manager: 'b@x.in' },
			{ email: 'e@x.in' }
		]);
		expect(kind.recheckSet(3, rows)).toEqual([3, 1, 2, 0]);
		expect(kind.recheckSet(4, rows)).toEqual([4]);
	});

	it('flags repeated emails locally', () => {
		const rows = rowsOf([
			{ email: 'meera@x.in' },
			{ email: ' MEERA@x.in' },
			{ email: '' },
			{ email: '' },
			{ email: 'meera@x.in' }
		]);
		const found = kind.localChecks(rows);
		expect([...found.keys()]).toEqual([1, 4]);
		expect(found.get(1)).toEqual({ email: ['duplicate_in_import'] });
	});

	it("says each of Go's team codes in words", () => {
		expect(kind.errorCopy.already_member).toBe(
			'Already in your team. Reactivate them from the Team page.'
		);
		expect(kind.errorCopy.manager_row_invalid).toBe("Their manager's row needs a fix first.");
	});

	it('Done links to the Inactive members of the import, in the scope it ran in', () => {
		expect(teamImportLink('own', IMPORT)).toBe(
			`${resolve('/(app)/settings/users')}?status=inactive&import=${IMPORT}`
		);
		expect(teamImportLink('operator', IMPORT)).toBe(
			`${resolve('/(app)/operator/scope/members')}?status=inactive&import=${IMPORT}`
		);
	});
});

describe('fileManagerOptions', () => {
	it("finds the file's people by name, each once, with their email as the value", () => {
		const file = [
			{ first_name: 'Arjun', last_name: 'Patel', email: 'arjun@x.in' },
			{ first_name: 'Arjun', last_name: 'Patel', email: 'ARJUN@x.in' },
			{ first_name: 'Meera', last_name: 'Sharma', email: 'meera@x.in' },
			{ first_name: 'Arjun', last_name: 'Nair', email: '' }
		];
		expect(fileManagerOptions(file, 'arj')).toEqual([
			{ value: 'arjun@x.in', label: 'Arjun Patel · in this file' }
		]);
		expect(fileManagerOptions(file, 'sharma')).toEqual([
			{ value: 'meera@x.in', label: 'Meera Sharma · in this file' }
		]);
	});
});

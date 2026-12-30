/**
 * The team kind of import: its template is recognised, a row maps roles by name and a manager by email, managers are
 * sent before their reports (a reporting loop travels as one group), a manager sent in an earlier request is marked
 * `manager_in_import`, a recheck carries the row's manager chain, and a repeated email or a role the company does not
 * have is flagged before Go sees it (role_ids carries role ids only, as Go's contract says).
 */
import { describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
	roles: {
		data: undefined as { roles: Array<{ id: string; name: string }> } | undefined,
		isPending: true,
		isError: false,
		error: null,
		refetch: vi.fn()
	}
}));
vi.mock('#lib/features/roles/index.ts', () => ({ rolesListQuery: () => h.roles }));

import { resolve } from '$app/paths';
import { TEMPLATES } from '#lib/features/imports/import-template-files.ts';
import type { DraftRow } from '#lib/features/imports/types.ts';
import { matchOf } from '#lib/features/imports/import-distinct-values.ts';
import { orderTeamRows, teamImportKind, teamImportLink } from '#lib/features/users/import-kind.ts';
import { fileManagerOptions } from '#lib/features/users/import-manager-picker.svelte.ts';
import type { BulkImportUserRow } from '#lib/features/users/types.ts';

const AREA_MANAGER = '11111111-1111-4111-8111-111111111111';
const MR = '22222222-2222-4222-8222-222222222222';
const IMPORT = '33333333-3333-4333-8333-333333333333';

const kind = teamImportKind();
type Person = { email: string; manager?: string; first?: string; last?: string; mobile?: string };

/** The file's rows, in file order: each person by email, reporting to `manager` (an email). */
function rowsOf(people: readonly Person[]): DraftRow<BulkImportUserRow>[] {
	return people.map((p, index) => {
		// the row's cells by field (source text, not a record Go answers)
		const values: Record<string, string> = Object.fromEntries([
			['first_name', p.first ?? `P${index}`],
			['last_name', p.last ?? 'Rao'],
			['email', p.email],
			['role_ids', 'MR'],
			['manager_email', p.manager ?? ''],
			['mobile', p.mobile ?? '']
		]);
		return {
			index,
			source: [],
			values,
			row: kind.toRow(values, matchOf({ roles: { mr: MR } })),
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
			'manager_email',
			'mobile'
		]);
		expect(kind.recognise(headers)).toEqual(columns);
		expect(kind.recognise(headers.map((x) => x.toUpperCase()))).toEqual(columns);
		expect(kind.recognise(['Email', ...headers.slice(1)])).toBeNull();
		expect(kind.recognise(headers.slice(0, 4))).toBeNull();
		// a file of the template before the Mobile column is matched by its headers instead
		expect(kind.recognise(headers.slice(0, 5))).toBeNull();
		expect(kind.template.file).toBe('/import-templates/team.xlsx');
	});

	it('maps a row with roles by name and a manager by email', () => {
		// the value maps as the draft holds them, read through the draft's own match
		const match = matchOf({
			roles: { 'area manager': AREA_MANAGER, mr: MR },
			manager: { 'arjun patel': 'arjun@sunrisepharma.in' }
		});
		expect(
			kind.toRow(
				{
					first_name: ' Meera ',
					last_name: 'Sharma',
					email: ' meera@sunrisepharma.in ',
					role_ids: 'Area Manager; mr, Unknown',
					manager_email: 'Boss@SunrisePharma.in'
				},
				match
			)
		).toEqual({
			first_name: 'Meera',
			last_name: 'Sharma',
			email: 'meera@sunrisepharma.in',
			// role ids only: an unmatched role is never sent (the local checks flag its row)
			role_ids: [AREA_MANAGER, MR],
			manager_email: 'Boss@SunrisePharma.in'
		});
		// a manager written by name maps to an email; none is no manager at all
		const byName = kind.toRow({ email: 'a@b.in', manager_email: 'Arjun Patel' }, match);
		expect(byName.manager_email).toBe('arjun@sunrisepharma.in');
		expect(kind.toRow({ email: 'a@b.in', manager_email: ' ' }, match)).not.toHaveProperty(
			'manager_email'
		);

		// only a manager written by name needs matching: an address is skipped
		const manager = kind.valueSets.find((set) => set.key === 'manager');
		expect(manager?.skip?.('boss@sunrisepharma.in')).toBe(true);
		expect(manager?.skip?.('Arjun Patel')).toBe(false);
	});

	it('a mobile is optional, found by its usual headers, typed on a phone keypad, and sent as written when there', () => {
		const mobile = kind.fields.find((field) => field.key === 'mobile');
		expect(mobile).toEqual({
			key: 'mobile',
			label: 'Mobile',
			required: false,
			aliases: ['phone', 'mobile number', 'contact number', 'whatsapp'],
			editor: 'phone'
		});
		const match = matchOf({ roles: { mr: MR } });
		expect(
			kind.toRow({ email: 'a@b.in', role_ids: 'MR', mobile: ' 98765 00001 ' }, match).mobile
		).toBe('98765 00001');
		expect(kind.toRow({ email: 'a@b.in', role_ids: 'MR', mobile: ' ' }, match)).not.toHaveProperty(
			'mobile'
		);
	});

	it('the roles are the company’s, by name; the list is the roles query (its loading and failure states)', () => {
		const roles = kind.valueSets.find((set) => set.key === 'roles');
		if (roles?.target.kind !== 'options') throw new Error('roles is a list');
		expect(roles.plural).toBe('roles');
		expect(roles.split?.test('A;B')).toBe(true);
		expect(roles.target.query).toBe(h.roles);
		expect(roles.target.options()).toEqual([]);

		h.roles.isPending = false;
		h.roles.data = { roles: [{ id: MR, name: 'MR' }] };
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

	it('orderTeamRows stays linear on a 20,000-row file: one manager over everyone, a long chain under a loop', () => {
		const N = 20_000;
		const wide = rowsOf(
			Array.from({ length: N }, (_, i) =>
				i === 0 ? { email: 'boss@x.in' } : { email: `p${i}@x.in`, manager: 'boss@x.in' }
			)
		);
		// a loop of two, and a chain of N - 2 rows hanging under it (each reports to the row before)
		const deep = rowsOf(
			Array.from({ length: N }, (_, i) =>
				i === 0
					? { email: 'a@x.in', manager: 'b@x.in' }
					: i === 1
						? { email: 'b@x.in', manager: 'a@x.in' }
						: { email: `c${i}@x.in`, manager: i === 2 ? 'a@x.in' : `c${i - 1}@x.in` }
			)
		);
		const started = performance.now();
		const flat = orderTeamRows(wide);
		const chained = orderTeamRows(deep);
		// a quadratic pass over 20,000 rows takes seconds; a linear one a few milliseconds
		expect(performance.now() - started).toBeLessThan(1_000);
		expect(flat.order[0]).toBe(0);
		expect(flat.order).toHaveLength(N);
		expect(chained.order.slice(0, 3)).toEqual([0, 1, 2]);
		expect(chained.order).toHaveLength(N);
		expect(chained.groupOf(deep[1])).toBe('loop:0');
		expect(chained.groupOf(deep[2])).toBeUndefined();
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

	it('flags a mobile an earlier row has, however it is written; one that is no mobile is left to Go', () => {
		const rows = rowsOf([
			{ email: 'a@x.in', mobile: '9876500001' },
			{ email: 'b@x.in', mobile: '+91 98765-00001' },
			{ email: 'c@x.in', mobile: '09876500001' },
			{ email: 'd@x.in', mobile: '12345' },
			{ email: 'e@x.in', mobile: '12345' },
			{ email: 'f@x.in', mobile: '' },
			{ email: 'g@x.in', mobile: '' },
			{ email: 'h@x.in', mobile: '9876500002' }
		]);
		const found = kind.localChecks(rows);
		expect([...found.keys()]).toEqual([1, 2]);
		expect(found.get(1)).toEqual({ mobile: ['duplicate_in_import'] });
	});

	it('flags a role the company does not have locally: the row is never sent with it', () => {
		const rows = rowsOf([
			{ email: 'meera@x.in' },
			{ email: 'arjun@x.in' },
			{ email: 'MEERA@x.in' }
		]);
		// rows 1 and 2 name a role no list entry matches
		for (const index of [1, 2]) {
			const values = { ...rows[index].values, role_ids: 'MR, Zonal Head' };
			rows[index] = {
				...rows[index],
				values,
				row: kind.toRow(values, matchOf({ roles: { mr: MR } }))
			};
		}
		expect(rows[1].row.role_ids).toEqual([MR]);
		const found = kind.localChecks(rows);
		expect(found.get(0)).toBeUndefined();
		expect(found.get(1)).toEqual({ role_ids: ['unknown_role'] });
		expect(found.get(2)).toEqual({
			email: ['duplicate_in_import'],
			role_ids: ['unknown_role']
		});
	});

	it("says each of Go's team codes in words", () => {
		expect(kind.errorCopy.already_member).toBe(
			'Already in your team. Reactivate them from the Team page.'
		);
		expect(kind.errorCopy.manager_row_invalid).toBe("Their manager's row needs a fix first.");
		// lane OW: a mobile another member holds stops the row; one that is no mobile is a warning (the member lands without it)
		expect(kind.errorCopy.mobile_taken).toBe(
			'Another member of your team already has this mobile.'
		);
		expect(kind.errorCopy.mobile_invalid).toBe(
			'Mobile is not an Indian mobile number: the member is added without it.'
		);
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

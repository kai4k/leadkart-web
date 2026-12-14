import { describe, expect, it } from 'vitest';
import {
	importFilterOptions,
	memberRow,
	roleNamesById,
	teamListParams
} from '#lib/features/users/view-models-team.ts';
import type { RoleDto, UserDto } from '#lib/features/users/types.ts';
import { fakeMember, fakeUserHandover } from '../../../support/fake/vitest.ts';

const ROLE = '11111111-1111-4111-8111-111111111111';
const MANAGER = '22222222-2222-4222-8222-222222222222';

const member = (over: Partial<UserDto> = {}): UserDto =>
	fakeMember({
		membership_id: '33333333-3333-4333-8333-333333333333',
		email: 'meera.iyer@sunrisepharma.in',
		first_name: 'Meera',
		last_name: 'Iyer',
		status: 'active',
		designation: 'Area Sales Manager',
		department: 'Sales',
		role_ids: [ROLE],
		...over
	}) as UserDto;

const roles = [{ id: ROLE, name: 'Sales Manager' }] as RoleDto[];

describe('teamListParams', () => {
	it('lists the active members when the URL asks nothing', () => {
		expect(teamListParams({})).toEqual({
			status: 'active',
			filters: { manager: undefined, role: undefined }
		});
	});

	it('reads the status, the reporting line and the role Go accepts', () => {
		expect(teamListParams({ status: 'inactive', line: 'left', role: ROLE })).toEqual({
			status: 'inactive',
			filters: { manager: 'left', role: ROLE }
		});
	});

	it('teamListParams reads status=left and line=left', () => {
		expect(teamListParams({ status: 'left', line: 'left' })).toMatchObject({
			status: 'left',
			filters: { manager: 'left' }
		});
		// the old spelling of a leaver's reports is a value Go refuses now: read as absent
		expect(teamListParams({ line: 'inactive' }).filters.manager).toBeUndefined();
	});

	it('reads a value Go would refuse as absent, never as a 400', () => {
		const read = teamListParams({ status: 'bogus', line: 'sideways', role: 'not-an-id' });
		expect(read.status).toBe('active');
		expect(read.filters).toEqual({ manager: undefined, role: undefined });
	});

	it('reads the import an imported member came from (an id Go accepts only)', () => {
		const IMPORT = '00000000-0000-4000-8000-0000000d0001';
		expect(teamListParams({ status: 'inactive', import: IMPORT }).filters.import_id).toBe(IMPORT);
		expect(teamListParams({ import: 'north-zone.xlsx' }).filters.import_id).toBeUndefined();
	});

	it('never reads a member or person identifier from the URL (rule 10)', () => {
		const url = { reports_to: MANAGER, member: MANAGER } as Record<string, string>;
		expect(teamListParams(url)).toEqual({
			status: 'active',
			filters: { manager: undefined, role: undefined }
		});
	});
});

describe('memberRow', () => {
	// built once per catalogue, then a lookup per role (not a scan of the catalogue per role per row: RW3-M5)
	const names = roleNamesById(roles);

	it('reads role names from one map built from the catalogue', () => {
		expect(names).toBeInstanceOf(Map);
		expect(memberRow(member(), names).roles).toBe('Sales Manager');
	});

	it('names the member, the work line and the roles', () => {
		expect(memberRow(member(), names)).toEqual({
			id: '33333333-3333-4333-8333-333333333333',
			title: 'Meera Iyer',
			sub: 'Area Sales Manager · Sales',
			roles: 'Sales Manager',
			workWaiting: false
		});
	});

	it('flags a leaver whose work still waits for an owner, and no one else (ADR 0077)', () => {
		const handover = (status: 'running' | 'done' | 'needs_owner' | 'needs_attention') =>
			member({
				status: 'left',
				handover: fakeUserHandover({
					id: '44444444-4444-4444-8444-444444444444',
					status,
					work: []
				})
			});
		expect(memberRow(handover('needs_owner'), names).workWaiting).toBe(true);
		// a module that never reported is work waiting too (LVR-I4)
		expect(memberRow(handover('needs_attention'), names).workWaiting).toBe(true);
		expect(memberRow(handover('running'), names).workWaiting).toBe(false);
		expect(memberRow(handover('done'), names).workWaiting).toBe(false);
		expect(memberRow(member(), names).workWaiting).toBe(false);
	});

	it('falls back to the email when no work line is known', () => {
		const row = memberRow(member({ designation: undefined, department: undefined }), names);
		expect(row.sub).toBe('meera.iyer@sunrisepharma.in');
	});

	it('never shows a role id the catalogue does not know', () => {
		expect(memberRow(member({ role_ids: [MANAGER] }), names).roles).toBe('');
	});
});

describe('importFilterOptions', () => {
	it('names each past import by its file and the day it started', () => {
		const [option] = importFilterOptions([
			{ id: 'i1', file_name: 'north-zone.xlsx', started_at: '2026-11-24T05:30:00Z' }
		]);
		expect(option.value).toBe('i1');
		expect(option.label).toMatch(/^north-zone\.xlsx · .*2026/);
	});
});

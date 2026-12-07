import { describe, expect, it } from 'vitest';
import { displayName, userStatus, USER_STATUS_OPTIONS } from '#lib/features/auth/view-models.ts';
import type { UserDto } from '#lib/features/auth/types.ts';
import { fakeMember } from '../../../support/fake/vitest.ts';

const baseUser: UserDto = fakeMember(
	{
		membership_id: 'mem_1',
		email: 'ada@example.com',
		first_name: 'Ada',
		last_name: 'Lovelace',
		status: 'active',
		designation: 'Engineer',
		department: 'Platform',
		status_message: '',
		role_ids: []
	},
	{ include: [], lenient: true }
) as UserDto;

describe('displayName', () => {
	it('returns "First Last" when both present', () => {
		expect(displayName(baseUser)).toBe('Ada Lovelace');
	});
	it('falls back to email local-part when both names blank', () => {
		expect(displayName({ ...baseUser, first_name: '', last_name: '' })).toBe('ada');
	});
	it('uses just first name when last is blank', () => {
		expect(displayName({ ...baseUser, last_name: '' })).toBe('Ada');
	});
});

describe('userStatus', () => {
	it('userStatus names the three states', () => {
		expect(userStatus('active')).toEqual({ label: 'Active', variant: 'success' });
		expect(userStatus('inactive')).toEqual({ label: 'Inactive', variant: 'warning' });
		expect(userStatus('left')).toEqual({ label: 'Left', variant: 'neutral' });
	});
	it('USER_STATUS_OPTIONS is the same map as pill options', () => {
		expect(USER_STATUS_OPTIONS).toEqual([
			{ value: 'active', label: 'Active', variant: 'success' },
			{ value: 'inactive', label: 'Inactive', variant: 'warning' },
			{ value: 'left', label: 'Left', variant: 'neutral' }
		]);
	});
});

import { describe, expect, it } from 'vitest';
import {
	listUsersResponseSchema,
	createUserRequestSchema,
	createUserResponseSchema,
	deactivateUserRequestSchema,
	assignUserRoleRequestSchema,
	replacePermissionOverridesRequestSchema,
	assignManagerRequestSchema
} from '#lib/features/users/schemas.ts';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

describe('listUsersResponseSchema', () => {
	it('parses a list shape', () => {
		expect(listUsersResponseSchema.parse({ users: [], has_more: false }).users).toEqual([]);
	});
});

describe('createUserRequestSchema', () => {
	it('parses + .strict() rejects extras', () => {
		const ok = { email: 'a@b.com', password: 'CorrectHorse-1', first_name: 'A', last_name: 'B' };
		expect(createUserRequestSchema.parse(ok)).toEqual(ok);
		expect(() => createUserRequestSchema.parse({ ...ok, sneaky: 'no' })).toThrow();
	});
	it('rejects invalid email', () => {
		expect(() =>
			createUserRequestSchema.parse({ email: 'no', password: 'x', first_name: 'A', last_name: 'B' })
		).toThrow();
	});
});

describe('createUserResponseSchema (the generated CreateUserResponse, or `{ id }` for a creator who cannot read)', () => {
	const member = {
		membership_id: U(2),
		person_id: U(1),
		tenant_id: U(3),
		email: 'a@b.com',
		first_name: 'Ada',
		last_name: 'L',
		status: 'active',
		role_ids: [],
		person_existed: false
	};
	it('the member as GET returns it, plus person_existed', () => {
		expect(createUserResponseSchema.parse(member)).toMatchObject({
			membership_id: U(2),
			person_existed: false
		});
	});
	it('{ id }: the membership id alone', () => {
		expect(createUserResponseSchema.parse({ id: U(2) })).toEqual({ id: U(2) });
	});
	it('refuses a body with neither shape', () => {
		expect(() => createUserResponseSchema.parse({})).toThrow();
		expect(() => createUserResponseSchema.parse({ id: 'not-a-uuid' })).toThrow();
		expect(() =>
			createUserResponseSchema.parse({ membership_id: U(2), person_existed: false })
		).toThrow();
	});
});

describe('deactivateUserRequestSchema', () => {
	it('rejects empty reason', () => {
		expect(() => deactivateUserRequestSchema.parse({ reason: '' })).toThrow();
	});
	it('rejects extras (.strict)', () => {
		expect(() => deactivateUserRequestSchema.parse({ reason: 'x', extra: 1 })).toThrow();
	});
});

describe('replacePermissionOverridesRequestSchema', () => {
	it('parses empty arrays', () => {
		expect(
			replacePermissionOverridesRequestSchema.parse({
				overrides_version: 'v1',
				granted: [],
				revoked: []
			})
		).toBeTruthy();
	});
});

describe('assignUserRoleRequestSchema', () => {
	it('parses role_id', () => {
		expect(assignUserRoleRequestSchema.parse({ role_id: U(3) })).toEqual({ role_id: U(3) });
	});
	it('rejects extras (.strict)', () => {
		expect(() => assignUserRoleRequestSchema.parse({ role_id: U(3), extra: 1 })).toThrow();
	});
});

describe('assignManagerRequestSchema', () => {
	it('parses manager_id', () => {
		expect(assignManagerRequestSchema.parse({ manager_id: U(4) })).toEqual({ manager_id: U(4) });
	});
	it('rejects extras (.strict)', () => {
		expect(() => assignManagerRequestSchema.parse({ manager_id: U(4), extra: 1 })).toThrow();
	});
});

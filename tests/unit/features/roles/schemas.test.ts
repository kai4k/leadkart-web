import { describe, expect, it } from 'vitest';
import {
	createRoleRequestSchema,
	createRoleResponseSchema,
	editRoleFormSchema,
	listRolesResponseSchema,
	ROLE_LEVEL_MAX,
	ROLE_LEVEL_MIN,
	ROLE_NAME_MAX,
	ROLE_NAME_MIN,
	updateRoleRequestSchema,
	roleDtoSchema
} from '#lib/features/roles/schemas.ts';

describe('roleDtoSchema', () => {
	it('parses a role', () => {
		const raw = {
			id: '00000000-0000-4000-8000-000000000001',
			tenant_id: '00000000-0000-4000-8000-000000000002',
			name: 'SalesExecutive',
			is_active: true,
			is_system_default: false,
			is_super_admin: false,
			hierarchy_level: 3,
			permissions: ['crm.leads.view'],
			created_at: '2026-01-01T00:00:00Z'
		};
		expect(roleDtoSchema.parse(raw).name).toBe('SalesExecutive');
	});
});

describe('editRoleFormSchema: the role detail form always sends both fields', () => {
	const first = (value: object) => editRoleFormSchema.safeParse(value).error?.issues[0]?.message;

	it('a blank name is refused (the update contract reads it as "no rename")', () => {
		expect(updateRoleRequestSchema.safeParse({ hierarchy_level: 5 }).success).toBe(true);
		expect(first({ name: '', hierarchy_level: 5 })).toBe('form.errors.roleNameTooShort');
		expect(first({ name: '   ', hierarchy_level: 5 })).toBe('form.errors.roleNameTooShort');
	});

	it('a blank, fractional or out-of-range level is refused', () => {
		expect(first({ name: 'Lead', hierarchy_level: null })).toBe('form.errors.levelInvalid');
		expect(first({ name: 'Lead', hierarchy_level: 1.5 })).toBe('form.errors.levelInvalid');
		expect(first({ name: 'Lead', hierarchy_level: 0 })).toBe('form.errors.levelOutOfRange');
		expect(first({ name: 'Lead', hierarchy_level: 150 })).toBe('form.errors.levelOutOfRange');
	});

	it('what passes is trimmed', () => {
		expect(editRoleFormSchema.parse({ name: ' Lead ', hierarchy_level: 20 })).toEqual({
			name: 'Lead',
			hierarchy_level: 20
		});
	});
});

describe('listRolesResponseSchema', () => {
	it('parses empty roles list', () => {
		expect(listRolesResponseSchema.parse({ roles: [] }).roles).toEqual([]);
	});
});

describe('role level bounds (derived from the generated contract, not repeated in forms)', () => {
	const req = (hierarchy_level: number) => ({ name: 'Sales', hierarchy_level });
	it('the max is the contract max; custom roles start at 1 (0 is the system Owner level)', () => {
		expect(ROLE_LEVEL_MAX).toBe(99);
		expect(ROLE_LEVEL_MIN).toBe(1);
	});
	it('the contract accepts the max and rejects one above it', () => {
		expect(createRoleRequestSchema.safeParse(req(ROLE_LEVEL_MAX)).success).toBe(true);
		expect(createRoleRequestSchema.safeParse(req(ROLE_LEVEL_MAX + 1)).success).toBe(false);
	});
});

describe('role bounds the forms and the schemas share', () => {
	it('level 0 is the system Owner level: Go rejects it for a created or re-levelled role', () => {
		expect(createRoleRequestSchema.safeParse({ name: 'Sales', hierarchy_level: 0 }).success).toBe(
			false
		);
		expect(createRoleRequestSchema.safeParse({ name: 'Sales', hierarchy_level: 1 }).success).toBe(
			true
		);
		expect(updateRoleRequestSchema.safeParse({ hierarchy_level: 0 }).success).toBe(false);
		expect(updateRoleRequestSchema.safeParse({ hierarchy_level: ROLE_LEVEL_MIN }).success).toBe(
			true
		);
		expect(updateRoleRequestSchema.safeParse({ hierarchy_level: null }).success).toBe(true);
		expect(updateRoleRequestSchema.safeParse({ name: 'Sales' }).success).toBe(true);
	});
	it('the name bounds are the contract ones (Go: 2-100), exported for the inputs', () => {
		expect([ROLE_NAME_MIN, ROLE_NAME_MAX]).toEqual([2, 100]);
		expect(createRoleRequestSchema.safeParse({ name: 'ab', hierarchy_level: 5 }).success).toBe(
			true
		);
		expect(createRoleRequestSchema.safeParse({ name: 'a', hierarchy_level: 5 }).success).toBe(
			false
		);
	});
});

describe('createRoleResponseSchema (the generated RoleDto, whose `id` is all a creator who cannot read gets)', () => {
	it('reads the id of the full role and of `{ id }` alike', () => {
		const id = '00000000-0000-4000-8000-000000000001';
		expect(createRoleResponseSchema.parse({ id }).id).toBe(id);
		expect(createRoleResponseSchema.parse({ id, name: 'X', permissions: [] }).id).toBe(id);
	});
	it('refuses the dropped role_id alias and a non-uuid id', () => {
		expect(() =>
			createRoleResponseSchema.parse({ role_id: '00000000-0000-4000-8000-000000000001' })
		).toThrow();
		expect(() => createRoleResponseSchema.parse({ id: 'r/1 x' })).toThrow();
	});
});

/**
 * Boundary tests for the auth feature Zod schemas. The login /
 * refresh schemas are exercised end-to-end via the SigninForm happy
 * path; this file covers the authenticated change-password input
 * which has no e2e coverage today.
 */
import { describe, expect, it } from 'vitest';
import { fake, fakeMember } from '../../../support/fake/vitest.ts';
import {
	CapabilitiesDto,
	RecoveryCodesResponse,
	SessionDto
} from '../../../../src/lib/api/generated/openapi-zod.ts';
import {
	capabilitiesSchema,
	changePasswordSchema,
	userDtoSchema,
	sessionDtoSchema,
	listSessionsResponseSchema,
	updateProfileRequestSchema,
	recoveryCodesSchema
} from '#lib/features/auth/schemas.ts';

const UUID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

describe('userDtoSchema', () => {
	it('parses a well-formed UserDto', () => {
		const raw = fakeMember({ email: 'a@b.com', role_ids: [UUID(5)] });
		const parsed = userDtoSchema.parse(raw);
		expect(parsed.email).toBe('a@b.com');
		expect(parsed.role_ids).toEqual([UUID(5)]);
	});

	it('rejects status outside enum', () => {
		expect(() => userDtoSchema.parse({ ...fakeMember(), status: 'banned' })).toThrow();
	});
});

describe('sessionDtoSchema', () => {
	it('parses a SessionDto', () => {
		const raw = fake(SessionDto, { family_id: UUID(4), is_current: true });
		expect(sessionDtoSchema.parse(raw).family_id).toBe(UUID(4));
		expect(sessionDtoSchema.parse(raw).is_current).toBe(true);
	});
});

describe('listSessionsResponseSchema', () => {
	it('parses an array of sessions', () => {
		const raw = { sessions: [], has_more: false };
		expect(listSessionsResponseSchema.parse(raw).sessions).toEqual([]);
	});
});

describe('updateProfileRequestSchema', () => {
	it('rejects extra fields (first_name not editable here)', () => {
		const raw = { designation: 'X', department: 'Y', status_message: '', first_name: 'illegal' };
		expect(() => updateProfileRequestSchema.parse(raw)).toThrow();
	});

	it('parses a well-formed request', () => {
		const raw = {
			designation: 'Engineer',
			department: 'Platform',
			status_message: 'Out for lunch'
		};
		const parsed = updateProfileRequestSchema.parse(raw);
		expect(parsed).toEqual(raw);
	});
});

describe('changePasswordSchema', () => {
	it('accepts non-empty current + 12+ char new', () => {
		expect(
			changePasswordSchema.safeParse({
				current_password: 'whatever',
				new_password: 'Stronger-Pass1!'
			}).success
		).toBe(true);
	});

	it('rejects blank current or sub-12 new', () => {
		expect(
			changePasswordSchema.safeParse({ current_password: '', new_password: 'Stronger-Pass1!' })
				.success
		).toBe(false);
		expect(
			changePasswordSchema.safeParse({ current_password: 'old', new_password: 'short' }).success
		).toBe(false);
	});
});

describe('capabilitiesSchema (generated CapabilitiesDto)', () => {
	const base = () => fake(CapabilitiesDto);

	it('parses a body without email / first_name / last_name (omitzero in Go)', () => {
		expect(capabilitiesSchema.safeParse(base()).success).toBe(true);
	});

	it('still parses when the names are present', () => {
		expect(
			capabilitiesSchema.safeParse({
				...base(),
				email: 'a@b.com',
				first_name: 'Ada',
				last_name: 'Lovelace'
			}).success
		).toBe(true);
	});
});

describe('userDtoSchema (generated UserDto)', () => {
	// Go omits joined_at and the profile strings when empty (omitzero): a generated member without them
	const base = () =>
		fakeMember({
			joined_at: undefined,
			designation: undefined,
			department: undefined,
			status_message: undefined
		});

	it('accepts a body without joined_at and defaults the profile strings', () => {
		const r = userDtoSchema.safeParse(base());
		expect(r.success).toBe(true);
		if (r.success) {
			expect(r.data.designation).toBe('');
			expect(r.data.department).toBe('');
			expect(r.data.status_message).toBe('');
		}
	});

	it("rejects status 'pending' (Go sends active | inactive)", () => {
		expect(userDtoSchema.safeParse({ ...base(), status: 'pending' }).success).toBe(false);
	});
});

describe('recoveryCodesSchema', () => {
	it('Replace authenticator: the confirmation schema refuses a body carrying a token', () => {
		const body = fake(RecoveryCodesResponse, {
			recovery_codes: Array.from({ length: 10 }, (_, i) => `code-${i}`)
		});
		expect(recoveryCodesSchema.safeParse(body).success).toBe(true);
		expect(recoveryCodesSchema.safeParse({ ...body, access_token: 'x' }).success).toBe(false);
	});
});

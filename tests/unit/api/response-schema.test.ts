/**
 * Response data is never format-checked beyond its type (Go's email.New accepts addresses
 * Zod's `.email()` rejects). Since the Go spec dropped `format: email` from its response DTOs the
 * rule is structural: the GENERATED DTOs accept them, no per-schema override. If a resync
 * reintroduces the format on a response, the first describe fails and a helper is due again.
 */
import { describe, expect, it } from 'vitest';
import { CapabilitiesDto, PersonDto, SearchPersonHit, UserDto } from '#lib/api/generated/index.ts';
import {
	capabilitiesSchema,
	loginRequestSchema,
	userDtoSchema
} from '#lib/features/auth/schemas.ts';
import { personDtoSchema } from '#lib/features/operator/people/schemas.ts';
import { searchPersonHitSchema, searchResponseSchema } from '#lib/features/search/schemas.ts';
import { listUsersResponseSchema } from '#lib/features/users/schemas.ts';
import { fake, fakeMember, fakePerson, fakeSearchPersonHit } from '../../support/fake/vitest.ts';

const GO_ONLY_ADDRESSES = [
	'josé@example.com',
	'u@münchen.de',
	'a!b@x.com',
	'u@ex_ample.com',
	'u@x.c'
];

// only the address is the test's: the rest of each record is generated
const user = (email: string) => fakeMember({ email });
const caps = (email: string) => fake(CapabilitiesDto, { email });
const person = (email: string) => fakePerson({ email });
const hit = (email: string) => fakeSearchPersonHit({ email });

describe.each(GO_ONLY_ADDRESSES)('the generated response DTOs accept %s as they are', (email) => {
	it.each([
		['CapabilitiesDto', CapabilitiesDto, caps],
		['UserDto', UserDto, user],
		['PersonDto', PersonDto, person],
		['SearchPersonHit', SearchPersonHit, hit]
	])('%s', (_name, schema, make) => {
		expect(schema.safeParse(make(email)).success).toBe(true);
	});
});

describe.each(GO_ONLY_ADDRESSES)('response schemas accept %s', (email) => {
	it('capabilities', () => {
		expect(capabilitiesSchema.safeParse(caps(email)).success).toBe(true);
	});
	it('user and the users list', () => {
		expect(userDtoSchema.safeParse(user(email)).success).toBe(true);
		expect(
			listUsersResponseSchema.safeParse({ users: [user(email)], has_more: false }).success
		).toBe(true);
	});
	it('person', () => {
		expect(personDtoSchema.safeParse(person(email)).success).toBe(true);
	});
	it('search person hit and the search response', () => {
		const found = hit(email);
		expect(searchPersonHitSchema.safeParse(found).success).toBe(true);
		expect(
			searchResponseSchema.safeParse({
				persons: [found],
				tenants: [],
				has_partial: false,
				persons_has_more: false,
				tenants_has_more: false
			}).success
		).toBe(true);
	});
});

describe('request schemas', () => {
	it('the login form only requires a non-empty email (Go answers a malformed one like an unknown one)', () => {
		expect(loginRequestSchema.safeParse({ email: '', password: 'x' }).success).toBe(false);
		expect(loginRequestSchema.safeParse({ email: 'not-an-email', password: 'x' }).success).toBe(
			true
		);
		expect(loginRequestSchema.safeParse({ email: 'a@b.com', password: 'x' }).success).toBe(true);
	});
});

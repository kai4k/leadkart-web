/**
 * Unit tests for operator/people view-models.
 *
 * All functions are pure (no async, no side effects) so tests run
 * without a browser environment or store setup.
 */
import { describe, expect, it } from 'vitest';
import {
	personDisplayName,
	personLifecycle,
	personLifecycleKey,
	canGloballySuspend,
	canLiftSuspension
} from '#lib/features/operator/people/view-models.ts';
import type { PersonDto } from '#lib/features/operator/people/types.ts';
import { fakePerson } from '../../../../support/fake/vitest.ts';

const lifecycleBadge = (p: PersonDto) => personLifecycle(personLifecycleKey(p));

// ---------------------------------------------------------------------------
// Fixture factory — only fields consumed by view-models needed
// ---------------------------------------------------------------------------

function makePerson(overrides: Partial<PersonDto> = {}): PersonDto {
	// the short id ('pid-001') is what the assertions read: not held to Go's UUIDs
	return fakePerson(
		{
			id: 'pid-001',
			email: 'raj@acme.test',
			first_name: 'Raj',
			last_name: 'Verma',
			is_active: true,
			is_globally_suspended: false,
			...overrides
		},
		{ lenient: true }
	) as PersonDto;
}

// ---------------------------------------------------------------------------
// personDisplayName
// ---------------------------------------------------------------------------

describe('personDisplayName', () => {
	it('returns "First Last" when both names are present', () => {
		expect(personDisplayName(makePerson({ first_name: 'Raj', last_name: 'Verma' }))).toBe(
			'Raj Verma'
		);
	});

	it('returns first name only when last_name is blank', () => {
		expect(personDisplayName(makePerson({ first_name: 'Raj', last_name: '  ' }))).toBe('Raj');
	});

	it('returns last name only when first_name is blank', () => {
		expect(personDisplayName(makePerson({ first_name: '', last_name: 'Verma' }))).toBe('Verma');
	});

	it('falls back to email when both names are blank', () => {
		expect(
			personDisplayName(makePerson({ first_name: '  ', last_name: '  ', email: 'raj@acme.test' }))
		).toBe('raj@acme.test');
	});

	it('trims surrounding whitespace from names before deciding', () => {
		expect(personDisplayName(makePerson({ first_name: ' Raj ', last_name: ' Verma ' }))).toBe(
			'Raj Verma'
		);
	});
});

// ---------------------------------------------------------------------------
// personLifecycle (key + badge)
// ---------------------------------------------------------------------------

describe('personLifecycle', () => {
	it('active person → success + "Active"', () => {
		const badge = lifecycleBadge(makePerson({ is_active: true }));
		expect(badge.variant).toBe('success');
		expect(badge.label).toBe('Active');
	});

	it('inactive (not suspended) → warning + "Inactive"', () => {
		const badge = lifecycleBadge(makePerson({ is_active: false }));
		expect(badge.variant).toBe('warning');
		expect(badge.label).toBe('Inactive');
	});

	it('globally suspended → danger + "Globally suspended"', () => {
		const badge = lifecycleBadge(makePerson({ is_globally_suspended: true }));
		expect(badge.variant).toBe('danger');
		expect(badge.label).toBe('Globally suspended');
	});
});

// ---------------------------------------------------------------------------
// canGloballySuspend
// ---------------------------------------------------------------------------

describe('canGloballySuspend', () => {
	it('true for an active person', () => {
		expect(canGloballySuspend(makePerson())).toBe(true);
	});

	it('false when already globally suspended', () => {
		expect(canGloballySuspend(makePerson({ is_globally_suspended: true }))).toBe(false);
	});
});

// ---------------------------------------------------------------------------
// canLiftSuspension
// ---------------------------------------------------------------------------

describe('canLiftSuspension', () => {
	it('true when globally suspended', () => {
		expect(canLiftSuspension(makePerson({ is_globally_suspended: true }))).toBe(true);
	});

	it('false when not suspended', () => {
		expect(canLiftSuspension(makePerson({ is_globally_suspended: false }))).toBe(false);
	});

	it('false for a plain active person', () => {
		expect(canLiftSuspension(makePerson())).toBe(false);
	});
});

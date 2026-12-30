import type { ResetCompany } from '#lib/features/account-recovery/types.ts';
import type { ListPersonMembershipsResponse, PersonDto } from './types';
import { displayName, type NamedPerson } from '#lib/utils/person-name.ts';
import { defineStatusMap } from '#lib/utils/status-badge-map.ts';

type PersonMembership = ListPersonMembershipsResponse['memberships'][number];

/** The People app's pane key (`createPaneSelection`): the command palette opens a person under it. */
export const PERSON_PANE = 'person';

/** Display name for a Person (or a search hit); falls back to the full email when both names are blank. */
export function personDisplayName(p: NamedPerson): string {
	return displayName(p, { emailFallback: 'full' });
}

export type PersonLifecycle = 'suspended' | 'inactive' | 'active';

/** A Person's lifecycle state. Priority (most severe wins): globally suspended, inactive, active. */
export function personLifecycleKey(p: PersonDto): PersonLifecycle {
	if (p.is_globally_suspended) return 'suspended';
	if (!p.is_active) return 'inactive';
	return 'active';
}

export const personLifecycle = defineStatusMap<PersonLifecycle>({
	suspended: { label: 'Globally suspended', variant: 'danger' },
	inactive: { label: 'Inactive', variant: 'warning' },
	active: { label: 'Active', variant: 'success' }
});

/** True when the operator can globally suspend this Person.
 *  Not allowed when already suspended. */
export function canGloballySuspend(p: PersonDto): boolean {
	return !p.is_globally_suspended;
}

/** True when the operator can lift the global suspension.
 *  Requires an active suspension. */
export function canLiftSuspension(p: PersonDto): boolean {
	return p.is_globally_suspended;
}

/**
 * LeadKart staff is who holds an ACTIVE membership in the operator's own (platform) company: Go lets only a super user
 * act on another staff member's sign-in (`insufficient_rank`).
 */
export function isStaffPerson(
	memberships: readonly Pick<PersonMembership, 'tenant_id' | 'status'>[],
	platformTenantId: string | undefined
): boolean {
	return memberships.some((m) => m.tenant_id === platformTenantId && m.status === 'active');
}

/**
 * The companies whose login LeadKart staff may reset for this person: a login is (company, email) (ADR 0079 amendment,
 * 2026-12-09), so the reset lists the person's current memberships (Active or switched off; a leaver's is not one),
 * each by its membership id and company name; a switched-off one says so.
 */
export function resetCompanies(
	memberships: readonly Pick<PersonMembership, 'membership_id' | 'status' | 'tenant_display_name'>[]
): ResetCompany[] {
	return memberships
		.filter((m) => m.status !== 'left')
		.map((m) => ({
			id: m.membership_id,
			name: m.tenant_display_name || 'Unknown company',
			...(m.status === 'inactive' && { note: 'Inactive: switched off, cannot sign in' })
		}));
}

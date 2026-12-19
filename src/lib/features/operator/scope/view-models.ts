/**
 * The reason an operator gives for entering a company (ADR 0076 P3: "a short pick-list plus optional
 * text"). Pure: the pick-list and the one function that turns a choice into the reason sent.
 *
 * Each purpose has a fixed English `audit` text, which is what Go records: the audit trail must not
 * change with the operator's locale, and the BFF accepts printable ASCII only
 * (`#lib/api/scope-reason.ts`). The screen shows `labelKey` from the locale.
 */

export const SCOPE_REASON_PURPOSES = [
	{ id: 'support', audit: 'Customer support request', labelKey: 'enterScope.purpose.support' },
	{
		id: 'onboarding',
		audit: 'Onboarding or setup help',
		labelKey: 'enterScope.purpose.onboarding'
	},
	{ id: 'data', audit: 'Data correction', labelKey: 'enterScope.purpose.data' },
	{
		id: 'investigation',
		audit: 'Investigating a reported problem',
		labelKey: 'enterScope.purpose.investigation'
	},
	{ id: 'other', audit: 'Other', labelKey: 'enterScope.purpose.other' }
] as const;

export type ScopeReasonPurpose = (typeof SCOPE_REASON_PURPOSES)[number]['id'];

/** The company an operator is about to enter: its slug goes to the BFF, its name to the dialog title. */
export interface EnterScopeTarget {
	slug: string;
	display_name: string;
}

/**
 * Where an entry lands in the scope tree: the profile, the settings (the lifecycle actions) or the marketplace
 * allowance (every operator call into a company runs inside its scope, so Go receives the reason; ADR 0076 P3,
 * review G4 I-1).
 */
export type ScopeLanding =
	'operator/scope/profile' | 'operator/scope/settings' | 'operator/scope/marketplace';

/**
 * Is `target` the company the operator belongs to (their capabilities' `tenant_slug`)? Unknown means no.
 * Go asks for a reason only for a company that is not the operator's own, so the dialog asks nothing there and
 * sends the slug alone. This only chooses what to ASK: the BFF decides "own" again itself, by tenant id, and
 * refuses a reasonless entry into any other company.
 */
export function isOwnCompany(
	target: Pick<EnterScopeTarget, 'slug'> | null,
	ownSlug: string | undefined
): boolean {
	return Boolean(target && ownSlug && target.slug === ownSlug);
}

/** Details are capped so the longest purpose plus ": " plus the details stays within Go's 500. */
export const SCOPE_REASON_NOTE_MAX = 400;

export function isScopeReasonPurpose(value: string): value is ScopeReasonPurpose {
	return SCOPE_REASON_PURPOSES.some((p) => p.id === value);
}

/** The reason sent: the purpose's audit text, then ": <details>" when details were typed. */
export function composeScopeReason(purpose: ScopeReasonPurpose, note: string): string {
	const audit = SCOPE_REASON_PURPOSES.find((p) => p.id === purpose)?.audit ?? 'Other';
	const details = note.trim();
	return details === '' ? audit : `${audit}: ${details}`;
}

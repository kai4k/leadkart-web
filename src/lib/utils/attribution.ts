/**
 * Who did it, as a company reads it. Pure; shared by the import log, the stock ledger, the reporting history and the
 * Import inbox editor (a feature's view model may not import another feature).
 */

/** What a company reads where LeadKart staff acted for it: never the operator's name (ADR 0076). */
export const SUPPORT_NAME = 'LeadKart support';

/** LeadKart support when staff acted, else the member `nameOf` resolves (an empty id when no member is named). */
export function attributedTo(
	who: { bySupport: boolean; membershipId?: string | undefined },
	nameOf: (membershipId: string) => string
): string {
	return who.bySupport ? SUPPORT_NAME : nameOf(who.membershipId ?? '');
}

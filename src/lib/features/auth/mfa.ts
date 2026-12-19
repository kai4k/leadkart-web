/**
 * The two shapes of a second-factor code (`MfaCode` in the contract; the unit test holds these to it):
 * the authenticator's six digits, or a one-use recovery code with or without its dash.
 */
export const MFA_CODE_PATTERNS = [/^[0-9]{6}$/, /^[a-z2-7]{5}-?[a-z2-7]{5}$/] as const;

export type MfaCodeKind = 'totp' | 'recovery';

/** What was typed, as Go takes it (no spaces, lower case), or null when it is neither shape. */
export function normaliseCode(raw: string): { kind: MfaCodeKind; code: string } | null {
	const code = raw.replace(/\s+/g, '').toLowerCase();
	const [totp, recovery] = MFA_CODE_PATTERNS;
	if (totp.test(code)) return { kind: 'totp', code };
	return recovery.test(code) ? { kind: 'recovery', code } : null;
}

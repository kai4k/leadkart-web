/**
 * Tap to call (W3 lists 4, Task 3): the `tel:` link of a stored number and the facts a WhatsApp greeting names. A
 * leaf of `lib/utils`: no feature imports. WhatsApp links are `waMeLink` (`#lib/utils/whatsapp.ts`), the one wa.me
 * builder.
 *
 * A lead's number is E.164 (`+919876543210`); a supplier's is what someone typed (`98765 43210`), so a number with no
 * country code is read as an Indian mobile.
 */
import { displayName } from './person-name.ts';

const INDIA_NATIONAL = /^[6-9]\d{9}$/;

/** The E.164 form of a stored or typed number, or null when it is no number. */
function e164(phone: string | null | undefined): string | null {
	const text = (phone ?? '').trim();
	if (!/^\+?[\d\s()-]+$/.test(text)) return null;
	const digits = text.replace(/\D/g, '');
	if (text.startsWith('+')) return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
	const national = digits.startsWith('0') ? digits.slice(1) : digits;
	return INDIA_NATIONAL.test(national) ? `+91${national}` : null;
}

/** The contact a list row offers call and WhatsApp for: its number, who it is, and the chat text when the row has its own. */
export interface RowContact {
	phone: string;
	name: string;
	text?: string;
}

/** The ten digits of an Indian number (`+91…`); null for any other country, or no number. */
export function nationalDigits(phoneE164: string | null | undefined): string | null {
	const number = (phoneE164 ?? '').trim().startsWith('+') ? e164(phoneE164) : null;
	return number?.startsWith('+91') && number.length === 13 ? number.slice(3) : null;
}

/** `tel:+919876543210` for a number; null when there is none (nothing to call). */
export function telLink(phone: string | null | undefined): string | null {
	const number = e164(phone);
	return number ? `tel:${number}` : null;
}

/** What a caller's capabilities say of who is writing: their name and the company they write for. */
interface SenderCapabilities {
	first_name?: string;
	last_name?: string;
	email?: string;
	tenant_id: string;
	companies: ReadonlyArray<{ tenant_id: string; company_name: string }>;
}

/** Who a greeting is from: the member's name (their email's first part when nameless) and their company. */
export function contactSender(caps: SenderCapabilities | null | undefined): {
	member: string;
	company: string;
} {
	if (!caps) return { member: '', company: '' };
	return {
		member: displayName({
			first_name: caps.first_name ?? '',
			last_name: caps.last_name ?? '',
			email: caps.email ?? ''
		}),
		company: caps.companies.find((c) => c.tenant_id === caps.tenant_id)?.company_name ?? ''
	};
}

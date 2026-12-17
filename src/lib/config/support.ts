import {
	PUBLIC_SUPPORT_HOURS,
	PUBLIC_SUPPORT_PHONE,
	PUBLIC_SUPPORT_WHATSAPP
} from '$app/env/public';

/**
 * The support channel (spec call 13): WhatsApp, a phone line and the hours, from the public env (`src/env.ts`, the
 * repo's one env mechanism; production requires all three, `src/lib/server/config.ts`). Null when any is empty, which
 * happens only outside production: there the entry is hidden rather than showing a placeholder number.
 */
export interface SupportChannel {
	whatsapp: string;
	phone: string;
	hours: string;
}

export function supportChannel(): SupportChannel | null {
	const whatsapp = PUBLIC_SUPPORT_WHATSAPP ?? '';
	const phone = PUBLIC_SUPPORT_PHONE ?? '';
	const hours = PUBLIC_SUPPORT_HOURS ?? '';
	return whatsapp && phone && hours ? { whatsapp, phone, hours } : null;
}

/** A chat with `digits` on WhatsApp, the message typed in. */
export function whatsappLink(digits: string, text: string): string {
	return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

/** A call to `phone` (`+` and digits). */
export function telLink(phone: string): string {
	return `tel:${phone}`;
}

/** The first line a person sends: the reference an error page showed, when there is one. */
export function supportMessage(reference?: string): string {
	return reference ? `Hello LeadKart support. Reference: ${reference}` : 'Hello LeadKart support.';
}

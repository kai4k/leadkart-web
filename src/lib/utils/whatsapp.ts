/**
 * The one wa.me link builder (the documents slice owns its name and signature; every WhatsApp link of the app goes
 * through it: a payment reminder, Contact support, a shared document). The text is always URL-encoded. The number is
 * what wa.me wants, digits only: an E.164 number (`+919876543210`) or bare digits both work. Without one (or with an
 * empty or null one) the link opens WhatsApp with the text typed in and the person picks the contact.
 */
export function waMeLink(text: string, phoneE164?: string | null): string {
	const digits = (phoneE164 ?? '').replace(/\D/g, '');
	return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

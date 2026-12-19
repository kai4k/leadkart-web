/**
 * Document settings (letterhead, signatory, payment details, terms, copy labels): the form's draft, the body it
 * sends (Go replaces every field), our checks of what Go would refuse, and the copy of a refusal.
 */
import type { BankAccount, DocumentSettings, SaveDocumentSettings } from './schemas';

export const COPY_KINDS = [
	{ kind: 'invoice', label: 'Invoice' },
	{ kind: 'credit-note', label: 'Credit note' },
	{ kind: 'debit-note', label: 'Debit note' },
	{ kind: 'job-work-challan', label: 'Job-work challan' },
	{ kind: 'packing-slip', label: 'Packing slip' }
] as const;

export const COPIES = 3;
export const COPY_MAX = 40;

const TEXT_MAX = {
	email: 254,
	website: 200,
	signatory_name: 100,
	signatory_title: 60,
	upi_id: 255,
	invoice_terms: 2000,
	declaration: 1000,
	jurisdiction: 100
} as const;

const TEXT_KEYS = [
	'logo_file_id',
	'signature_file_id',
	'phone',
	'email',
	'website',
	'signatory_name',
	'signatory_title',
	'print_bank_account_id',
	'upi_id',
	'invoice_terms',
	'declaration',
	'jurisdiction'
] as const;

type TextKey = (typeof TEXT_KEYS)[number];

export type DocumentDraft = Record<TextKey, string> & {
	show_upi_qr: boolean;
} & { [K in `copy_labels.${string}`]: string[] };

export type DocumentDraftKey = TextKey | 'show_upi_qr' | `copy_labels.${string}`;

export function documentDraftOf(settings: DocumentSettings): DocumentDraft {
	const draft: Record<string, unknown> = { show_upi_qr: settings.show_upi_qr ?? false };
	for (const key of TEXT_KEYS) draft[key] = settings[key] ?? '';
	for (const { kind } of COPY_KINDS) {
		const labels = settings.copy_labels?.[kind] ?? [];
		draft[`copy_labels.${kind}`] = Array.from({ length: COPIES }, (_, i) => labels[i] ?? '');
	}
	return draft as DocumentDraft;
}

/** Every field, as Go wants it: trimmed, and an empty copy field is a copy that does not exist. */
export function documentBodyOf(draft: DocumentDraft, version: number): SaveDocumentSettings {
	const body: Record<string, unknown> = {
		expected_version: version,
		show_upi_qr: draft.show_upi_qr
	};
	for (const key of TEXT_KEYS) body[key] = draft[key].trim();
	body.copy_labels = Object.fromEntries(
		COPY_KINDS.map(({ kind }) => [
			kind,
			(draft[`copy_labels.${kind}`] ?? []).map((label) => label.trim()).filter(Boolean)
		])
	);
	return body as SaveDocumentSettings;
}

const UPI_ID = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;

/** What Go would refuse, by field, as its own codes. */
export function documentProblems(draft: DocumentDraft): Record<string, string> {
	const problems: Record<string, string> = {};
	for (const [key, max] of Object.entries(TEXT_MAX)) {
		if (draft[key as TextKey].trim().length > max) problems[key] = 'too_long';
	}
	const website = draft.website.trim();
	if (website && !/^https?:\/\/\S+$/i.test(website)) problems.website ??= 'invalid';
	const upi = draft.upi_id.trim();
	if (upi && !UPI_ID.test(upi)) problems.upi_id ??= 'invalid';
	if (draft.show_upi_qr && !upi) problems.upi_id = 'required';
	for (const { kind } of COPY_KINDS) {
		const key = `copy_labels.${kind}` as const;
		if ((draft[key] ?? []).some((label) => label.trim().length > COPY_MAX))
			problems[key] = 'too_long';
	}
	return problems;
}

const INVALID: Record<string, string> = {
	phone: 'Enter a 10-digit Indian mobile number.',
	email: 'Enter a valid email address.',
	website: 'Enter the full address, starting with http:// or https://.',
	upi_id: 'Enter a UPI ID such as name@bank.',
	print_bank_account_id: 'Choose a bank account from the list.'
};

const BY_CODE: Record<string, string> = {
	required: 'This is required.',
	too_long: 'This is too long.',
	humantext: 'Remove the characters that cannot be printed.',
	not_found: 'This is no longer available. Choose again.',
	wrong_purpose: 'This picture was uploaded for another use. Upload it again.',
	inactive: 'This bank account is inactive. Choose another.'
};

export function documentErrorCopy(code: string, key: string): string {
	if (key === 'upi_id' && code === 'required') return 'Enter the UPI ID to print a QR code.';
	if (key.startsWith('copy_labels.') && code === 'too_long')
		return `At most ${COPY_MAX} characters for each copy.`;
	return BY_CODE[code] ?? INVALID[key] ?? 'Check this value.';
}

/** The bank accounts to print from: the active ones, and the saved one even after it was deactivated. */
export function printBankOptions(
	accounts: readonly BankAccount[],
	saved: DocumentSettings['print_bank_account'],
	selected: string
): { value: string; label: string }[] {
	const options = [
		{ value: '', label: 'No bank account on documents' },
		...accounts
			.filter((account) => account.active)
			.map((a) => ({ value: a.id, label: `${a.name} · ${a.bank} ${a.account_number_masked}` }))
	];
	if (selected && !options.some((option) => option.value === selected)) {
		const label =
			saved?.id === selected
				? `${saved.label} · ${saved.bank} ${saved.account_number_masked} (inactive)`
				: 'Unavailable account';
		options.push({ value: selected, label });
	}
	return options;
}

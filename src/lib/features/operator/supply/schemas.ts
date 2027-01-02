/**
 * The Supply console as Go sends it to LeadKart's own people (`/v1/platform/unverified-contacts`, `/platform/catalogue`).
 * Response schemas strip what the contract does not name; the form schemas are what the dialogs validate.
 */
import { z } from 'zod';
import { mobileField } from '#lib/api/form-field-rules.ts';
import { checkGstin, checkPan, PIN_PATTERN } from '#lib/utils/indian-formats.ts';
import {
	ContactDetailDto,
	type ApproveUploadRequest,
	CatalogueLeadDetailDto,
	CatalogueLeadDto,
	type EditListingRequest,
	LeadBuyerDto,
	ListCatalogueResponse,
	type ReverifyRequest,
	type SetTierRequest,
	type SetDiscountRuleRequest,
	type LogVerificationCallRequest,
	type RejectUnverifiedContactRequest,
	type VerifyUnverifiedContactRequest,
	ContactHolderDto,
	ContactUploadApprovalDto,
	ContactUploadDto,
	ContactUploadStateCountsDto,
	ListContactUploadsResponse,
	DoNotContactDto,
	EntitlementDto,
	ListEntitlementsResponse,
	type SetEntitlementRequest,
	ListContactCallsResponse,
	ListUnverifiedContactsResponse,
	LogVerificationCallResponse,
	TierDto,
	DiscountRuleDto,
	UnverifiedContactDto,
	VerificationCallDto
} from '#lib/api/generated/contract/platform.ts';

export const contactRowSchema = UnverifiedContactDto.strip();
export type ContactRow = z.output<typeof contactRowSchema>;
export type ContactState = ContactRow['state'];

export const contactListResponseSchema = ListUnverifiedContactsResponse.extend({
	items: z.array(contactRowSchema)
}).strip();

/** One contact in full: the row, every field typed in, its duplicates, its do-not-contact mark. */
export const contactDetailSchema = z
	.object({
		...UnverifiedContactDto.shape,
		...ContactDetailDto.def.right.shape,
		do_not_contact_mark: DoNotContactDto.strip(),
		duplicates: z.array(ContactHolderDto.strip())
	})
	.strip();
export type ContactDetail = z.output<typeof contactDetailSchema>;

export const callSchema = VerificationCallDto.strip();
export type ContactCall = z.output<typeof callSchema>;
export const callListResponseSchema = ListContactCallsResponse.extend({
	items: z.array(callSchema)
}).strip();

export const logCallResponseSchema = LogVerificationCallResponse.strip();

export const tierSchema = TierDto.strip();
export type Tier = z.output<typeof tierSchema>;
export type TierCode = Tier['code'];
export const tierListSchema = z.array(tierSchema);
export const discountRuleSchema = DiscountRuleDto.strip();
export type DiscountRule = z.output<typeof discountRuleSchema>;

export const catalogueLeadSchema = CatalogueLeadDto.strip();
export type CatalogueLead = z.output<typeof catalogueLeadSchema>;
export const catalogueListResponseSchema = ListCatalogueResponse.extend({
	items: z.array(catalogueLeadSchema)
}).strip();

/** A listing in full, with who bought it. */
export const catalogueDetailSchema = z
	.object({
		...CatalogueLeadDto.shape,
		...CatalogueLeadDetailDto.def.right.shape,
		buyers: z.array(LeadBuyerDto.strip())
	})
	.strip();
export type CatalogueDetail = z.output<typeof catalogueDetailSchema>;
export type LeadBuyer = CatalogueDetail['buyers'][number];

/** One uploaded file: what it added, and the approval that verified it as a whole, if any. */
export const uploadSchema = ContactUploadDto.extend({
	state_counts: ContactUploadStateCountsDto.strip().optional(),
	approval: ContactUploadApprovalDto.strip().nullable()
}).strip();
export type ContactUpload = z.output<typeof uploadSchema>;
export const uploadListResponseSchema = ListContactUploadsResponse.extend({
	items: z.array(uploadSchema)
}).strip();

/** A new contact as GET would answer it, with what Go warns of; or its id alone. */
export const createdContactSchema = contactDetailSchema.extend({
	warnings: z.array(z.literal('previously_rejected')).optional()
});

export type ApproveUploadBody = z.input<typeof ApproveUploadRequest>;
export type LogCallBody = z.input<typeof LogVerificationCallRequest>;
export type CallOutcome = LogCallBody['outcome'];
export type VerifyBody = z.input<typeof VerifyUnverifiedContactRequest>;
export type RejectBody = z.input<typeof RejectUnverifiedContactRequest>;

export type ContactListParams = {
	state?: ContactState[];
	callback_due?: boolean;
	state_geo?: string;
	city?: string;
	created_from?: string;
	created_to?: string;
	q?: string;
	sort?: string;
	page_size?: number;
};

export type PilotListParams = {
	mode?: ('paid' | 'complimentary')[];
	ended?: boolean;
	q?: string;
	sort?: string;
};

export type CatalogueListParams = {
	listing_state?: string[];
	availability?: string[];
	tier?: string[];
	verified_via?: string[];
	gst_verified?: boolean;
	verified_from?: string;
	verified_to?: string;
	q?: string;
	sort?: string;
	page_size?: number;
};

export type EditListingBody = z.input<typeof EditListingRequest>;
export type ReverifyBody = z.input<typeof ReverifyRequest>;
export type SetTierBody = z.input<typeof SetTierRequest>;
export type SetDiscountRuleBody = z.input<typeof SetDiscountRuleRequest>;

// ── Forms ───────────────────────────────────────────────────────────

/** Rupees as typed, or empty. Go takes 0 to 1,00,000 rupees. */
const optionalRupees = z
	.string()
	.refine((v) => !v.trim() || /^\d{1,6}(\.\d{1,2})?$/.test(v.trim()), 'form.invalid')
	.refine((v) => !v.trim() || Number(v) <= 100_000, 'form.tooLarge');

const saleLimit = z
	.number({ error: 'form.required' })
	.int('form.invalid')
	.min(1, 'form.tooSmall')
	.max(50, 'form.tooLarge');

/** What a tier sells a lead as: the fields Verify, Approve and Edit listing share. */
const tierTerms = {
	tier: z.enum(['standard', 'priority', 'premium'], { error: 'form.required' }),
	sale_limit: saleLimit,
	price_override: optionalRupees
};

export const verifyContactSchema = z.object({
	...tierTerms,
	gst_verified: z.boolean(),
	consent_given: z.boolean().refine((v) => v, 'form.errors.consentRequired'),
	public_note: z.string().max(500, 'form.tooLong')
});

export const editListingSchema = z.object({
	...tierTerms,
	gst_verified: z.boolean(),
	public_note: z.string().max(500, 'form.tooLong'),
	reason: z.string().trim().min(1, 'form.required').max(500, 'form.tooLong')
});

export const reverifySchema = z.object({
	consent_given: z.boolean().refine((v) => v, 'form.errors.consentRequired'),
	notes: z.string().max(2000, 'form.tooLong')
});

export const editTierSchema = z.object({
	default_sale_limit: saleLimit,
	base_price: optionalRupees.refine((v) => v.trim().length > 0, 'form.required'),
	reason: z.string().trim().min(1, 'form.required').max(500, 'form.tooLong')
});

const discountPercent = z
	.string()
	.trim()
	.min(1, 'form.required')
	.refine((v) => /^\d{1,2}(\.\d{1,2})?$/.test(v) && Number(v) <= 50, 'form.errors.discountRange');

export const editDiscountSchema = z.object({
	per_share: discountPercent,
	cap: discountPercent,
	reason: z.string().trim().min(1, 'form.required').max(500, 'form.tooLong')
});

export const approveUploadSchema = z.object({
	...tierTerms,
	reason: z.string().trim().min(1, 'form.required').max(500, 'form.tooLong')
});

export const rejectContactSchema = z.object({
	reason_code: z.enum(
		['wrong_number', 'not_a_buyer', 'no_consent', 'duplicate', 'unreachable', 'other'],
		{ error: 'form.required' }
	),
	reason: z.string().trim().min(1, 'form.required').max(500, 'form.tooLong')
});

export const logCallSchema = z
	.object({
		outcome: z.enum(['verified', 'rejected', 'busy', 'no_answer', 'wrong_number'], {
			error: 'form.required'
		}),
		notes: z.string().max(2000, 'form.tooLong'),
		consent: z.enum(['', 'yes', 'no']),
		callback_date: z.string(),
		callback_from: z.string(),
		callback_to: z.string()
	})
	.superRefine((v, ctx) => {
		if (v.outcome !== 'busy') return;
		for (const key of ['callback_date', 'callback_from', 'callback_to'] as const)
			if (!v[key]) ctx.addIssue({ code: 'custom', path: [key], message: 'form.required' });
		if (v.callback_from && v.callback_to && v.callback_to <= v.callback_from)
			ctx.addIssue({ code: 'custom', path: ['callback_to'], message: 'form.errors.endAfterStart' });
	});

const required = (max: number) =>
	z.string().trim().min(1, 'form.required').max(max, 'form.tooLong');

/** Left empty, a field is not sent. */
const omittable = () =>
	z
		.string()
		.trim()
		.max(300, 'form.tooLong')
		.transform((v) => v || undefined);

/** One contact as typed: the Add and Edit sheets, and the shape `CreateUnverifiedContactRequest` takes. */
export const contactFormSchema = z.object({
	contact_name: required(200).min(2, 'form.tooShort'),
	mobile_e164: mobileField,
	email: z.union([z.literal(''), z.email('form.invalid')]).transform((v) => v || undefined),
	pincode: z.string().regex(PIN_PATTERN, 'form.invalid'),
	city: required(100),
	district: required(100),
	state: required(100),
	// Go's lead form bound, in characters
	street: z
		.string()
		.trim()
		.refine((v) => [...v].length <= 200, 'form.tooLong')
		.transform((v) => v || undefined),
	has_drug_licence: z.boolean(),
	has_gst: z.boolean(),
	gst_number: omittable().refine((v) => !v || !checkGstin(v), 'form.errors.gstinInvalid'),
	has_pan: z.boolean(),
	pan_number: omittable().refine((v) => !v || !checkPan(v), 'form.errors.panInvalid'),
	business_type: z.enum(['PCD', 'ThirdParty'], { error: 'form.required' }),
	medicine_system: z.enum(['Allopathic', 'Ayurvedic'], { error: 'form.required' }),
	product_ranges: z.array(z.string()),
	dosage_forms: z.array(z.string()),
	order_value: z.enum(['Below5000', 'Upto25000', 'Upto50000', 'Above50000'], {
		error: 'form.required'
	}),
	buy_timeline: z.enum(['WithinWeek', 'Within15Days', 'WithinMonth'], { error: 'form.required' })
});
export type ContactFormValues = z.input<typeof contactFormSchema>;
export type ContactFormBody = z.output<typeof contactFormSchema>;

/** One company's free allowance to buy marketplace leads; `slug` is how staff enter its scope. */
export const entitlementSchema = EntitlementDto.strip();
export type Entitlement = z.output<typeof entitlementSchema>;
export const entitlementListSchema = ListEntitlementsResponse.extend({
	items: z.array(entitlementSchema)
}).strip();

export type SetEntitlementBody = z.input<typeof SetEntitlementRequest>;

const COUNT_MAX = 1_000_000;
const count = z.number().int().min(1).max(COUNT_MAX).nullable();

const hasCount = (v: { allowance: string; allowance_total: number | null }) =>
	v.allowance === 'unlimited' || v.allowance_total !== null;
/** Runs the count rule beside the other fields' errors, not only after they are fixed. */
const isForm = ({ value }: { value: unknown }) => typeof value === 'object' && value !== null;

export const setEntitlementSchema = z
	.object({
		mode: z.enum(['complimentary', 'paid']),
		allowance: z.enum(['limited', 'unlimited']),
		allowance_total: count,
		ends_on: z.string(),
		daily_cap: count,
		reason: z
			.string()
			.max(500)
			.refine((v) => v.trim().length > 0, 'form.required')
	})
	.refine(hasCount, { path: ['allowance_total'], message: 'form.required', when: isForm });
export type SetEntitlementValues = z.infer<typeof setEntitlementSchema>;

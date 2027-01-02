/**
 * The credit account form (the customer's terms, limit and hold). Its own module: the Leads page opens it from the
 * credit tray, and a module is loaded whole, so in `schemas.ts` it would bring every cheque and receivable schema of
 * the Payments app onto every lead.
 */
import { z } from 'zod';

/** A customer's credit terms, limit and hold (a blank terms or limit is the company default). */
export const customerAccountFormSchema = z.object({
	terms_days: z.number().int().min(0).max(365).optional(),
	limit_rupees: z.number().min(0).max(100_000_000).optional(),
	hold: z.enum(['auto', 'on', 'off']),
	price_tier: z.enum(['ptr', 'pts']),
	hold_reason: z.string().max(300).optional(),
	reason: z.string().trim().min(1, 'form.errors.reasonRequired').max(300)
});

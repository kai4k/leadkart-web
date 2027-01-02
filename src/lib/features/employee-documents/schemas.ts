/** Employee documents, from the generated Go contract; the form rules are what Go refuses. */
import { z } from 'zod';
import { EmployeeDocument as Dto } from '#lib/api/generated/contract/users.ts';

export const documentListSchema = z.object({
	items: z.array(Dto),
	has_more: z.boolean(),
	next_cursor: z.string().optional()
});

export type EmployeeDocument = z.output<typeof Dto>;
export type DocumentKind = EmployeeDocument['kind'];

export const KIND_LABEL: Record<DocumentKind, string> = {
	id_proof: 'ID proof',
	address_proof: 'Address proof',
	pan: 'PAN',
	offer_letter: 'Offer letter',
	other: 'Other'
};

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const FILE_TYPES = 'application/pdf,image/png,image/jpeg';

export const uploadSchema = z.object({
	kind: z.enum(['id_proof', 'address_proof', 'pan', 'offer_letter', 'other']),
	title: z.string().trim().min(1, 'form.required').max(200, 'form.tooLong'),
	file: z.instanceof(File, { message: 'form.required' })
});
export type UploadForm = z.output<typeof uploadSchema>;

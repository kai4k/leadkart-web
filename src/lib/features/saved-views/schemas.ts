/**
 * Saved list views (Identity, `/v1/saved-views`: W3 lists plan 5 Task E3). Written by hand from the plan's contract
 * until E3 merges and the contract is regenerated; then these become the generated schemas (Go is the source of
 * truth for every name here). A view stores a list's URL filters, the member page filters the list's Go spec declares
 * (`PageKeys`: membership UUIDs only, never a typed name or phone: rule 10), its sort, layout and register columns.
 */
import { z } from 'zod';

const filterValue = z.union([z.string(), z.array(z.string())]);

/** The page-state keys a saved view may keep: members only (Go refuses any other, and any value not a UUID). */
export const SAVED_PAGE_KEYS = ['owner', 'team', 'requester', 'assignee'] as const;
export type SavedPageKey = (typeof SAVED_PAGE_KEYS)[number];

export const savedViewPayloadSchema = z.object({
	v: z.literal(1),
	url: z.record(z.string(), filterValue),
	page: z.partialRecord(z.enum(SAVED_PAGE_KEYS), filterValue),
	sort: z.string().optional(),
	layout: z.enum(['list', 'register']).optional(),
	columns: z.array(z.string()).optional()
});
export type SavedViewPayload = z.infer<typeof savedViewPayloadSchema>;

export const savedViewVisibilitySchema = z.enum(['private', 'team']);
export type SavedViewVisibility = z.infer<typeof savedViewVisibilitySchema>;

export const savedViewSchema = z.object({
	id: z.string().uuid(),
	list_key: z.string(),
	name: z.string(),
	visibility: savedViewVisibilitySchema,
	/** the creator's membership: only they may change or archive it */
	membership_id: z.string().uuid(),
	payload: savedViewPayloadSchema,
	/** the caller's default view of this list */
	is_default: z.boolean(),
	created_at: z.string(),
	updated_at: z.string()
});
export type SavedViewDto = z.infer<typeof savedViewSchema>;

export const savedViewListSchema = z.object({ items: z.array(savedViewSchema) });

export interface CreateSavedView {
	list_key: string;
	name: string;
	visibility: SavedViewVisibility;
	payload: SavedViewPayload;
}
export type UpdateSavedView = Partial<Pick<CreateSavedView, 'name' | 'visibility' | 'payload'>>;

/** The name dialog's form. */
export const saveViewFormSchema = z.object({
	name: z.string().trim().min(1, 'form.required').max(60, 'form.tooLong'),
	visibility: savedViewVisibilitySchema
});
export type SaveViewForm = z.infer<typeof saveViewFormSchema>;

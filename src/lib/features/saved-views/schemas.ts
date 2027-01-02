/** Saved list views (BFF §5bv): the stored payload, one view, and what a list hands in to be saved. */
import { z } from 'zod';
import type { ListLayout } from '#lib/components/data/index.ts';
import type { SavedKeys } from '#lib/components/data/list-config.ts';
import type { PageFilterValue } from '#lib/hooks/use-page-filters.svelte.ts';

const values = z.record(z.string(), z.array(z.string()));

/** Payload version 1: url and page values are string lists; page values are record ids only. */
export const savedViewPayloadSchema = z.object({
	v: z.literal(1),
	layout: z.enum(['list', 'register']),
	sort: z.string().optional(),
	url: values.optional(),
	page: values.optional(),
	columns: z.array(z.string()).optional()
});
export type SavedViewPayload = z.output<typeof savedViewPayloadSchema>;

export type SavedViewVisibility = 'private' | 'team';

export interface SavedView {
	id: string;
	name: string;
	visibility: SavedViewVisibility;
	/** the reader created it: the only one who may change it */
	mine: boolean;
	/** the reader's own default for this list */
	is_default: boolean;
	/** the owner is told about new rows that match */
	alerts: boolean;
	/** null: saved in a form this web cannot read, so it cannot be applied */
	payload: SavedViewPayload | null;
}

/** What one list lets a saved view keep (`ListConfig.saved`), and what it holds now. */
export interface ViewTarget {
	saved: SavedKeys;
	url: Readonly<Record<string, string | string[] | undefined>>;
	urlSchema: Readonly<Record<string, { type: string }>>;
	page: Readonly<Record<string, PageFilterValue | string | string[] | undefined>>;
	pageSchema: Readonly<Record<string, { type: string }>>;
	sort: string;
	defaultSort: string;
	layout: ListLayout;
	columns: readonly string[];
}

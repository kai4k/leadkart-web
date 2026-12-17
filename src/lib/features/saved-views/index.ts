/**
 * Saved list views (W3 lists spec §5): a person's named filters, sort and layout of one list, private or shared with
 * the team, one of them the default. Each app renders `SavedViewsMenu` into `ListToolbar`'s `views` slot.
 */
export {
	SAVED_PAGE_KEYS,
	savedViewSchema,
	type SavedPageKey,
	type SavedViewDto,
	type SavedViewPayload
} from './schemas';
export {
	toSavedPayload,
	savedViewGroups,
	type ListSnapshot,
	type SavedViewRow
} from './view-models';
export type { SavedViewLayout } from './service.svelte';

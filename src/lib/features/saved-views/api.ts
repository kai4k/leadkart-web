/**
 * Gateway for saved list views (`/v1/saved-views`, W3 lists plan 5 Task E3): a person's views of one list, their own
 * and those shared with the team. Archive, never delete (owner rule). A write answers the view (rule 11): `T | null`,
 * a create `201` with the view or `{ id }`.
 */
import { api, type CreatedId } from '#lib/api/client.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	savedViewListSchema,
	savedViewSchema,
	type CreateSavedView,
	type SavedViewDto,
	type UpdateSavedView
} from './schemas';

/** The caller's views of one list and the team's, live only (an archived view is gone from the list). */
export async function listSavedViews(
	listKey: string,
	opts: { signal?: AbortSignal } = {}
): Promise<SavedViewDto[]> {
	const page = await api.get('/v1/saved-views', savedViewListSchema, {
		query: { list: listKey },
		signal: opts.signal
	});
	return page.items;
}

export function createSavedView(body: CreateSavedView): Promise<SavedViewDto | CreatedId | null> {
	return api.createResource('/v1/saved-views', body, savedViewSchema);
}

export function updateSavedView(id: string, body: UpdateSavedView): Promise<SavedViewDto | null> {
	return api.patchResource(`/v1/saved-views/${seg(id)}`, body, savedViewSchema);
}

/** Archives the view (the creator's own only); it leaves every menu and is never deleted. */
export function archiveSavedView(id: string): Promise<SavedViewDto | null> {
	return api.postResource(`/v1/saved-views/${seg(id)}/archive`, undefined, savedViewSchema);
}

/** The caller's default view of a list (`null`: none, the list opens bare). */
export function chooseDefaultSavedView(listKey: string, viewId: string | null): Promise<void> {
	return api.put(`/v1/saved-views/defaults/${seg(listKey)}`, { view_id: viewId });
}

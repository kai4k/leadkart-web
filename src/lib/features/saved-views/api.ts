/** The saved-views gateway (`/v1/saved-views`, BFF §5bv). */
import { z } from 'zod';
import { api } from '#lib/api/bff-client.ts';
import { SavedViewCreatedDto, SavedViewListDto } from '#lib/api/generated/contract/saved-views.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	savedViewPayloadSchema,
	type SavedView,
	type SavedViewPayload,
	type SavedViewVisibility
} from './schemas';

/** A payload this web does not understand (a later version) applies nothing rather than failing the list. */
const payload = savedViewPayloadSchema.catch({ v: 1, layout: 'list' });

export async function listSavedViews(listKey: string): Promise<SavedView[]> {
	const query = { list_key: listKey };
	const { items } = await api.get('/v1/saved-views', SavedViewListDto, { query });
	return items.map((item) => ({ ...item, payload: payload.parse(item.payload) }));
}

export interface NewSavedView {
	list_key: string;
	name: string;
	visibility: SavedViewVisibility;
	payload: SavedViewPayload;
}

export const createSavedView = (body: NewSavedView) =>
	api.createResource('/v1/saved-views', body, SavedViewCreatedDto);

export type SavedViewChange = Partial<Pick<NewSavedView, 'name' | 'visibility' | 'payload'>> & {
	alerts?: boolean;
};

export const updateSavedView = (id: string, change: SavedViewChange) =>
	api.patchResource(`/v1/saved-views/${seg(id)}`, change, z.object({}).passthrough());

/** Removing a view archives it: nothing is deleted. */
export const archiveSavedView = (id: string) =>
	api.postResource(`/v1/saved-views/${seg(id)}/archivals`, undefined, z.object({}).passthrough());

export const chooseDefaultSavedView = (listKey: string, viewId: string | null) =>
	api.putResource(
		'/v1/saved-view-defaults',
		{ list_key: listKey, view_id: viewId },
		SavedViewListDto
	);

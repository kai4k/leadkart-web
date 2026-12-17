/**
 * A list config declared in another module, untyped, with an owner in its URL (review A-I3): the type refuses it where
 * `createListState` takes it (`list-config-person-keys.test.ts`).
 */
export const OWNER_IN_URL = {
	key: 'crm.leads',
	fields: [],
	url: { owner: { type: 'string', label: 'Owner' } as const },
	accept: {},
	sort: { options: [{ value: 'created:desc', label: 'Newest first' }] } as const
};

/** Gateway for the company's lead settings. */
import { api } from '#lib/api/bff-client.ts';
import { leadSettingsSchema, type SettingsBody } from './schemas';

const PATH = '/v1/crm/lead-settings';

export const getLeadSettings = (signal?: AbortSignal) =>
	api.get(PATH, leadSettingsSchema, { signal });

/** Writes the whole of the settings; answers as GET would, or null. */
export const setLeadSettings = (body: SettingsBody, commandId: string) =>
	api.putResource(PATH, body, leadSettingsSchema, { headers: { 'X-Command-Id': commandId } });

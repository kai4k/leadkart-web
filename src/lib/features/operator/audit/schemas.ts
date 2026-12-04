/**
 * The platform-access trail as Go writes it (leadkart-go ADR 0076 P4, `PlatformAccessDto` /
 * `ListPlatformAccessResponse`): one row per request a platform operator ran inside a company that is
 * not theirs, newest first, keyset-paginated. Go's generated schemas, unchanged.
 */
import type { z } from 'zod';
import {
	ListPlatformAccessResponse,
	PlatformAccessDto as GeneratedPlatformAccessDto
} from '#lib/api/generated/contract/platform.ts';

export const platformAccessSchema = GeneratedPlatformAccessDto;
export type PlatformAccessDto = z.output<typeof platformAccessSchema>;

export const listPlatformAccessResponseSchema = ListPlatformAccessResponse;

/** What Go filters the trail by here: a company (null for all) and `from` (inclusive) / `to` (exclusive), RFC 3339. */
export interface PlatformAccessFilters {
	tenant: string | null;
	from?: string;
	to?: string;
}

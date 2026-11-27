/** The posted field that carries the `TenantDto.version` a settings form was loaded at (the form and its action agree here). */
export const EXPECTED_VERSION_FIELD = 'expected_version';

/**
 * The posted field that carries what a settings form was loaded with (`tenantSectionValues`, as JSON): on a 409 the
 * action tells the person's edits from the fields they left alone by it, and keeps only the edits.
 */
export const LOADED_VALUES_FIELD = 'loaded_values';

/**
 * What a 409 `tenant_version_conflict` answer rebases the next save on: the company as the action re-read it, its
 * version and its values together (the merged form is drawn over these values, so its save is a choice made on
 * what is on screen, never a blind overwrite).
 */
export interface TenantRebase {
	version: number;
	values: object;
}

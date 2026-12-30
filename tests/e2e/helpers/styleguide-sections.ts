import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The design-system catalogue's sections (`/styleguide`), read from the `CatalogueSection` uses of its files: each is
 * a `<section aria-labelledby="<name>-heading">`, so a section added there is shot and scanned without listing it.
 */
const DIR = join(import.meta.dirname, '../../../src/routes/(dev)/styleguide');

export const CATALOGUE_SECTIONS: readonly string[] = readdirSync(DIR)
	.filter((file) => file.endsWith('.svelte'))
	.flatMap((file) => [
		...readFileSync(join(DIR, file), 'utf8').matchAll(/<CatalogueSection\s[^>]*?\bid="([^"]+)"/g)
	])
	.map((m) => m[1]!);

if (CATALOGUE_SECTIONS.length === 0) throw new Error(`no CatalogueSection found under ${DIR}`);

/** The selector of one section. */
export const catalogueSection = (name: string): string =>
	`section[aria-labelledby="${name}-heading"]`;

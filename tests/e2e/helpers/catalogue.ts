/**
 * The design-system catalogue's sections (`/styleguide`): the ONE list the visual and the a11y specs read.
 * Each is a `<section aria-labelledby="<name>-heading">` rendered by `CatalogueSection`; a unit test keeps this
 * list equal to the sections the styleguide declares, so a section added there fails here until it is listed.
 */
export const CATALOGUE_SECTIONS = [
	'buttons',
	'icon',
	'cards',
	'alerts',
	'badges',
	'progress',
	'navigation',
	'controls',
	'fields',
	'overlays',
	'patterns',
	'legal',
	'foundations'
] as const;

export type CatalogueSectionName = (typeof CATALOGUE_SECTIONS)[number];

/** The selector of one section. */
export const catalogueSection = (name: CatalogueSectionName): string =>
	`section[aria-labelledby="${name}-heading"]`;

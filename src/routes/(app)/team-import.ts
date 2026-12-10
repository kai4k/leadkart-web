/**
 * The team import's two lazy loads, shared by its two pages (a company's own Team, `/settings/users/import`, and LeadKart
 * staff in a company's scope, `/operator/scope/members/import`). Composed here, in the routes, because the users feature
 * and the import wizard do not import each other: the page (`TeamImport`, the team kind) and the wizard it mounts are
 * each a lazy entry of the import area (`scripts/size/areas.mjs`), fetched as the page opens.
 */
export const teamImportPage = () =>
	import('#lib/features/users/import-app.ts').then((m) => ({ default: m.TeamImport }));

export const importWizard = () =>
	import('#lib/features/imports/app.ts').then((m) => ({ default: m.ImportWizard }));

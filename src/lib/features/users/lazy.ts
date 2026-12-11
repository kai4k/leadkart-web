/**
 * The team import page as its two routes fetch it (`LazyPage`): the page (`TeamImport`, the team kind) and the wizard
 * it mounts arrive in one lazy step, both fetched as the page opens, so the page mounts with the wizard in the module
 * cache. The route hands the wizard's loader (`imports/lazy.ts`): a route may load another feature's lazy entry, a
 * feature may not.
 */
export const loadTeamImport = (wizard: () => Promise<unknown>) =>
	Promise.all([import('./import-app.ts'), wizard()]).then(([m]) => ({ default: m.TeamImport }));

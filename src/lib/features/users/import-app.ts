/**
 * The team import page (`TeamImport`: the page and the team kind), a lazy entry of the import area (`scripts/size/areas.mjs`):
 * only the two import routes load it (`src/routes/(app)/team-import.ts`, which also loads the wizard it mounts), so
 * neither Team's chunks, Companies' nor the shared ones carry the kind.
 */
export { default as TeamImport } from './components/TeamImport.svelte';

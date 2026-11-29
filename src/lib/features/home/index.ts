/**
 * Home feature barrel: Home per role (the owner's campus, the office's control room, the field rep's route, accounts,
 * and the staff Home). Data: `GET /v1/home/summary` (generated Go types) for the four role Homes, `GET /v1/platform/stats`
 * for the staff Home.
 */
export { default as HomeScreen } from './components/HomeScreen.svelte';

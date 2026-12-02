/**
 * The staff Home's card, loaded on its own: it reads the operator feature (`GET /platform/stats`), which no other Home
 * loads, so the role Homes' chunk does not carry that app.
 */
export const loadPlatformHome = () => import('./components/PlatformHome.svelte');

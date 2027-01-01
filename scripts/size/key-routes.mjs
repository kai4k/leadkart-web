/**
 * The key routes of the size policy (docs/performance/size-budget-policy.md): the first-load cap
 * (`npm run size:critical`) measures each one's critical path, and Lighthouse (tests/lighthouse/lighthouse.spec.ts) loads
 * each one. `path` is the URL, `id` Kit's route id (its folder under src/routes, as in Kit's server manifest), and
 * `signedIn` whether the page needs a session. `size:critical` fails when a path no longer matches its route.
 * @type {ReadonlyArray<{ path: string, id: string, signedIn: boolean }>}
 */
export const KEY_ROUTES = [
	{ path: '/signin', id: '/(auth)/signin', signedIn: false },
	{ path: '/home', id: '/(app)/home', signedIn: true },
	{ path: '/leads/all', id: '/(app)/leads/[view=leadview]/[[id=uuid]]', signedIn: true }
];

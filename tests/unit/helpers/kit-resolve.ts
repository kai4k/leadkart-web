/**
 * `resolve` of `$app/paths` as Kit fills it: the route's `[param]` / `[param=matcher]` / `[[param=matcher]]` segments
 * take their values (one with none is left out) and the `(group)` is dropped. The vitest stub keeps the template,
 * which is right for a test that only needs a link to exist; a test that checks WHERE it goes mocks `$app/paths`
 * with this: `vi.mock('$app/paths', async () => ({ resolve: (await import('../helpers/kit-resolve.ts')).fillRoute }))`.
 */
export function fillRoute(route: string, params: Record<string, string | undefined> = {}): string {
	return route
		.replace('/(app)', '')
		.replace(/\/\[\[?(\w+)(?:=\w+)?\]\]?/g, (_m, key: string) =>
			params[key] ? `/${params[key]}` : ''
		);
}

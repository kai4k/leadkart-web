import type { Reporter, TestCase, TestResult } from '@playwright/test/reporter';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { SCANNED } from '../e2e/helpers/axe';

/**
 * The route coverage gate of the a11y suite: every page of the build was scanned by at least one of its tests.
 * It is a reporter over the merged blob reports (`npm run test:a11y:coverage`), so it sees every shard at once.
 * The routes and their matchers are the build's own manifest; no list is kept here.
 */
type Route = {
	id: string;
	pattern: RegExp;
	params: { matcher?: string; optional: boolean }[];
	page: unknown;
};
/** A matcher as `defineParams` builds it: a Standard Schema. */
type Matchers = Record<string, { '~standard': { validate(value: string): { issues?: unknown } } }>;

/**
 * A page with no markup of its own (no `+page.svelte`, or one that is only a comment: its load redirects) has nothing
 * to scan.
 */
function hasMarkup(id: string): boolean {
	const file = join('src/routes', id, '+page.svelte');
	if (!existsSync(file)) return false;
	const source = readFileSync(file, 'utf8');
	return source.replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>/g, '').trim() !== '';
}

export default class RouteCoverage implements Reporter {
	private readonly scanned = new Set<string>();

	// this reporter's own output is the gate's: Playwright adds no other one, and its errors are printed
	printsToStdio(): boolean {
		return true;
	}

	onTestEnd(_test: TestCase, result: TestResult): void {
		for (const { type, description } of result.annotations) {
			if (type === SCANNED && description) this.scanned.add(description);
		}
	}

	async onEnd(): Promise<void> {
		const { manifest } = await import(pathToFileURL('build/server/manifest.js').href);
		const routes: Route[] = manifest.routes;
		const matchers: Matchers = await manifest.matchers();
		const matches = (route: Route, path: string): boolean => {
			const values = route.pattern.exec(path);
			return (
				values !== null &&
				route.params.every((param, i) => {
					const value = values[i + 1];
					if (value === undefined) return param.optional;
					return !param.matcher || !matchers[param.matcher]['~standard'].validate(value).issues;
				})
			);
		};
		// The manifest is in the router's priority order: the first match is the page that answered.
		const hit = new Set([...this.scanned].map((path) => routes.find((r) => matches(r, path))?.id));
		const missed = routes.filter((r) => r.page && !hit.has(r.id) && hasMarkup(r.id));
		if (missed.length === 0) return;
		const message = `Routes no a11y test scanned:\n${missed.map((r) => `  ${r.id}`).join('\n')}`;
		// `merge-reports` ignores a returned status and prints nothing for a thrown error: print, then throw to exit 1
		console.error(`\n${message}`);
		throw new Error(message);
	}
}

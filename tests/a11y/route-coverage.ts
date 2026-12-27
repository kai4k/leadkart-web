import type { Reporter, TestCase, TestResult } from '@playwright/test/reporter';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { SCANNED } from '../e2e/helpers/axe';

/**
 * The route coverage gate of the a11y suite: every page of the build was scanned by at least one of its tests.
 * It is a reporter over the merged blob reports (`npm run test:a11y:coverage`), so it sees every shard at once.
 * The routes are the build's own manifest, and a scan names the route whose page was on screen; no list is kept here.
 */
type Route = { id: string; page: unknown };

/**
 * A page with no markup of its own (no `+page.svelte`, or one that is only a comment: its load redirects) has nothing
 * to scan.
 */
function hasMarkup(id: string): boolean {
	const dir = join('src/routes', id);
	// `+page@….svelte` is the same page in another layout
	const file = readdirSync(dir).find((name) => /^\+page(@.*)?\.svelte$/.test(name));
	if (!file) return false;
	const source = readFileSync(join(dir, file), 'utf8');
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
		const missed = routes.filter((r) => r.page && !this.scanned.has(r.id) && hasMarkup(r.id));
		if (missed.length === 0) return;
		const message = `Routes no a11y test scanned:\n${missed.map((r) => `  ${r.id}`).join('\n')}`;
		// `merge-reports` ignores a returned status and prints nothing for a thrown error: print, then throw to exit 1
		console.error(`\n${message}`);
		throw new Error(message);
	}
}

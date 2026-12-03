import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * A components barrel (`src/lib/components/<group>/index.ts`) is read by the shell and by nearly every app, and a
 * Svelte component module is never tree-shaken (it registers its events when it loads), so every component a barrel
 * carries loads wherever the barrel is read: in the chunks every app shares (`.size-limit.mjs`, `shared`). A piece that
 * one app renders, or only the catalogue, is imported by its own file and is not in the barrel; its file still lives in
 * `lib/components` (a second app imports it the same way, or puts it back in the barrel with this list shrinking).
 */
const BY_FILE: Readonly<Record<string, { file: string; reader: string }>> = {
	'ui:Slider': { file: 'ui/slider/Slider.svelte', reader: 'the catalogue only' },
	'ui:Accordion': { file: 'ui/accordion/accordion.svelte', reader: 'the catalogue only' },
	'ui:AvatarGroup': { file: 'ui/avatar/avatar-group.svelte', reader: 'the catalogue only' },
	'ui:Breadcrumb': { file: 'ui/breadcrumb/breadcrumb.svelte', reader: 'the catalogue only' },
	'ui:Breadcrumbs': { file: 'ui/breadcrumb/breadcrumb.svelte', reader: 'the catalogue only' },
	'form:FileDropZone': { file: 'form/FileDropZone.svelte', reader: 'the catalogue only' },
	'data:IdentityCell': {
		file: 'data/IdentityCell.svelte',
		reader: 'the catalogue and table bench'
	},
	'data:WidgetGrid': { file: 'data/WidgetGrid.svelte', reader: 'Home' },
	'data:MoneyCell': { file: 'data/MoneyCell.svelte', reader: 'Reports (the targets grid)' },
	'data:RowActionsMenu': { file: 'data/RowActionsMenu.svelte', reader: 'Stock (batches)' }
};

/** The value names a barrel exports: `export { a, default as B }`, `export * as C`, `export { D } from`. */
export function exportedNames(source: string): Set<string> {
	const names = new Set<string>();
	for (const m of source.matchAll(/export\s+\*\s+as\s+(\w+)/g)) names.add(m[1]!);
	for (const m of source.matchAll(/export\s+(type\s+)?\{([^}]*)\}/g)) {
		if (m[1]) continue;
		for (const part of m[2]!.split(',')) {
			const p = part.trim();
			if (!p || p.startsWith('type ')) continue;
			const [name, alias] = p.split(/\s+as\s+/);
			names.add((alias ?? name)!.trim());
		}
	}
	return names;
}

describe('a components barrel carries no piece one reader renders', () => {
	it('reads named, aliased and namespace exports, not type exports', () => {
		const names = exportedNames(
			"export { default as A, b } from './a';\nexport * as C from './c';\nexport type { D } from './d';\nexport { type E, F } from './e';"
		);
		expect([...names].sort()).toEqual(['A', 'C', 'F', 'b']);
	});

	it.each(Object.entries(BY_FILE))('%s is imported by its file (%o)', (key, { file }) => {
		const [group, name] = key.split(':') as [string, string];
		const barrel = readFileSync(`src/lib/components/${group}/index.ts`, 'utf8');
		expect(exportedNames(barrel).has(name)).toBe(false);
		expect(existsSync(`src/lib/components/${file}`)).toBe(true);
	});
});

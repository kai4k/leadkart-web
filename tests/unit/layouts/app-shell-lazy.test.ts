/**
 * The shell's overlays opened from the account menu (Look and feel, Contact support) load through `LazyComponent`
 * (review prodweb-A-rest I4): a chunk that fails to arrive says so in the shared toast and the owner closes what it
 * opened, so its menu entry works again. No hand-rolled `import()` into a `$state` component.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync('src/lib/layouts/AppShell.svelte', 'utf8');

describe('AppShell lazy overlays', () => {
	it('no component is lazy-loaded by hand', () => {
		expect(source).not.toMatch(/\$state<Component/);
		expect(source).not.toMatch(/\$effect\(\(\) => \{\s*if \(!shellContext\.\w+Open/);
	});

	it('Look and feel and the support sheet are LazyComponents that close on a failed chunk', () => {
		for (const [file, open, setter] of [
			['./LookAndFeel.svelte', 'lookAndFeelOpen', 'setLookAndFeelOpen'],
			['#lib/components/feedback/SupportSheet.svelte', 'supportOpen', 'setSupportOpen']
		] as const) {
			const escaped = file.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
			const loader = new RegExp(`const (\\w+) = \\(\\) => import\\('${escaped}'\\);`).exec(
				source
			)?.[1];
			expect(loader, file).toBeTruthy();
			const block = new RegExp(
				`<LazyComponent\\s+load=\\{${loader}\\}\\s+when=\\{shellContext\\.${open}\\}\\s+onerror=\\{\\(\\) => shellContext\\.${setter}\\(false\\)\\}`
			);
			expect(source, file).toMatch(block);
		}
	});
});

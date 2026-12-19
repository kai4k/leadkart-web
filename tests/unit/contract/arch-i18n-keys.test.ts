/**
 * Self-test of scripts/arch/check-i18n-keys.mjs: a key the code uses must exist in en.json; dynamic
 * keys only through the registry (every expansion checked); the real repo passes.
 */
import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import {
	checkI18nKeys,
	listKeysOf,
	REGISTRY,
	stripComments
} from '../../../scripts/arch/check-i18n-keys.mjs';

const en = { common: { save: 'Save', close: 'Close' }, nav: { items: { team: 'Team' } } };
const read = () => '';
const run = (files: Record<string, string>, registry = REGISTRY) =>
	checkI18nKeys({ files: new Map(Object.entries(files)), en, read, registry }).problems;

describe('check-i18n-keys', () => {
	it('passes a literal call whose key exists', () => {
		expect(run({ 'a.svelte': `<p>{$_('common.save')}</p>` })).toEqual([]);
	});

	it('fails a literal call whose key is missing (a typo)', () => {
		const p = run({ 'a.svelte': `<p>{$_('common.sav')}</p>` });
		expect(p).toHaveLength(1);
		expect(p[0]).toContain('missing key "common.sav"');
	});

	it('fails a key-shaped string in a config table whose key is missing', () => {
		const p = run({ 'config.ts': `export const T = { labelKey: 'nav.items.teem' };` });
		expect(p[0]).toContain('missing key "nav.items.teem"');
	});

	it('does not read a key from a comment', () => {
		expect(run({ 'a.ts': `// $_('common.nope') and 'common.nope'\n/* 'common.nope' */` })).toEqual(
			[]
		);
		expect(stripComments("x = 'https://a.b'; // c")).toContain('https://a.b');
	});

	it('passes a registered dynamic prefix when every expansion exists', () => {
		const registry = [{ template: 'nav.items.${}', expand: () => ['nav.items.team'] }];
		expect(run({ 'n.svelte': '{$_(`nav.items.${item.key}`)}' }, registry)).toEqual([]);
	});

	it('fails a registered dynamic prefix when one expansion is missing', () => {
		const registry = [
			{ template: 'nav.items.${}', expand: () => ['nav.items.team', 'nav.items.gone'] }
		];
		const p = run({ 'n.svelte': '{$_(`nav.items.${item.key}`)}' }, registry);
		expect(p).toHaveLength(1);
		expect(p[0]).toContain('nav.items.gone');
	});

	it('fails a registry entry that enumerates nothing (its source table moved)', () => {
		const registry = [{ template: 'nav.items.${}', expand: () => [] }];
		expect(run({ 'n.svelte': '{$_(`nav.items.${item.key}`)}' }, registry)[0]).toContain(
			'enumerated no keys'
		);
	});

	it('fails an unregistered template-literal key', () => {
		const p = run({ 'n.svelte': '{$_(`common.${name}`)}' });
		expect(p).toHaveLength(1);
		expect(p[0]).toContain('not in the registry');
	});

	it('ignores a template that does not start in an en.json namespace', () => {
		expect(run({ 'c.ts': 'throw new Error(`config.${key} read`)' })).toEqual([]);
	});

	it('fails a namespace prefix used as a message (it renders as the literal key)', () => {
		const p = run({ 'a.svelte': `<p>{$_('nav.items')}</p>` });
		expect(p).toHaveLength(1);
		expect(p[0]).toContain('is a namespace, not a message');
		expect(run({ 'config.ts': `const T = { labelKey: 'common' };` })).toEqual([]);
	});

	it("fails a key built by concatenation ('ns.' + k): the gate cannot see it", () => {
		const p = run({ 'a.ts': `const k = 'nav.items.' + name;` });
		expect(p).toHaveLength(1);
		expect(p[0]).toContain('builds a key the gate cannot see');
		expect(run({ 'a.ts': `const s = 'plain text ' + name;` })).toEqual([]);
	});

	it('fails when a registry entry`s own cross-check disagrees (an entry the extraction missed)', () => {
		const registry = [
			{
				template: 'nav.items.${}',
				expand: () => ['nav.items.team'],
				verify: () => 'registry nav.items.*: extracted 1 entries but the table has 2 href: lines'
			}
		];
		const p = run({ 'n.svelte': '{$_(`nav.items.${item.key}`)}' }, registry as never);
		expect(p.some((x) => x.includes('table has 2 href'))).toBe(true);
	});

	it('the real nav registry entry cross-checks its extraction against the href count', () => {
		const entry = REGISTRY.find((r) => r.template === 'nav.items.${}') as {
			verify?: unknown;
		};
		expect(typeof entry.verify).toBe('function');
	});

	it('reports unused keys without failing', () => {
		const r = checkI18nKeys({ files: new Map(), en, read });
		expect(r.problems).toEqual([]);
		expect(r.unused).toContain('common.close');
	});
});

describe('the real repository', () => {
	it('every key used in code exists in en.json', () => {
		const out = execFileSync(process.execPath, ['scripts/arch/check-i18n-keys.mjs'], {
			encoding: 'utf8'
		});
		expect(out).toContain('✓ check-i18n-keys');
	});
});

describe('check-i18n-keys: the list keys of the contract are not message keys', () => {
	const enOrders = { ...en, orders: { title: 'Orders' } };
	const withKeys = (files: Record<string, string>, listKeys: Set<string>) =>
		checkI18nKeys({ files: new Map(Object.entries(files)), en: enOrders, read, listKeys }).problems;
	const CONFIG = (key: string) => ({ 'list-config.ts': `export const L = { key: '${key}' };` });

	it('reads exactly the x-list-key values of the spec', () => {
		const yaml = `paths:\n  /a:\n    get:\n      x-list-key: orders.receipts\n  /b:\n    get:\n      x-list-key: purchase.supplier_payments\n      description: x-list-key mentioned in prose\n`;
		expect([...listKeysOf(yaml)].sort()).toEqual(['orders.receipts', 'purchase.supplier_payments']);
	});

	it('reads the web-only lists the contract declares, and nothing else from that line', () => {
		const yaml = `x-web-only-lists: [targets.targets, notifications.inbox]\npaths:\n  /a:\n    get:\n      x-list-key: orders.receipts\n`;
		expect([...listKeysOf(yaml)].sort()).toEqual([
			'notifications.inbox',
			'orders.receipts',
			'targets.targets'
		]);
	});

	it('does not flag a Go list key', () => {
		expect(withKeys(CONFIG('orders.receipts'), new Set(['orders.receipts']))).toEqual([]);
	});

	it('still flags a near miss of a list key', () => {
		const p = withKeys(CONFIG('orders.receiptz'), new Set(['orders.receipts']));
		expect(p[0]).toContain('missing key "orders.receiptz"');
	});

	it('still flags a real missing message key', () => {
		const p = withKeys({ 'a.svelte': `{$_('orders.nope')}` }, new Set(['orders.receipts']));
		expect(p[0]).toContain('missing key "orders.nope"');
	});

	it('fails loudly when the spec has no list keys', () => {
		expect(() => listKeysOf('paths: {}')).toThrow(/x-list-key/);
	});
});

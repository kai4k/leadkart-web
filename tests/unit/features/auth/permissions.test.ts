/**
 * `P` (the web's permission names) is checked against the catalogue list, and the
 * catalogue list against Go's own file at the commit pinned in SOURCE.json — the
 * same `git show` mechanism `npm run openapi:check` uses. Without a Go checkout the
 * Go comparison is skipped with a notice (the P-vs-list tests always run).
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import SOURCE from '#lib/api/generated/SOURCE.json';
import {
	ACTION,
	isBlockedInTenantContext,
	P,
	SCOPE_IGNORED_MODULES,
	SCOPE_WRITABLE_MODULES
} from '#lib/features/auth/permissions.ts';
import {
	ADMIN_TIER_ONLY,
	PERMISSION_CATALOGUE,
	PLATFORM_MANAGED_ROLE,
	PLATFORM_RESERVED,
	requestablePermissions,
	unchangeablePermissions
} from '#lib/features/roles/permissions-catalogue.ts';

const GO_FILE = 'internal/identity/domain/permission/permission.go';
const goDir = resolve(process.env.LEADKART_GO_DIR ?? '../leadkart-go');

/** Go's permission names at the pinned commit, or null when there is no checkout / commit. */
function goCatalogue(): string[] | null {
	if (!existsSync(join(goDir, '.git'))) return null;
	const r = spawnSync('git', ['-C', goDir, 'show', `${SOURCE.commit}:${GO_FILE}`], {
		encoding: 'utf8',
		shell: false,
		maxBuffer: 16 * 1024 * 1024
	});
	if (r.status !== 0) {
		throw new Error(`cannot read ${GO_FILE} at ${SOURCE.commit}: ${r.stderr.trim()}`);
	}
	// Values of the IdentityPermissions literal: `    TenantsView: "platform.tenants.view",`, one per line, or a
	// group on one line: `Credit: ordersCreditPermissions{Manage: "orders.credit.manage", Override: "..."},`
	const names = r.stdout
		.split('\n')
		.filter((line) => !line.trim().startsWith('//'))
		.flatMap((line) =>
			[...line.matchAll(/\b[A-Za-z]+:\s+"([a-z_]+(?:\.[a-z_]+)+)"/g)].map((m) => m[1]!)
		);
	return names;
}

const names = PERMISSION_CATALOGUE.map((e) => e.name);

describe('P', () => {
	it('has only names that are in the catalogue list', () => {
		const known = new Set(names);
		const missing = Object.entries(P).filter(([, name]) => !known.has(name));
		expect(missing).toEqual([]);
	});

	it('has no duplicate names', () => {
		const values = Object.values(P);
		expect(new Set(values).size).toBe(values.length);
	});

	it('does not carry tenant.admin: the web never authorises on it', () => {
		expect(Object.values(P)).not.toContain('tenant.admin');
	});
});

describe('catalogue list', () => {
	it('has no duplicates', () => {
		expect(new Set(names).size).toBe(names.length);
	});

	const go = goCatalogue();
	if (go === null) {
		console.warn(
			`[permissions.test] skipped: no leadkart-go checkout at ${goDir} (set LEADKART_GO_DIR)`
		);
	}
	it.skipIf(go === null)('equals Go catalogue at the pinned commit', () => {
		expect(go!.length).toBeGreaterThan(40); // the parse found the literal
		expect([...names].sort()).toEqual([...go!].sort());
		// the workbook importer (ADR 0081): "Complete your data" and the three import permissions its inbox gates on
		for (const name of [
			'home.data_completeness.view',
			'purchase.suppliers.import',
			'inventory.catalog.import',
			'crm.customers.import',
			'orders.customers.import',
			'crm.leads.import'
		]) {
			expect(go, name).toContain(name);
			expect(names, name).toContain(name);
		}
	});
});

describe("PLATFORM_RESERVED (Go's platformReserved)", () => {
	it('holds only catalogue names, tenant.admin among them', () => {
		for (const name of PLATFORM_RESERVED) expect(names, name).toContain(name);
		expect(PLATFORM_RESERVED.has('tenant.admin')).toBe(true);
	});

	it.skipIf(!existsSync(join(goDir, '.git')))(
		'has as many names as Go lists at the pinned commit',
		() => {
			const r = spawnSync(
				'git',
				[
					'-C',
					goDir,
					'show',
					`${SOURCE.commit}:internal/identity/domain/permission/implication.go`
				],
				{ encoding: 'utf8', shell: false }
			);
			expect(r.status).toBe(0);
			const from = r.stdout.indexOf('names := []string{');
			const block = r.stdout.slice(from, r.stdout.indexOf('}', from));
			// one `p.Group.Name` per reserved permission
			const listed = block.split('p.').length - 1;
			expect(listed).toBeGreaterThan(10);
			expect(PLATFORM_RESERVED.size).toBe(listed);
		}
	);

	it('a permission request can be for anything else, and for nothing reserved', () => {
		const offered = requestablePermissions().map((e) => e.name);
		expect(offered).toContain('crm.leads.assign');
		expect(offered).toContain('identity.users.create');
		for (const name of PLATFORM_RESERVED) expect(offered).not.toContain(name);
		expect(offered.length).toBe(names.length - PLATFORM_RESERVED.size - PLATFORM_MANAGED_ROLE.size);
		// owner ruling 2026-11-25: a company can neither ask for nor be given the role-management names
		for (const name of [
			'identity.roles.create',
			'identity.roles.update',
			'identity.roles.manage'
		]) {
			expect(offered, name).not.toContain(name);
			expect(PLATFORM_MANAGED_ROLE.has(name), name).toBe(true);
		}
		expect(offered).toContain('identity.roles.assign');
		expect(offered).toContain('identity.roles.view');
		// the examples the forms used to show are not permissions at all
		expect(names).not.toContain('crm.leads.reassign');
		expect(names).not.toContain('crm.leads.delete');
	});
});

describe('unchangeablePermissions (Go refuses a changed name the caller does not hold)', () => {
	const reasons = { reserved: 'reserved', notHeld: 'not held' };

	it('a name the caller holds is never refused; an unheld one says why', () => {
		const held = new Set(['crm.leads.read', 'tenant.admin']);
		const refused = unchangeablePermissions((n) => held.has(n), reasons);
		expect(refused['crm.leads.read']).toBeUndefined();
		expect(refused['tenant.admin']).toBeUndefined();
		expect(refused['crm.leads.assign']).toBe('not held');
		expect(refused['platform.tenants.manage']).toBe('reserved');
		expect(refused['identity.tenants.suspend']).toBe('reserved');
	});

	it('a caller who holds everything (a super user) is refused nothing', () => {
		expect(unchangeablePermissions(() => true, reasons)).toEqual({});
	});
});

describe('ACTION', () => {
	it('carries only names that exist in P', () => {
		const known = new Set<string>(Object.values(P));
		for (const [action, list] of Object.entries(ACTION)) {
			for (const name of list) expect(known.has(name), `${action}: ${name}`).toBe(true);
		}
	});

	it('is any-of identity.* plus the platform.* equivalent Go accepts for the same route', () => {
		expect(ACTION.userCreate).toEqual([
			'identity.users.create',
			'platform.users.create',
			'platform.users.manage'
		]);
		expect(ACTION.userDeactivate).toEqual(['identity.users.deactivate', 'platform.users.manage']);
		expect(ACTION.roleAssign).toEqual(['identity.roles.assign', 'platform.roles.manage']);
		expect(ACTION.roleDelete).toEqual(['identity.roles.manage', 'platform.roles.manage']);
		expect(ACTION.requestSubmit).toEqual(['identity.meta.request_permission_elevation']);
	});

	it('never names tenant.admin', () => {
		for (const list of Object.values(ACTION)) expect(list).not.toContain('tenant.admin');
	});
});

describe("ACTION's operator twins against Go's platformEquivalents (implication.go)", () => {
	it('an operator who may view a company reads its commerce policy and what its data misses (Go C5-2, Task 12)', () => {
		expect(ACTION.companySettingsRead).toEqual([
			'company_settings.read',
			'platform.tenants.view',
			'platform.tenants.manage'
		]);
		expect(ACTION.dataCompletenessView).toEqual([
			'home.data_completeness.view',
			'platform.tenants.view',
			'platform.tenants.manage'
		]);
	});

	it('in an operator scope the company names are subtracted and the platform twins decide', () => {
		// a non-super operator's own grant never counts in another company; the twin is not blocked
		for (const list of [ACTION.companySettingsRead, ACTION.dataCompletenessView]) {
			expect(isBlockedInTenantContext(list[0]!)).toBe(true);
			for (const twin of list.slice(1)) expect(isBlockedInTenantContext(twin), twin).toBe(false);
		}
	});

	/** Go's `IdentityPermissions` literal: each name by its field path (`CompanySettings.Read`). */
	function goNamesByPath(source: string): Map<string, string> {
		const from = source.indexOf('var IdentityPermissions = struct');
		const body = source.slice(source.indexOf('}{', from) + 2);
		const byPath = new Map<string, string>();
		const path: string[] = [];
		// a group opens (`Name: type{`), a name is set (`Name: "a.b"`), a group closes (`}`)
		for (const m of body.matchAll(/(\w+):\s*\w*\{|(\w+):\s*"([a-z_.]+)"|\}/g)) {
			if (m[1]) path.push(m[1]);
			else if (m[2]) byPath.set([...path, m[2]].join('.'), m[3]!);
			else if (path.length === 0) break;
			else path.pop();
		}
		return byPath;
	}

	/** Go's `platformEquivalents`: each tenant-plane name and the platform names that satisfy it. */
	function goEquivalents(source: string, names: Map<string, string>): Map<string, string[]> {
		const from = source.indexOf('var platformEquivalents');
		const block = source.slice(from, source.indexOf('return m', from));
		const name = (ref: string) => {
			const found = names.get(ref.replace(/^p\./, ''));
			if (!found) throw new Error(`unknown permission ${ref}`);
			return found;
		};
		const refs = (list: string) =>
			list
				.split(',')
				.map((r) => r.trim())
				.filter(Boolean)
				.map(name);
		const out = new Map<string, string[]>();
		for (const m of block.matchAll(/^\s*(p\.[\w.]+):\s*\{([^}]*)\}/gm))
			out.set(name(m[1]!), refs(m[2]!));
		for (const m of block.matchAll(
			/range \[\]string\{([^}]*)\}\s*\{\s*m\[n\] = \[\]string\{([^}]*)\}/g
		))
			for (const n of refs(m[1]!)) out.set(n, refs(m[2]!));
		return out;
	}

	it.skipIf(!existsSync(join(goDir, '.git')))(
		"every ACTION's platform names are exactly Go's equivalents of its company names",
		() => {
			const read = (file: string) => {
				const r = spawnSync('git', ['-C', goDir, 'show', `${SOURCE.commit}:${file}`], {
					encoding: 'utf8',
					shell: false,
					maxBuffer: 16 * 1024 * 1024
				});
				expect(r.status, file).toBe(0);
				return r.stdout;
			};
			const names = goNamesByPath(read(GO_FILE));
			expect(names.get('CompanySettings.Read')).toBe('company_settings.read');
			expect(names.get('Home.DataCompleteness.View')).toBe('home.data_completeness.view');
			const equivalents = goEquivalents(
				read('internal/identity/domain/permission/implication.go'),
				names
			);
			expect(equivalents.get('company_settings.read')).toEqual([
				'platform.tenants.view',
				'platform.tenants.manage'
			]);
			expect(equivalents.get('identity.users.update')).toEqual(['platform.users.manage']);

			for (const [action, list] of Object.entries(ACTION)) {
				const own = list.filter((n) => !n.startsWith('platform.'));
				const twins = list.filter((n) => n.startsWith('platform.'));
				// a platform-only action (staff reactivation, ownership) is its own gate
				if (own.length === 0) continue;
				const go = [...new Set(own.flatMap((n) => equivalents.get(n) ?? []))];
				expect([...twins].sort(), action).toEqual(go.sort());
			}
		}
	);
});

describe('the bulk import permission (Go: identity.users.import, plan 2026-12-07)', () => {
	it('ACTION.userImport is the route gate: the company name plus the operator equivalents', () => {
		expect(P.identityUsersImport).toBe('identity.users.import');
		expect(ACTION.userImport).toEqual([
			'identity.users.import',
			'platform.users.create',
			'platform.users.manage'
		]);
	});

	it("ADMIN_TIER_ONLY is Go's adminTierOnly: it adds members, so the Administrator tier holds it", () => {
		expect([...ADMIN_TIER_ONLY].sort()).toEqual(
			[
				'identity.users.create',
				'identity.users.import',
				'company_settings.manage',
				'company_settings.tax.manage',
				// the workbook importer (ADR 0081)
				'purchase.suppliers.import',
				'inventory.catalog.import',
				'crm.customers.import',
				'orders.customers.import',
				'crm.leads.import'
			].sort()
		);
	});
});

describe("isBlockedInTenantContext against Go's scope rule (authn/scope_policy.go, tenant_scope.go)", () => {
	const moduleOf = (name: string) => name.split('.')[0] ?? '';
	const tenantPlane = names.filter(
		(name) =>
			!SCOPE_WRITABLE_MODULES.has(moduleOf(name)) && !SCOPE_IGNORED_MODULES.has(moduleOf(name))
	);

	it('every tenant-plane name is read-only under X-Tenant-Id: a write is blocked, even for a super user', () => {
		expect(tenantPlane).toContain('purchase.suppliers.import');
		expect(tenantPlane).toContain('company_settings.manage');
		for (const name of tenantPlane) {
			const read = /\.(read|read_all|view)$/.test(name);
			expect(isBlockedInTenantContext(name, true), name).toBe(!read);
			// a non-super operator holds no tenant-plane name in another company (only platform equivalents count)
			expect(isBlockedInTenantContext(name), name).toBe(true);
		}
	});

	const show = (args: string[]) =>
		spawnSync('git', ['-C', goDir, ...args], { encoding: 'utf8', shell: false });

	it.skipIf(!existsSync(join(goDir, '.git')))(
		"SCOPE_IGNORED_MODULES are Go's ignored route groups that are permission modules",
		() => {
			const r = show(['show', `${SOURCE.commit}:internal/identity/ports/authn/scope_policy.go`]);
			expect(r.status).toBe(0);
			// whole groups only (`ignore("/api/v1/platform/")`); a single route names its method
			const groups = [...r.stdout.matchAll(/ignore\("\/api\/v1\/([a-z_-]+)/g)].map((m) => m[1]!);
			expect(groups).toContain('platform');
			const modules = new Set(names.map(moduleOf));
			expect(new Set(groups.filter((g) => modules.has(g)))).toEqual(SCOPE_IGNORED_MODULES);
		}
	);

	it.skipIf(!existsSync(join(goDir, '.git')))(
		'SCOPE_WRITABLE_MODULES are the modules whose routes Go marks TenantScopeWritable',
		() => {
			const r = show([
				'grep',
				'-l',
				'TenantScopeWritable',
				SOURCE.commit,
				'--',
				'internal',
				':!*_test.go',
				':!internal/identity/ports/authn'
			]);
			expect(r.status).toBe(0);
			const files = r.stdout.trim().split('\n');
			expect(files.length).toBeGreaterThan(0);
			const modules = new Set(files.map((file) => file.split(':')[1]!.split('/')[1]!));
			expect(modules).toEqual(SCOPE_WRITABLE_MODULES);
		}
	);
});

#!/usr/bin/env node
/**
 * URL-dependency gate (roadmap quality row 57).
 *
 * `npm audit` and Dependabot only see packages from the npm registry. A dependency installed from a URL (today:
 * `xlsx` from the SheetJS CDN tarball) is outside both, so it is allowed only when it is on an explicit list
 * (`allowlists/url-dependencies.json`) that pins its spec, its resolved URL and its integrity hash, and the same pins
 * are in `package-lock.json`. Fails on:
 *   - a non-registry dependency in package.json that is not on the list, or whose spec differs from the list;
 *   - a non-registry package in the lock (a transitive one too) that is not on the list, has no integrity, or whose
 *     resolved URL or integrity differs from the list;
 *   - a list entry nothing uses any more (a stale entry).
 * Review cadence for the listed packages: `docs/dependency-policy.md`.
 *
 * Exit code: 0 on clean, 1 on any violation.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const DEP_FIELDS = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'];
const REGISTRY_HOST = 'registry.npmjs.org';

/** A semver range, a tag or an `npm:` alias comes from the registry; a URL, git, file, link or `owner/repo` does not. */
export function isRegistrySpec(spec) {
	if (/^npm:/.test(spec)) return true;
	if (/:\/\/|^(git\+|github:|gitlab:|bitbucket:|gist:|file:|link:|workspace:)/.test(spec))
		return false;
	// scp-style git (`git@host:owner/repo`), a path, or a tarball file name
	if (/^[\w.-]+@[\w.-]+:/.test(spec) || /^(\/|\.{1,2}(\/|$)|~\/)/.test(spec)) return false;
	if (/\.(tgz|tar\.gz|tar)$/i.test(spec)) return false;
	return !/^[\w.-]+\/[\w.-]+(#.*)?$/.test(spec);
}

const nameOf = (lockPath) =>
	lockPath.slice(lockPath.lastIndexOf('node_modules/') + 'node_modules/'.length);
const hostOf = (url) => {
	try {
		return new URL(url).host;
	} catch {
		return '';
	}
};

/**
 * @param {string} packageJson text
 * @param {string} packageLock text
 * @param {Record<string, { spec: string, resolved: string, integrity: string, why: string }>} allow
 * @returns {string[]} one line per violation
 */
export function findUrlDependencyViolations(packageJson, packageLock, allow) {
	const pkg = JSON.parse(packageJson);
	const lock = JSON.parse(packageLock);
	const out = [];
	const used = new Set();

	for (const field of DEP_FIELDS)
		for (const [name, spec] of Object.entries(pkg[field] ?? {})) {
			if (isRegistrySpec(spec)) continue;
			used.add(name);
			const entry = allow[name];
			if (!entry) out.push(`package.json ${field}.${name} (${spec}) is not on the list`);
			else if (entry.spec !== spec)
				out.push(`package.json ${field}.${name} spec is ${spec}, the list pins ${entry.spec}`);
		}

	for (const [path, meta] of Object.entries(lock.packages ?? {})) {
		if (!path || meta.link || !meta.resolved || hostOf(meta.resolved) === REGISTRY_HOST) continue;
		const name = nameOf(path);
		used.add(name);
		const entry = allow[name];
		if (!entry) {
			out.push(`package-lock.json ${name} (${meta.resolved}) is not on the list`);
			continue;
		}
		if (!meta.integrity) out.push(`package-lock.json ${name} has no integrity`);
		else if (meta.integrity !== entry.integrity)
			out.push(`package-lock.json ${name} integrity changed (the list pins ${entry.integrity})`);
		if (meta.resolved !== entry.resolved)
			out.push(
				`package-lock.json ${name} resolved is ${meta.resolved}, the list pins ${entry.resolved}`
			);
	}

	for (const [name, entry] of Object.entries(allow)) {
		if (typeof entry.why !== 'string' || entry.why.trim() === '')
			out.push(
				`allowlists/url-dependencies.json ${name} has no why: say why it is not on the registry`
			);
	}
	for (const name of Object.keys(allow))
		if (!used.has(name))
			out.push(`allowlists/url-dependencies.json ${name} is stale: nothing uses it`);
	return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
	const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');
	const violations = findUrlDependencyViolations(
		read('package.json'),
		read('package-lock.json'),
		JSON.parse(read('scripts/arch/allowlists/url-dependencies.json'))
	);
	if (violations.length === 0) {
		console.log(
			'✓ check-url-dependencies: every non-registry dependency is listed with its pinned integrity.'
		);
		process.exit(0);
	}
	console.error(`✗ check-url-dependencies: ${violations.length} violation(s):\n`);
	for (const v of violations) console.error(`  ${v}`);
	process.exit(1);
}

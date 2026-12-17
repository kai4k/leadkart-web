/**
 * The release workflow (`.github/workflows/release.yml`) and the image smoke (`_docker.yml`), read as YAML: what they
 * publish, how they pin what they run, and that every digest pushed is signed and carries an attested SBOM. The
 * workflows run only on GitHub; this is what can be proven before they do.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

interface Step {
	id?: string;
	name?: string;
	if?: string;
	uses?: string;
	run?: string;
	with?: Record<string, unknown>;
	env?: Record<string, string>;
}
interface Job {
	permissions?: Record<string, string>;
	steps?: Step[];
	env?: Record<string, string>;
}
interface Workflow {
	on: Record<string, unknown>;
	permissions?: Record<string, string>;
	env?: Record<string, string>;
	jobs: Record<string, Job>;
}

const RELEASE = '.github/workflows/release.yml';
const DOCKER = '.github/workflows/_docker.yml';
const read = (path: string) => readFileSync(path, 'utf8');
const workflow = (path: string) => parse(read(path)) as Workflow;
const steps = (w: Workflow) => Object.values(w.jobs).flatMap((j) => j.steps ?? []);

describe('release.yml', () => {
	it('every action is pinned by SHA, its release in the comment', () => {
		for (const path of [RELEASE, DOCKER]) {
			const lines = read(path)
				.split('\n')
				.filter((l) => /^\s*(-\s+)?uses:/.test(l));
			expect(lines.length, path).toBeGreaterThan(2);
			for (const line of lines) {
				// a local action or reusable workflow is the repository's own code, pinned by the commit itself
				if (/uses:\s+\.\//.test(line)) continue;
				expect(line, `${path}: ${line.trim()}`).toMatch(
					/uses:\s+[\w.-]+\/[\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/
				);
			}
		}
	});

	it('runs on a release tag and on main', () => {
		const on = workflow(RELEASE).on as { push: { tags: string[]; branches: string[] } };
		expect(on.push.tags).toEqual(['v*.*.*']);
		expect(on.push.branches).toEqual(['main']);
	});

	it('publishes leadkart-web with sha tags and never latest', () => {
		const w = workflow(RELEASE);
		expect(w.env?.IMAGE).toBe('ghcr.io/${{ github.repository_owner }}/leadkart-web');
		const meta = steps(w).find((s) => s.uses?.startsWith('docker/metadata-action@'));
		expect(meta?.with?.images).toBe('${{ env.IMAGE }}');
		const tags = String(meta?.with?.tags)
			.split('\n')
			.map((t) => t.trim())
			.filter(Boolean);
		expect(tags).toEqual([
			'type=semver,pattern={{version}}',
			'type=semver,pattern={{major}}.{{minor}}',
			'type=sha,prefix=sha-,format=short',
			"type=raw,value=main,enable=${{ github.ref == 'refs/heads/main' }}"
		]);
		// metadata-action adds `latest` to a semver release unless told not to
		expect(meta?.with?.flavor).toBe('latest=false');
		expect(read(RELEASE)).not.toMatch(/value=latest/);
	});

	it('a tag builds both architectures, main amd64 only', () => {
		const push = steps(workflow(RELEASE)).find((s) => s.id === 'push');
		expect(push?.with?.platforms).toBe(
			"${{ startsWith(github.ref, 'refs/tags/v') && 'linux/amd64,linux/arm64' || 'linux/amd64' }}"
		);
		expect(push?.with?.push).toBe(true);
	});

	it('scans the image before anything is pushed, and fails on a fixable CRITICAL or HIGH', () => {
		const all = steps(workflow(RELEASE));
		const scan = all.findIndex((s) => s.uses?.startsWith('aquasecurity/trivy-action@'));
		const push = all.findIndex((s) => s.id === 'push');
		expect(scan).toBeGreaterThan(-1);
		expect(scan).toBeLessThan(push);
		const trivy = all[scan]!.with!;
		expect(trivy.severity).toBe('CRITICAL,HIGH');
		expect(trivy['exit-code']).toBe('1');
		expect(trivy['image-ref']).toBe('${{ env.SCAN_IMAGE }}');
	});

	it('signs and attests every pushed digest', () => {
		const all = steps(workflow(RELEASE));
		const digest = '${{ steps.push.outputs.digest }}';
		const sign = all.find((s) => s.run?.includes('cosign sign'));
		expect(sign?.env?.DIGEST).toBe(digest);
		expect(sign?.run).toMatch(/cosign sign --yes "\$\{IMAGE\}@\$\{DIGEST\}"/);
		const sbom = all.find((s) => s.uses?.startsWith('anchore/sbom-action@'));
		expect(sbom?.with?.image).toBe(`\${{ env.IMAGE }}@${digest}`);
		expect(sbom?.with?.format).toBe('spdx-json');
		const attest = all.find((s) => s.run?.includes('cosign attest'));
		expect(attest?.env?.DIGEST).toBe(digest);
		expect(attest?.run).toMatch(/--type spdxjson/);
		expect(attest?.run).toMatch(/"\$\{IMAGE\}@\$\{DIGEST\}"/);
		// signing stays in release.yml itself: the deploy's cosign identity names this file (pre-flight row 5)
		expect(all.some((s) => s.uses?.includes('.github/workflows/'))).toBe(false);
	});

	it('grants nothing by default and each job only what it needs', () => {
		const w = workflow(RELEASE);
		expect(w.permissions).toEqual({});
		for (const job of Object.values(w.jobs)) {
			expect(job.permissions).toEqual({
				contents: 'read',
				packages: 'write',
				'id-token': 'write',
				'security-events': 'write'
			});
		}
	});

	it('a release tag refuses a legal placeholder before any image is built (O-7)', () => {
		const all = steps(workflow(RELEASE));
		const check = all.findIndex((s) =>
			s.run?.includes('vitest run --project built tests/unit/built')
		);
		expect(check).toBeGreaterThan(-1);
		expect(all[check].if).toBe("startsWith(github.ref, 'refs/tags/')");
		expect(all[check].run).toContain('npm run build');
		const firstImage = all.findIndex((s) => s.uses?.startsWith('docker/build-push-action@'));
		expect(check).toBeLessThan(firstImage);
	});
});

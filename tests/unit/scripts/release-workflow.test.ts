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
	if?: string;
	permissions?: Record<string, string>;
	steps?: Step[];
	env?: Record<string, string>;
}
interface Workflow {
	name?: string;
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

	it('runs on a release tag, and on main only when CI has finished there', () => {
		const on = workflow(RELEASE).on as {
			push: Record<string, unknown>;
			workflow_run: Record<string, unknown>;
		};
		expect(on.push).toEqual({ tags: ['v*.*.*'] });
		expect(on.workflow_run).toEqual({
			workflows: [workflow('.github/workflows/ci.yml').name],
			types: ['completed'],
			branches: ['main']
		});
	});

	it('publishes nothing unless a push or dispatch CI run of that commit is green', () => {
		const image = workflow(RELEASE).jobs.image;
		expect(image?.if?.trim()).toBe(
			"github.event_name == 'push' || (github.event.workflow_run.conclusion == 'success' && github.event.workflow_run.event != 'pull_request')"
		);
		// a tag does not come from workflow_run, so it looks its run up before anything is built
		const check = image?.steps?.find((s) => s.run?.includes('gh run list'));
		expect(check?.if).toBe("github.event_name == 'push'");
		expect(check?.run).toContain('--workflow ci.yml --commit "$RELEASE_SHA"');
		expect(check?.run).toContain('.event != "pull_request" and .conclusion == "success"');
		expect(check?.run).toContain('exit 1');
	});

	it('builds the commit CI passed, not main as it is by then', () => {
		const w = workflow(RELEASE);
		expect(w.env?.RELEASE_SHA).toBe('${{ github.event.workflow_run.head_sha || github.sha }}');
		expect(w.jobs.image?.steps?.[0]?.with?.ref).toBe('${{ env.RELEASE_SHA }}');
		expect(read(RELEASE)).not.toContain('GITHUB_SHA');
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
			'type=raw,value=sha-${{ steps.sha.outputs.short }}',
			"type=raw,value=main,enable=${{ github.ref == 'refs/heads/main' }}"
		]);
		// metadata-action adds `latest` to a semver release unless told not to
		expect(meta?.with?.flavor).toBe('latest=false');
		expect(read(RELEASE)).not.toMatch(/value=latest/);
	});

	it('a tag builds both architectures, main amd64 only, pushed by digest (no tag names it yet)', () => {
		const push = steps(workflow(RELEASE)).find((s) => s.id === 'push');
		expect(push?.with?.platforms).toBe(
			"${{ startsWith(github.ref, 'refs/tags/v') && 'linux/amd64,linux/arm64' || 'linux/amd64' }}"
		);
		expect(push?.with?.outputs).toBe(
			'type=image,name=${{ env.IMAGE }},push-by-digest=true,name-canonical=true,push=true'
		);
		expect(push?.with).not.toHaveProperty('tags');
	});

	it('a version tag ships only a commit already on main (review M2)', () => {
		const all = steps(workflow(RELEASE));
		const check = all.findIndex((s) =>
			s.run?.includes('git merge-base --is-ancestor "${RELEASE_SHA}" origin/main')
		);
		expect(check).toBeGreaterThan(-1);
		expect(workflow(RELEASE).jobs.image?.steps?.[0]?.with?.['fetch-depth']).toBe(0);
		expect(check).toBeLessThan(
			all.findIndex((s) => s.uses?.startsWith('docker/build-push-action@'))
		);
	});

	it('scans every pushed platform before any tag names it; only a fixable CRITICAL or HIGH fails (review I2, M1)', () => {
		const all = steps(workflow(RELEASE));
		const scans = all.filter((s) => s.uses?.startsWith('aquasecurity/trivy-action@'));
		expect(scans.map((s) => s.with?.['image-ref'])).toEqual([
			'${{ env.IMAGE }}@${{ steps.platforms.outputs.amd64 }}',
			'${{ env.IMAGE }}@${{ steps.platforms.outputs.arm64 }}'
		]);
		expect(scans[1]?.if).toBe("startsWith(github.ref, 'refs/tags/v')");
		for (const scan of scans) {
			const trivy = scan.with!;
			expect(trivy.format).toBe('sarif');
			expect(trivy.severity).toBe('CRITICAL,HIGH');
			// trivy-action unsets TRIVY_SEVERITY for SARIF unless this is set: a fixable LOW would fail the release
			expect(trivy['limit-severities-for-sarif']).toBe(true);
			expect(trivy['exit-code']).toBe('1');
			expect(trivy['ignore-unfixed']).toBe(true);
		}
		const push = all.findIndex((s) => s.id === 'push');
		const tag = all.findIndex((s) => s.run?.includes('docker buildx imagetools create'));
		const lastScan = all.lastIndexOf(scans[1]!);
		expect(push).toBeLessThan(all.indexOf(scans[0]!));
		expect(lastScan).toBeLessThan(tag);
		expect(all[tag]?.env?.TAGS).toBe('${{ steps.meta.outputs.tags }}');
		expect(all[tag]?.env?.DIGEST).toBe('${{ steps.push.outputs.digest }}');
	});

	it('signs and attests every pushed digest', () => {
		const all = steps(workflow(RELEASE));
		const digest = '${{ steps.push.outputs.digest }}';
		const sign = all.find((s) => s.run?.includes('cosign sign'));
		expect(sign?.env?.DIGEST).toBe(digest);
		// the index and every platform manifest under it
		expect(sign?.run).toMatch(/cosign sign --yes --recursive "\$\{IMAGE\}@\$\{DIGEST\}"/);
		// one SBOM per platform manifest, each attested to that manifest
		const sboms = all.filter((s) => s.uses?.startsWith('anchore/sbom-action@'));
		expect(sboms.map((s) => s.with?.image)).toEqual([
			'${{ env.IMAGE }}@${{ steps.platforms.outputs.amd64 }}',
			'${{ env.IMAGE }}@${{ steps.platforms.outputs.arm64 }}'
		]);
		for (const sbom of sboms) expect(sbom.with?.format).toBe('spdx-json');
		const attest = all.find((s) => s.run?.includes('cosign attest'));
		expect(attest?.env?.AMD64).toBe('${{ steps.platforms.outputs.amd64 }}');
		expect(attest?.env?.ARM64).toBe('${{ steps.platforms.outputs.arm64 }}');
		expect(attest?.run).toMatch(
			/--predicate sbom-web-amd64\.spdx\.json --type spdxjson "\$\{IMAGE\}@\$\{AMD64\}"/
		);
		expect(attest?.run).toMatch(
			/--predicate sbom-web-arm64\.spdx\.json --type spdxjson "\$\{IMAGE\}@\$\{ARM64\}"/
		);
		// signing stays in release.yml itself: the deploy's cosign identity names this file (pre-flight row 5)
		expect(all.some((s) => s.uses?.includes('.github/workflows/'))).toBe(false);
	});

	it('grants nothing by default and each job only what it needs', () => {
		const w = workflow(RELEASE);
		expect(w.permissions).toEqual({});
		expect(Object.keys(w.jobs)).toEqual(['image']);
		expect(w.jobs.image?.permissions).toEqual({
			actions: 'read',
			contents: 'read',
			packages: 'write',
			'id-token': 'write',
			'security-events': 'write'
		});
	});
});

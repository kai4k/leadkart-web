/**
 * The Split desk frame: one main landmark the skip link reaches, a labelled brand aside with three proof points, a
 * wallpaper (never a decoration that moves), and no heading of its own (the page's sheet owns the h1). The sheet is
 * opaque (no glass on these pages) and the frame uses the fit tokens, so nothing about it knows a screen size.
 */
import { readFileSync } from 'node:fs';
import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installMatchMedia } from '../helpers/match-media.ts';
import AuthShell from '#lib/layouts/AuthShell.svelte';
import en from '../../../src/lib/i18n/locales/en.json';

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

beforeEach(() => {
	installMatchMedia(1280);
	target = document.body.appendChild(document.createElement('div'));
	component = mount(AuthShell, {
		target,
		props: {
			children: createRawSnippet(() => ({
				render: () => '<form aria-label="Sign in"><button>Go</button></form>'
			}))
		}
	});
	flushSync();
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	document.body.innerHTML = '';
});

describe('AuthShell landmarks', () => {
	it('has exactly one main#main-content that can take focus from the skip link', () => {
		const mains = document.querySelectorAll('main');
		expect(mains).toHaveLength(1);
		expect(mains[0]!.id).toBe('main-content');
		expect(mains[0]!.getAttribute('tabindex')).toBe('-1');
		expect(mains[0]!.querySelector('form')).not.toBeNull();
	});

	it('has one labelled brand aside, outside main, with the line on what LeadKart does and three proof points', () => {
		const asides = document.querySelectorAll('aside');
		expect(asides).toHaveLength(1);
		expect(asides[0]!.getAttribute('aria-label')).toBe(en.common.brandName);
		expect(asides[0]!.closest('main')).toBeNull();
		expect(asides[0]!.textContent).toContain(en.auth.brand.headline);
		const proofs = [...asides[0]!.querySelectorAll('li')].map((li) => li.textContent?.trim());
		expect(proofs).toEqual([
			en.auth.brand.features.dataInIndia,
			en.auth.brand.features.phoneAndDesk,
			en.auth.brand.features.changesLogged
		]);
	});

	it('draws the panel art as decoration (hidden from assistive technology) that names its places in words', () => {
		const art = document.querySelector('aside svg[data-auth-art]');
		expect(art).not.toBeNull();
		expect(art!.getAttribute('aria-hidden')).toBe('true');
		// owner, 2026-11-28: a living world with its places labelled; the panel's text still carries the meaning
		// the names are HTML over the drawing (a fixed text size), never inside the SVG
		expect(art!.querySelector('text')).toBeNull();
		const words = [...document.querySelectorAll('aside [data-world-name]')]
			.map((t) => t.textContent)
			.sort();
		expect(words).toEqual(Object.values(en.auth.brand.scene).sort());
	});

	it('the world moves: vans and a field rep on the roads between the places', () => {
		const vehicles = [...document.querySelectorAll<SVGGElement>('aside svg .world-vehicle')];
		expect(vehicles.length).toBeGreaterThanOrEqual(3);
		// the rep's name rides with the bike on the same run (HTML over the drawing)
		const rider = [...document.querySelectorAll('aside .world-name-ride')];
		expect(rider.map((r) => r.textContent)).toEqual([en.auth.brand.scene.rep]);
	});

	it('the drawing takes only the room the panel has left, never sizes the frame (HP-4 screen fit)', () => {
		// An SVG at the column's width has an intrinsic height from its aspect ratio (333 px at 1280 wide): in flow,
		// it made the brand side, and so the whole frame, taller than a 585 px screen. Out of flow in a box that grows
		// into what is left, it contributes no height of its own.
		const art = document.querySelector<SVGElement>('aside svg[data-auth-art]')!.closest('.stage')!;
		const box = art.parentElement!;
		expect(art.classList.contains('absolute')).toBe(true);
		expect(art.classList.contains('inset-0')).toBe(true);
		expect(box.classList.contains('relative')).toBe(true);
		expect(box.classList.contains('flex-1')).toBe(true);
	});

	it('the frame takes the screen`s block size once: no nested full-height box under it', () => {
		const tall = [...document.querySelectorAll('[data-auth-frame], [data-auth-frame] *')].filter(
			(el) => /\bmin-h-dvh\b|\bh-dvh\b|\bmin-h-screen\b/.test(el.getAttribute('class') ?? '')
		);
		expect(tall).toHaveLength(1);
	});

	it('renders no heading: the page form owns the h1', () => {
		expect(document.querySelectorAll('h1,h2,h3,h4,h5,h6')).toHaveLength(0);
	});

	it('the phone header is the one header, and the footer line is plain text', () => {
		expect(document.querySelectorAll('header')).toHaveLength(1);
		expect(document.body.textContent).toContain(`© ${new Date().getFullYear()} LeadKart`);
	});

	it('paints the palette wallpaper', () => {
		expect(document.querySelector('[data-auth-frame]')!.className).toContain('--wallpaper');
	});
});

/** The source without its comments (a comment may say "no glass"; the code must not use it). */
const code = (src: string): string =>
	src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '');

describe('AuthShell styles', () => {
	const parts = ['AuthShell', 'AuthBrandPanel', 'AuthArt'].map((n) => [
		n,
		readFileSync(`src/lib/layouts/${n}.svelte`, 'utf8')
	]);

	it.each(parts)('%s uses no legacy colour token, no glass and no literal colour', (_name, src) => {
		expect(code(src)).not.toMatch(
			/--color-|--lk-|text-fg|bg-bg|glass|#[0-9a-f]{3,8}\b|rgb\(|oklch\(/i
		);
	});

	it.each(parts)('%s moves nothing: no keyframes, no animation, no transition', (_name, src) => {
		expect(code(src)).not.toMatch(
			/@keyframes|\banimation(-[a-z]+)?\s*:|\btransition(-[a-z]+)?\s*:/
		);
	});

	it('the sheet is opaque: a sheet material, no glass, no entrance animation', () => {
		const card = code(readFileSync('src/lib/components/ui/AuthCard.svelte', 'utf8'));
		expect(card).toContain('lk-auth-card material-sheet rounded-sheet');
		expect(card).not.toMatch(/material-glass|@keyframes|\banimation\s*:/);
	});

	it.each(parts)('%s stays inside the line budget', (_name, src) => {
		expect(src.split('\n').length).toBeLessThanOrEqual(300);
	});
});

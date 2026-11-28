/**
 * The shared pieces of the isometric world that move and speak (`components/world`): the ground steps a scene is
 * laid out with, the road, the label tag, the vehicle and the scene frame that stops the motion when nobody can see
 * it. The sign-in panel is drawn from them today; the Home campus can take the same vans and labels later.
 */
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { boxAt, headingOf, reverse, step, strip, tagWidth } from '#lib/components/world/iso.ts';
import { vehicleParts } from '#lib/components/world/vehicles.ts';
import WorldLabel from '#lib/components/world/WorldLabel.svelte';
import WorldVehicle from '#lib/components/world/WorldVehicle.svelte';
import WorldSceneHost from './world-scene-host.svelte';

describe('ground geometry', () => {
	it('steps along the two ground axes: u runs down-right, v runs up-right, both 2:1', () => {
		expect(step([100, 100], 10, 0)).toEqual([110, 105]);
		expect(step([100, 100], 0, 10)).toEqual([110, 95]);
		expect(step([100, 100], -4, 6)).toEqual([102, 95]);
	});

	it('puts a box on the ground centred on a point: its front corner is half a length down each axis', () => {
		// footprint 20 along u, 10 along v, centred at (100, 100): front corner = +10 u, -5 v
		expect(boxAt([100, 100], 20, 10, 8)).toEqual({ x: 105, y: 107.5, a: 20, b: 10, h: 8 });
	});

	it('names the axis and the direction of a straight run, and its reverse', () => {
		expect(headingOf([0, 0], [20, 10])).toBe('+u');
		expect(headingOf([20, 10], [0, 0])).toBe('-u');
		expect(headingOf([0, 0], [20, -10])).toBe('+v');
		expect(headingOf([20, -10], [0, 0])).toBe('-v');
		expect(reverse('+u')).toBe('-u');
		expect(reverse('-v')).toBe('+v');
	});

	it('draws a road as a strip across its axis, `half` to each side', () => {
		// along u from (0,0) to (40,20): the sides are +-6 along v
		expect(strip([0, 0], [40, 20], 6)).toBe('-6,3 34,23 46,17 6,-3');
	});

	it('sizes a label tag from its text: longer text, wider tag; the padding is on both sides', () => {
		const short = tagWidth('Plant', 13);
		const long = tagWidth('Distributor', 13);
		expect(long).toBeGreaterThan(short);
		// never narrower than the text at a generous average glyph width
		expect(short).toBeGreaterThanOrEqual(5 * 13 * 0.6);
	});
});

describe('vehicle shapes', () => {
	it('a van has a cargo body and a cab at the end it drives toward', () => {
		const fwd = vehicleParts('van', [100, 100], '+u');
		const back = vehicleParts('van', [100, 100], '-u');
		const cab = (parts: typeof fwd) => parts.boxes.find((p) => p.role === 'cab')!.box;
		// driving +u (down-right) the cab sits further down-right than when driving -u
		expect(cab(fwd).x).toBeGreaterThan(cab(back).x);
		expect(fwd.boxes.map((p) => p.role).sort()).toEqual(['body', 'cab']);
		expect(fwd.wheels.length).toBe(2);
	});

	it('is big enough to read at a glance (owner, 2026-11-28): a van about 30 units long, wheels to match', () => {
		const van = vehicleParts('van', [0, 0], '+u');
		const along = van.boxes.reduce((n, p) => n + p.box.a, 0);
		expect(along).toBeGreaterThanOrEqual(28);
		expect(van.wheel.rx).toBeGreaterThanOrEqual(2.5);
		const bike = vehicleParts('bike', [0, 0], '+v');
		expect(bike.boxes.find((p) => p.role === 'frame')!.box.b).toBeGreaterThanOrEqual(14);
	});

	it('draws the part nearer the viewer last (the one isometric rule)', () => {
		// toward the viewer (+u, -v) the cab is in front: last; away (-u, +v) it is behind: first
		expect(vehicleParts('van', [0, 0], '+u').boxes.at(-1)!.role).toBe('cab');
		expect(vehicleParts('van', [0, 0], '-v').boxes.at(-1)!.role).toBe('cab');
		expect(vehicleParts('van', [0, 0], '-u').boxes[0]!.role).toBe('cab');
		expect(vehicleParts('van', [0, 0], '+v').boxes[0]!.role).toBe('cab');
	});

	it('a bike is a frame on two wheels with a rider on it', () => {
		const bike = vehicleParts('bike', [0, 0], '+v');
		expect(bike.boxes.map((p) => p.role).sort()).toEqual(['frame', 'rider']);
		expect(bike.wheels.length).toBe(2);
		expect(bike.head).toBeDefined();
	});
});

let target: HTMLElement;
let component: ReturnType<typeof mount> | undefined;

function svgHost(): SVGSVGElement {
	const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
	target.appendChild(svg);
	return svg;
}

beforeEach(() => {
	target = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	target.remove();
	vi.unstubAllGlobals();
});

describe('WorldLabel', () => {
	it('renders its words as real SVG text on a clay tag, above the point it names, with a stalk to it', () => {
		component = mount(WorldLabel, { target: svgHost(), props: { at: [200, 100], text: 'Godown' } });
		flushSync();
		const text = target.querySelector('text')!;
		const tag = target.querySelector('rect')!;
		const stalk = target.querySelector('line')!;
		expect(text.textContent).toBe('Godown');
		expect(Number(tag.getAttribute('width'))).toBeGreaterThanOrEqual(tagWidth('Godown', 13) - 0.01);
		// the tag is centred on the point and sits wholly above it
		const x = Number(tag.getAttribute('x'));
		const w = Number(tag.getAttribute('width'));
		expect(x + w / 2).toBeCloseTo(200, 5);
		expect(Number(tag.getAttribute('y')) + Number(tag.getAttribute('height'))).toBeLessThan(100);
		expect(stalk.getAttribute('y2')).toBe('100');
	});

	it('can stand beside its place: the tag where the scene puts it, a leader from the place to the tag`s nearest edge', () => {
		// a building's corner at (100, 80); the tag to its left, centred at (40, 70)
		component = mount(WorldLabel, {
			target: svgHost(),
			props: { at: [100, 80], text: 'Plant', tagAt: [40, 70] }
		});
		flushSync();
		const tag = target.querySelector('rect')!;
		const w = Number(tag.getAttribute('width'));
		const h = Number(tag.getAttribute('height'));
		expect(Number(tag.getAttribute('x')) + w / 2).toBeCloseTo(40, 5);
		expect(Number(tag.getAttribute('y')) + h / 2).toBeCloseTo(70, 5);
		const leader = target.querySelector('line')!;
		expect([leader.getAttribute('x2'), leader.getAttribute('y2')]).toEqual(['100', '80']);
		// it starts on the tag's right edge, at the height nearest the corner (inside the tag's span)
		expect(Number(leader.getAttribute('x1'))).toBeCloseTo(40 + w / 2, 5);
		expect(Number(leader.getAttribute('y1'))).toBeCloseTo(Math.min(80, 70 + h / 2), 5);
	});

	it('can sit level with its point, to its left or right, `reach` away', () => {
		component = mount(WorldLabel, {
			target: svgHost(),
			props: { at: [100, 80], text: 'Chemist', side: 'right', reach: 8 }
		});
		flushSync();
		const tag = target.querySelector('rect')!;
		const h = Number(tag.getAttribute('height'));
		expect(Number(tag.getAttribute('x'))).toBeCloseTo(108, 5);
		expect(Number(tag.getAttribute('y')) + h / 2).toBeCloseTo(80, 5);
	});

	it('can hang below its point instead (a vehicle on the near lane, whose sky is full of place names)', () => {
		component = mount(WorldLabel, {
			target: svgHost(),
			props: { at: [200, 100], text: 'Field rep', side: 'below' }
		});
		flushSync();
		const tag = target.querySelector('rect')!;
		expect(Number(tag.getAttribute('y'))).toBeGreaterThan(100);
		expect(target.querySelector('line')!.getAttribute('y2')).toBe('100');
	});
});

describe('WorldVehicle', () => {
	it('gets its road: the run and the stop on the way are custom properties the keyframes read', () => {
		component = mount(WorldVehicle, {
			target: svgHost(),
			props: { from: [100, 100], to: [160, 130], via: [120, 110], duration: 30, delay: 12 }
		});
		flushSync();
		const g = target.querySelector<SVGGElement>('.world-vehicle')!;
		expect(g.style.getPropertyValue('--world-dx')).toBe('60px');
		expect(g.style.getPropertyValue('--world-dy')).toBe('30px');
		expect(g.style.getPropertyValue('--world-mx')).toBe('20px');
		expect(g.style.getPropertyValue('--world-my')).toBe('10px');
		expect(g.style.getPropertyValue('--world-cycle')).toBe('30s');
		// a negative delay: every vehicle is already on its way when the page opens, each at its own point
		expect(g.style.getPropertyValue('--world-delay')).toBe('-12s');
		expect(g.dataset.heading).toBe('+u');
	});

	it('draws both ways it faces (out and back), so it turns round instead of reversing', () => {
		component = mount(WorldVehicle, { target: svgHost(), props: { from: [0, 0], to: [40, -20] } });
		flushSync();
		const faces = [...target.querySelectorAll<SVGGElement>('[data-face]')];
		expect(faces.map((f) => f.dataset.face)).toEqual(['out', 'back']);
		expect(faces.map((f) => f.dataset.heading)).toEqual(['+v', '-v']);
	});

	it('without a stop on the way, it pauses halfway', () => {
		component = mount(WorldVehicle, { target: svgHost(), props: { from: [0, 0], to: [40, 20] } });
		flushSync();
		const g = target.querySelector<SVGGElement>('.world-vehicle')!;
		expect(g.style.getPropertyValue('--world-mx')).toBe('20px');
		expect(g.style.getPropertyValue('--world-my')).toBe('10px');
	});

	it('carries a label that rides with it', () => {
		component = mount(WorldVehicle, {
			target: svgHost(),
			props: { kind: 'bike', from: [0, 0], to: [40, -20], label: 'Field rep' }
		});
		flushSync();
		const g = target.querySelector('.world-vehicle')!;
		expect(g.querySelector('text')!.textContent).toBe('Field rep');
		// outside the two faces: it never flips, it only travels
		expect(g.querySelector('text')!.closest('[data-face]')).toBeNull();
	});

	it('hangs its label under it when asked: the stalk starts at its wheels', () => {
		component = mount(WorldVehicle, {
			target: svgHost(),
			props: { kind: 'bike', from: [50, 80], to: [90, 60], label: 'Field rep', labelSide: 'below' }
		});
		flushSync();
		const tag = target.querySelector('.world-vehicle rect.tag')!;
		expect(Number(tag.getAttribute('y'))).toBeGreaterThan(80);
	});
});

describe('WorldScene: motion stops when nobody can see it', () => {
	type Observed = (entries: Array<{ isIntersecting: boolean }>) => void;
	let observed: Observed | undefined;
	let disconnected = 0;
	let hidden = false;

	beforeEach(() => {
		observed = undefined;
		disconnected = 0;
		hidden = false;
		vi.stubGlobal(
			'IntersectionObserver',
			class {
				constructor(cb: Observed) {
					observed = cb;
				}
				observe() {}
				disconnect() {
					disconnected++;
				}
			}
		);
		Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
	});
	afterEach(() => {
		Reflect.deleteProperty(document, 'hidden');
	});

	const scene = () => target.querySelector<SVGSVGElement>('svg[data-world]')!;

	it('is decorative by default: hidden from assistive technology, one viewBox, scaled to fit its box', () => {
		component = mount(WorldSceneHost, { target });
		flushSync();
		expect(scene().getAttribute('aria-hidden')).toBe('true');
		expect(scene().getAttribute('viewBox')).toBe('0 0 100 50');
		expect(scene().getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
		expect(scene().hasAttribute('data-world-paused')).toBe(false);
	});

	it('pauses while the page is hidden and runs again when it comes back', () => {
		component = mount(WorldSceneHost, { target });
		flushSync();
		hidden = true;
		document.dispatchEvent(new Event('visibilitychange'));
		expect(scene().hasAttribute('data-world-paused')).toBe(true);
		hidden = false;
		document.dispatchEvent(new Event('visibilitychange'));
		expect(scene().hasAttribute('data-world-paused')).toBe(false);
	});

	it('pauses while the scene is off-screen', () => {
		component = mount(WorldSceneHost, { target });
		flushSync();
		observed!([{ isIntersecting: false }]);
		expect(scene().hasAttribute('data-world-paused')).toBe(true);
		observed!([{ isIntersecting: true }]);
		expect(scene().hasAttribute('data-world-paused')).toBe(false);
	});

	it('stays paused while either reason holds', () => {
		component = mount(WorldSceneHost, { target });
		flushSync();
		observed!([{ isIntersecting: false }]);
		hidden = true;
		document.dispatchEvent(new Event('visibilitychange'));
		observed!([{ isIntersecting: true }]);
		expect(scene().hasAttribute('data-world-paused')).toBe(true);
	});

	it('lets go of its observer and listener when it leaves', () => {
		component = mount(WorldSceneHost, { target });
		flushSync();
		const svg = scene();
		unmount(component);
		component = undefined;
		expect(disconnected).toBe(1);
		hidden = true;
		document.dispatchEvent(new Event('visibilitychange'));
		expect(svg.hasAttribute('data-world-paused')).toBe(false);
	});
});

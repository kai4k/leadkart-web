/**
 * The shared pieces of the isometric world that move and speak (`components/world`): the ground steps a scene is
 * laid out with, the name tag (HTML, at a fixed size), the stage that places it over the drawing, the vehicle and
 * the scene frame that stops the motion when nobody can see it. The sign-in panel and the Home campus are drawn
 * from them.
 */
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	boxAt,
	headingOf,
	nearestOnOutline,
	reverse,
	silhouette,
	step,
	strip
} from '#lib/components/world/iso.ts';
import { vehicleParts } from '#lib/components/world/vehicles.ts';
import WorldName from '#lib/components/world/WorldName.svelte';
import WorldVehicle from '#lib/components/world/WorldVehicle.svelte';
import WorldSceneHost from './world-scene-host.svelte';
import WorldStageHost from './world-stage-host.svelte';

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

	it('finds the nearest point of an outline, on an edge or a corner', () => {
		const square: Array<[number, number]> = [
			[0, 0],
			[10, 0],
			[10, 10],
			[0, 10]
		];
		expect(nearestOnOutline([5, -4], square)).toEqual([5, 0]);
		expect(nearestOnOutline([14, 14], square)).toEqual([10, 10]);
		expect(nearestOnOutline([3, 4], square)).toEqual([0, 4]);
	});

	it('outlines a box as its two front ground corners, its far corner and its top', () => {
		const box = { x: 100, y: 100, a: 40, b: 20, h: 10 };
		expect(silhouette(box)).toEqual([
			[60, 80],
			[100, 100],
			[120, 90],
			[120, 80],
			[80, 60],
			[60, 70]
		]);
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

function htmlStage(): HTMLElement {
	const frame = document.createElement('div');
	frame.style.setProperty('--w', '540');
	frame.style.setProperty('--h', '212');
	target.appendChild(frame);
	return frame;
}

describe('WorldName', () => {
	it('is HTML on a clay tag at the scene point, in percent of the scene, the anchor on the point', () => {
		component = mount(WorldName, {
			target: htmlStage(),
			props: { at: [270, 106], text: 'Godown', anchor: 'tr' }
		});
		flushSync();
		const tag = target.querySelector<HTMLElement>('[data-world-name]')!;
		expect(tag.textContent).toBe('Godown');
		expect(tag.style.left).toBe('calc(270 / var(--w) * 100%)');
		expect(tag.style.top).toBe('calc(106 / var(--h) * 100%)');
		// a top-right anchor: the tag grows away to the left and down
		expect(tag.style.translate).toBe('-100% 0%');
		expect(tag.classList.contains('world-name-ride')).toBe(false);
	});

	it('centres a middle anchor on its edge', () => {
		component = mount(WorldName, {
			target: htmlStage(),
			props: { at: [10, 20], text: 'Chemist', anchor: 'b' }
		});
		flushSync();
		expect(target.querySelector<HTMLElement>('[data-world-name]')!.style.translate).toBe(
			'-50% -100%'
		);
	});

	it('rides with a vehicle: the same run as its road, in scene units, on the same cycle and start point', () => {
		component = mount(WorldName, {
			target: htmlStage(),
			props: {
				at: [100, 80],
				text: 'Field rep',
				anchor: 'b',
				ride: { from: [100, 100], via: [120, 110], to: [160, 130], duration: 30, delay: 12 }
			}
		});
		flushSync();
		const tag = target.querySelector<HTMLElement>('[data-world-name]')!;
		expect(tag.classList.contains('world-name-ride')).toBe(true);
		expect(tag.style.getPropertyValue('--world-dx')).toBe('calc(60 * var(--u))');
		expect(tag.style.getPropertyValue('--world-dy')).toBe('calc(30 * var(--u))');
		expect(tag.style.getPropertyValue('--world-mx')).toBe('calc(20 * var(--u))');
		expect(tag.style.getPropertyValue('--world-cycle')).toBe('30s');
		expect(tag.style.getPropertyValue('--world-delay')).toBe('-12s');
	});
});

describe('WorldStage', () => {
	it('draws the scene in one viewBox of its units and puts the names in HTML beside it, never inside it', () => {
		component = mount(WorldStageHost, { target });
		flushSync();
		const svg = target.querySelector('svg[data-world]')!;
		expect(svg.getAttribute('viewBox')).toBe('0 0 540 212');
		expect(svg.getAttribute('aria-hidden')).toBe('true');
		expect(svg.querySelector('[data-world-name]')).toBeNull();
		const names = target.querySelector('.names')!;
		expect(names.querySelector('[data-world-name]')!.textContent).toBe('Plant');
		// the HTML names follow the svg, so the paused scene can hold a rider's name too (a sibling selector)
		expect(svg.nextElementSibling).toBe(names);
	});

	it('marks its box as a world stage (the motion gate exempts a rider`s name only inside one, RR-M7)', () => {
		component = mount(WorldStageHost, { target });
		flushSync();
		const stage = target.querySelector('[data-world-stage]')!;
		expect(stage.querySelector('.names [data-world-name]')).not.toBeNull();
	});

	it('a decorative scene hides its names from assistive technology too, not only its drawing (RR-M2)', () => {
		component = mount(WorldStageHost, { target });
		flushSync();
		expect(target.querySelector('.names')!.getAttribute('aria-hidden')).toBe('true');
	});

	it('a labelled scene is an image with its name, and its names are read with it', () => {
		component = mount(WorldStageHost, { target, props: { label: 'The campus' } });
		flushSync();
		const svg = target.querySelector('svg[data-world]')!;
		expect(svg.getAttribute('role')).toBe('img');
		expect(svg.getAttribute('aria-label')).toBe('The campus');
		expect(target.querySelector('.names')!.hasAttribute('aria-hidden')).toBe(false);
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

	it('draws the same figure the parked ones are (VehicleFigure), once per face', () => {
		component = mount(WorldVehicle, { target: svgHost(), props: { from: [0, 0], to: [40, 20] } });
		flushSync();
		for (const face of target.querySelectorAll('[data-face]')) {
			expect(face.querySelectorAll('.iso-box')).toHaveLength(2);
			expect(face.querySelectorAll('ellipse.wheel')).toHaveLength(2);
		}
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

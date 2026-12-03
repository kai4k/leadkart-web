/**
 * Slider primitive — namespace barrel.
 *
 * Single-thumb slider built on bits-ui Slider (keyboard nav,
 * pointer drag, ARIA slider semantics).
 *
 * Usage:
 *   import { Slider } from '#lib/components/ui/slider/index.ts';
 *
 * Not in the ui barrel: only the catalogue renders it today, and the barrel loads in every app.
 *   <Slider bind:value min={0} max={100} step={5} aria-label="Volume" />
 */
export { default as Slider } from './Slider.svelte';

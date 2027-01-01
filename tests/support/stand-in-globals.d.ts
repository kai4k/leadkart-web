// What the purchase tests hand to their hoisted vi.mock factories through globalThis.
declare global {
	var __held: Set<string>;
	var __me: string;
	var __caps: object | undefined;
	var __order: unknown;
	var __receipt: unknown;
	var __receiptError: unknown;
	var __batches: unknown;
	var __batchReads: unknown[];
	var __batchRead: Promise<unknown> | undefined;
	var __registerPages: unknown[];
	var __batchesPending: boolean | undefined;
	var __batchesError: unknown;
	var __products: Array<{ id: string; name: string }> | undefined;
}
export {};

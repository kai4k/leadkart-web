/**
 * The labels laid over the campus drawing: one pin per building (its number and, where something needs
 * attention, how many) and one per van on the road. Pure: positions are percentages of the visible part of the
 * scene, so the labels follow the drawing at any size.
 */
import type { Point } from '#lib/components/world/iso.ts';
import { BUILDINGS, labelAnchor, percentOf, vanAt, vansOf, viewRectOf } from './campus-layout.ts';
import type { Campus, StationKey } from './schemas.ts';

/** Which stations are at RISK when they need attention (red), and which merely need it (amber). */
const AT_RISK: ReadonlySet<StationKey> = new Set(['dispatch', 'payments']);

export interface Pin {
	readonly key: StationKey;
	readonly left: number;
	readonly top: number;
	readonly count: number;
	readonly amountPaise?: number;
	readonly attention: { readonly tone: 'warning' | 'danger'; readonly count: number } | null;
}

export function pinsOf(campus: Campus): Pin[] {
	const rect = viewRectOf(campus.stations.map((s) => s.key));
	return BUILDINGS.flatMap((building) => {
		const station = campus.stations.find((s) => s.key === building.key);
		if (!station) return [];
		const { left, top } = percentOf(rect, labelAnchor(building));
		return [
			{
				key: station.key,
				left,
				top,
				count: station.count,
				amountPaise: station.amount_paise,
				attention:
					station.attention > 0
						? {
								tone: AT_RISK.has(station.key) ? ('danger' as const) : ('warning' as const),
								count: station.attention
							}
						: null
			}
		];
	});
}

export interface VanPin {
	readonly id: string;
	readonly city: string;
	readonly lateDays: number;
	readonly left: number;
	readonly top: number;
}

/** A van's label hangs just under it. */
export function vanPinsOf(campus: Campus): VanPin[] {
	const rect = viewRectOf(campus.stations.map((s) => s.key));
	return vansOf(campus.vans ?? []).map((v, i) => {
		const at: Point = vanAt(i);
		const { left, top } = percentOf(rect, [at[0] + 6, at[1] + 14]);
		return { id: v.id, city: v.city, lateDays: v.late_days, left, top };
	});
}

/** The station the card opens on: the one with the most at risk, else the first with a peek. */
export function initialStation(campus: Campus): StationKey | null {
	if (campus.peeks?.payments) return 'payments';
	if (campus.peeks?.dispatch) return 'dispatch';
	return campus.stations[0]?.key ?? null;
}

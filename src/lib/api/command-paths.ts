/**
 * Which writes must carry `X-Command-Id`, read from the pinned contract's own `paths`: a call of `client.ts` whose
 * path can be such a route does not compile without the header. A `${string}` in a path may stand for any number
 * of segments, so a path the compiler knows too little about (at worst `string`) asks for the header.
 */
import type { paths } from './generated/openapi-types.ts';

export type WriteMethod = 'post' | 'put' | 'patch' | 'delete';

/** The contract's routes of one method whose command id is required. */
type RequiredRoutes<M extends WriteMethod> = {
	[K in keyof paths]: paths[K][M] extends { parameters: { header: { 'X-Command-Id': string } } }
		? K
		: never;
}[keyof paths];

type Segments<S extends string> = S extends `${infer Head}/${infer Tail}`
	? [Head, ...Segments<Tail>]
	: [S];

/**
 * A route's segments as a call writes them: the second one is dropped (`client.ts` adds it to every path), and a
 * `{parameter}` is any string.
 */
type Pattern<R extends string> =
	Segments<R> extends ['', string, ...infer Rest extends string[]]
		? AnyParams<['', ...Rest]>
		: never;
type AnyParams<T extends string[]> = { [I in keyof T]: T[I] extends `{${string}}` ? string : T[I] };

/** Can the call's path be the route? A `{parameter}` takes one segment; a `${string}` of the call, one or more. */
type Overlaps<Call extends string[], Route extends string[]> = Call extends [
	infer C extends string,
	...infer CallRest extends string[]
]
	? Route extends [infer R extends string, ...infer RouteRest extends string[]]
		? string extends C
			? Overlaps<CallRest, RouteRest> | Overlaps<Call, RouteRest>
			: [R] extends [C]
				? Overlaps<CallRest, RouteRest>
				: [C] extends [R]
					? Overlaps<CallRest, RouteRest>
					: false
		: false
	: Route extends []
		? true
		: false;

type Matches<Path extends string, Route> = Route extends string[]
	? Overlaps<Segments<Path>, Route>
	: never;

/** A union of paths needs the id when any of its members can be a required route. */
export type NeedsCommandId<M extends WriteMethod, Path extends string> = true extends (
	Path extends string ? Matches<Path, Pattern<RequiredRoutes<M>>> : never
)
	? true
	: false;

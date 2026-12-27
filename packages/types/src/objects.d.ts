import type { ArrayInnerValue } from "./arrays.js";
import type { KeyedCollection, KnownObjectKeys } from "./path-resolve.js";

/**
 * Helper type to add a key-value pair to an object type
 */
export type AddToObject<
    T extends Record<PropertyKey, unknown>,
    K extends PropertyKey,
    V,
> = T & Record<K, V>;

/**
 * Values the `@tolki/obj` helpers do not walk as objects: arrays, Maps, Sets, WeakMaps, WeakSets and functions.
 * An overload taking this type first routes them to the untyped result instead of a misleading per-key type.
 * A helper that walks a Map declares its Map rows first; this type's row then gives `Map | string[]` its widest result.
 */
export type NonObjectItems =
    | readonly unknown[]
    | ReadonlyMap<unknown, unknown>
    | ReadonlySet<unknown>
    | WeakMap<object, unknown>
    | WeakSet<object>
    | ((...args: never[]) => unknown);

/**
 * `NonObjectItems` without the Map, for an obj helper's empty-result row, so `Map | string[]` is not typed as empty.
 *
 * @remarks A Map keyed by `any` or an object type still fits the `WeakMap` member, so a union
 * holding it beside another of these values is typed as empty, though its Map is walked.
 */
export type NonKeyedItems = Exclude<
    NonObjectItems,
    ReadonlyMap<unknown, unknown>
>;

/**
 * Flattens an intersection into a single object type, so hovers and exact
 * type assertions see plain properties.
 *
 * @example
 * Simplify<{ a: 1 } & { b: 2 }> // { a: 1; b: 2 }
 */
export type Simplify<T> = { [K in keyof T]: T[K] } & {};

/**
 * Converts a union to an intersection.
 *
 * @example
 * UnionToIntersection<{ a: 1 } | { b: 2 }> // { a: 1 } & { b: 2 }
 */
export type UnionToIntersection<U> = (
    U extends unknown ? (value: U) => void : never
) extends (value: infer I) => void
    ? I
    : never;

/**
 * The union of an object's value types.
 *
 * @example
 * ObjectValue<{ a: number; b: string }> // number | string
 */
export type ObjectValue<T> = T[keyof T];

/**
 * The key PHP stores for an array key: a canonical decimal integer string
 * becomes a number, every other string stays a string.
 *
 * @example
 * PhpArrayKey<"10">  // 10
 * PhpArrayKey<"-1">  // -1
 * PhpArrayKey<"01">  // "01"
 * PhpArrayKey<"1.5"> // "1.5"
 */
export type PhpArrayKey<K> = K extends number
    ? K
    : K extends `${infer N extends number}`
      ? K extends `${bigint}`
          ? `${N}` extends K
              ? N
              : K
          : K
      : K extends string
        ? string extends K
            ? string | number
            : K
        : never;

/**
 * The keys `@tolki/obj` reports for an object's own keys, the way PHP would:
 * what `keys()` returns and what every callback receives as its key.
 *
 * @example
 * ObjectKey<{ a: 1; 0: 2; "10": 3 }> // "a" | 0 | 10
 */
export type ObjectKey<T> = PhpArrayKey<keyof T>;

/**
 * The key `@tolki/obj` reports for a Map key: the key PHP stores for it, since a Map stands for a PHP array.
 * A `Date` gives its text, which is never an integer, so it is typed `string`. Any other key that is not a string,
 * number, boolean, `null` or `undefined` is stringified, typed `string | number`.
 *
 * @remarks An integer key, or a float's truncation, outside the safe integer range reaches callbacks and
 * `keys()` as its decimal string, yet is typed `number`.
 *
 * @example
 * MapArrayKey<"10">      // 10
 * MapArrayKey<"01">      // "01"
 * MapArrayKey<2>         // 2
 * MapArrayKey<1.5>       // number
 * MapArrayKey<true>      // 1
 * MapArrayKey<null>      // ""
 * MapArrayKey<Date>      // string
 * MapArrayKey<object>    // string | number
 */
export type MapArrayKey<K> = K extends string
    ? PhpArrayKey<K>
    : K extends number
      ? `${K}` extends `${bigint}`
          ? K
          : number
      : K extends boolean
        ? K extends true
            ? 1
            : 0
        : K extends null | undefined
          ? ""
          : K extends Date
            ? string
            : string | number;

/**
 * An object `keyBy()` can file an item under: an enum case, a `Date`, or another one with its own `toString()`. An
 * array, a `Map` and a `Set` can only throw there, so the members that tell them apart are ruled out.
 *
 * @remarks A `ReadonlyMap` and a `ReadonlySet` have no member of their own, so any object with all of `size`, `has`
 * and `forEach` counts as one.
 *
 * @example
 * { toString: () => string } extends ItemKeyObject // true
 * Date extends ItemKeyObject                       // true
 * Map<string, number> extends ItemKeyObject        // false
 */
export type ItemKeyObject = object & {
    readonly [Symbol.unscopables]?: never;
} & (
        | { readonly size?: never }
        | { readonly has?: never }
        | { readonly forEach?: never }
    );

/**
 * The key a callback receives for an entry of `M`, a Map or a union holding Maps: each Map's
 * `MapArrayKey`, and nothing for a member that is not a Map. It distributes over `M`, which
 * a `ReadonlyMap<TKey, TValue>` parameter cannot do: TypeScript infers one `TKey` from a union
 * of Maps, finds the other Map does not fit it, and skips the row.
 *
 * @example
 * MapEntryKey<Map<"1" | "a", string>>                      // 1 | "a"
 * MapEntryKey<Map<string, number> | Map<number, string>>   // string | number
 * MapEntryKey<Map<boolean, string> | undefined>            // 0 | 1
 */
export type MapEntryKey<M> =
    M extends ReadonlyMap<infer K, unknown> ? MapArrayKey<K> : never;

/**
 * The value an entry of `M`, a Map or a union holding Maps, holds: each Map's value type, and
 * nothing for a member that is not a Map. Like `MapEntryKey`, it distributes over `M`.
 *
 * @example
 * MapEntryValue<Map<number, string>>                     // string
 * MapEntryValue<Map<string, number> | Map<number, string>> // number | string
 * MapEntryValue<Map<number, string> | string[]>          // string
 */
export type MapEntryValue<M> =
    M extends ReadonlyMap<unknown, infer V> ? V : never;

/**
 * The `data` a Map row takes to read a union of Maps whole, for `MapEntryKey` and `MapEntryValue` to read.
 * An `any` argument does not match it, so `any` reaches the per-key rows instead of reading as a Map.
 *
 * @remarks `TMap` must be a bare, unconstrained type parameter, or the `any` test lets `any` through. A Map typed
 * by a caller's type parameter (`M extends Map<K, V>`) fails it too, so a `ReadonlyMap<TKey, TValue>` row goes first.
 *
 * @example
 * declare function values<TMap>(data: MapData<TMap>): MapEntryValue<TMap>[];
 * values(new Map([[2, "c"]]) as Map<number, string> | Map<string, boolean>); // (string | boolean)[]
 * values(JSON.parse("{}"));                                               // no match: any is turned away
 */
export type MapData<TMap> = TMap &
    ReadonlyMap<unknown, unknown> &
    (0 extends 1 & TMap ? never : unknown);

/**
 * `T`, or `unknown` for `any`. TypeScript hands an `any` argument to the first row whose parameter is `any` too, so
 * a row that asks for a `T` with some member takes a `NotAny<T>`, which leaves `any` to the rows it matched before.
 *
 * @example
 * NotAny<string> // string
 * NotAny<any>    // unknown
 */
export type NotAny<T> = 0 extends 1 & T ? unknown : T;

/**
 * The object an obj helper returns after renumbering integer-like keys: `T`
 * itself when it has none, otherwise a record of its values.
 *
 * @example
 * ReindexedObject<{ a: 1 }>       // { a: 1 }
 * ReindexedObject<{ 0: "x" }>     // Record<string | number, "x">
 */
export type ReindexedObject<T> = [
    Extract<keyof T, number | `${number}`>,
] extends [never]
    ? T
    : Record<string | number, ObjectValue<T>>;

type PhpFalsyValue = null | undefined | false | 0 | "";

/**
 * The entries left after dropping PHP-falsy values: every key becomes
 * optional, and a key whose type is only ever falsy is removed.
 *
 * @example
 * TruthyObject<{ a: number; b: null; c: string }> // { a?: number; c?: string }
 */
export type TruthyObject<T> = {
    -readonly [K in keyof T as [Exclude<T[K], PhpFalsyValue>] extends [never]
        ? never
        : K]?: Exclude<T[K], PhpFalsyValue>;
};

/**
 * The entries left after dropping `null` values: a key that may be `null`
 * becomes optional, a key that is only `null` is removed.
 *
 * @example
 * NonNullableObject<{ a: string | null; b: null; c: number }> // { a?: string; c: number }
 */
export type NonNullableObject<T> = Simplify<
    {
        -readonly [K in keyof T as null extends T[K]
            ? [Exclude<T[K], null>] extends [never]
                ? never
                : K
            : never]?: Exclude<T[K], null>;
    } & {
        -readonly [K in keyof T as null extends T[K] ? never : K]: T[K];
    }
>;

/**
 * Swaps an object's keys and values, skipping values PHP could not use as a key.
 *
 * @example
 * FlipObject<{ name: "taylor" }> // { taylor: "name" }
 */
export type FlipObject<T> = {
    -readonly [K in keyof T as T[K] extends string | number
        ? `${T[K]}`
        : never]: PhpArrayKey<K>;
};

/**
 * Prefixes every string or numeric key of an object.
 *
 * @example
 * PrefixKeys<{ a: 1 }, "item_"> // { item_a: 1 }
 */
export type PrefixKeys<T, P extends string> = {
    -readonly [K in keyof T as K extends string | number
        ? `${P}${K}`
        : never]: T[K];
};

type PlainObjectOf<T> = T extends NonObjectItems | null | undefined
    ? never
    : T extends object
      ? T
      : never;

/**
 * The entries `arrayableItems()` reads from an operand: an Enumerable- or
 * Arrayable-like object unwraps through `all()`, `toArray()` or `toJSON()`,
 * a list or iterable is keyed by index, a Map by its keys, `null` and
 * `undefined` are empty, and a scalar or function sits under key 0.
 *
 * @example
 * ArrayableItems<{ all(): { a: number } }> // { a: number }
 * ArrayableItems<string[]>                  // Record<number, string>
 * ArrayableItems<null>                      // Record<never, never>
 */
export type ArrayableItems<T> = unknown extends T
    ? Record<string, unknown>
    : T extends null | undefined
      ? Record<never, never>
      : T extends readonly unknown[]
        ? Record<number, T[number]>
        : T extends (...args: never[]) => unknown
          ? { 0: T }
          : T extends object
            ? T extends { all: (...args: never[]) => infer R }
                ? ArrayableItems<R>
                : T extends { toArray: (...args: never[]) => infer R }
                  ? ArrayableItems<R>
                  : T extends { toJSON: (...args: never[]) => infer R }
                    ? ArrayableItems<R>
                    : T extends ReadonlyMap<infer K, infer V>
                      ? MapItems<K extends string | number ? K : string, V>
                      : T extends WeakMap<object, unknown> | WeakSet<object>
                        ? Record<never, never>
                        : T extends Iterable<infer V>
                          ? Record<number, V>
                          : T
            : { 0: T };

/** A Map's entries as an object: `String(key)` holds each value, and a literal key may be absent. */
type MapItems<K extends string | number, V> = string extends K
    ? Record<string, V>
    : number extends K
      ? Record<number, V>
      : Partial<Record<K, V>>;

/**
 * The own entries `{ ...value }` copies: a list's indices, and nothing from a Map, Set, Date, RegExp, Promise or
 * function, none of which keeps its data in own enumerable keys.
 */
export type SpreadItems<T> = T extends readonly unknown[]
    ? Record<number, T[number]>
    : T extends
            | ReadonlyMap<unknown, unknown>
            | ReadonlySet<unknown>
            | WeakMap<object, unknown>
            | WeakSet<object>
            | Date
            | RegExp
            | Promise<unknown>
            | ((...args: never[]) => unknown)
      ? Record<never, never>
      : T;

/** The keys `T` always has: declared, and not optional. */
type RequiredObjectKeys<T> = {
    [K in KnownObjectKeys<T>]: T extends Record<K, unknown> ? K : never;
}[KnownObjectKeys<T>];

/** The key types `T`'s index signatures cover, such as `string` for `Record<string, V>`. */
type IndexKeyOf<T> = Exclude<keyof T, KnownObjectKeys<T>>;

/** Whether `T` always, maybe or never has key `K`; JS stores an integer key as a string. */
type KeyPresence<T, K> =
    K extends RequiredObjectKeys<T>
        ? "always"
        : K extends keyof T
          ? "maybe"
          : K extends number
            ? string extends IndexKeyOf<T>
                ? "maybe"
                : "never"
            : K extends `${number}`
              ? number extends IndexKeyOf<T>
                  ? "maybe"
                  : "never"
              : "never";

/** The value `T` holds at key `K` when it has one; `never` when it cannot. */
type PresentValue<T, K> =
    K extends KnownObjectKeys<T>
        ? Required<T>[K & keyof T]
        : KeyPresence<T, K> extends "never"
          ? never
          : Required<T>[IndexKeyOf<T> & keyof T];

/**
 * A merge result: `V`'s entries, required where `L` or `W` always has the
 * key, plus `L`'s and `W`'s index signatures, each holding `IV` and every
 * entry of `V` whose key it covers.
 */
type MergedEntries<L, W, V, IV> = Simplify<
    {
        [K in keyof V as "always" extends KeyPresence<L, K> | KeyPresence<W, K>
            ? K
            : never]: V[K];
    } & {
        [K in keyof V as "always" extends KeyPresence<L, K> | KeyPresence<W, K>
            ? never
            : K]?: V[K];
    } & {
        [P in IndexKeyOf<L> | IndexKeyOf<W>]:
            | IV
            | V[Extract<
                  keyof V,
                  string extends P
                      ? string | number
                      : number extends P
                        ? number | `${number}`
                        : P
              >];
    }
>;

/** `W`'s entries laid over `L`'s: `W` wins every key it has. */
type OverlayObjects<L, W> = L extends unknown
    ? W extends unknown
        ? MergedEntries<
              L,
              W,
              {
                  [K in KnownObjectKeys<L> | KnownObjectKeys<W>]:
                      | (KeyPresence<W, K> extends "always"
                            ? never
                            : PresentValue<L, K>)
                      | PresentValue<W, K>;
              },
              PresentValue<L, IndexKeyOf<L>> | PresentValue<W, IndexKeyOf<W>>
          >
        : never
    : never;

/** The entries a union's first operand, the data, holds itself: a list's indices or an object's own entries. */
type OwnItems<T> = T extends object ? SpreadItems<T> : Record<never, never>;

/** A union's operands after the first, each read the way `arrayableItems()` reads it; the left-most wins each key. */
type UnionOperands<T extends readonly unknown[]> = T extends readonly [
    infer First,
    ...infer Rest,
]
    ? unknown extends First
        ? Record<string, unknown>
        : OverlayObjects<UnionOperands<Rest>, ArrayableItems<First>>
    : T extends readonly (infer E)[]
      ? number extends T["length"]
          ? Partial<ArrayableItems<E>>
          : Record<never, never>
      : Record<never, never>;

/**
 * Merges a tuple of operands with the left-most winning each key, the way
 * PHP's `+` array union does. The first operand is the data, read by its own
 * entries as `$this->items` is; each later one is read the way
 * `arrayableItems()` reads it, so a Collection-like unwraps, a list adds its
 * indices and a `null` adds nothing.
 *
 * @example
 * MergeObjects<[{ a: 1 }, { a: 2; b: 3 }]> // { a: 1; b: 3 }
 * MergeObjects<[{ a: 1 }, number[]]>       // { [x: number]: number; a: 1 }
 * MergeObjects<[{ all: () => 1 }, { b: 2 }]> // { all: () => 1; b: 2 }
 */
export type MergeObjects<T extends readonly unknown[]> = T extends readonly [
    infer First,
    ...infer Rest,
]
    ? unknown extends First
        ? Record<string, unknown>
        : OverlayObjects<UnionOperands<Rest>, OwnItems<First>>
    : T extends readonly (infer E)[]
      ? number extends T["length"]
          ? Partial<OwnItems<E> | ArrayableItems<E>>
          : Record<never, never>
      : Record<never, never>;

/**
 * The object `{ ...T1, ...T2 }` produces: `T2`'s own entries laid over `T1`'s.
 * A list spreads its indices, and a Map, Set or function spreads nothing.
 *
 * @example
 * SpreadObjects<{ a: 1; b: 2 }, { b: "x" }> // { a: 1; b: "x" }
 * SpreadObjects<{ a: 1 }, { a?: "x" }>      // { a: 1 | "x" }
 */
export type SpreadObjects<T1, T2> = OverlayObjects<
    SpreadItems<T1>,
    SpreadItems<T2>
>;

type ObjectDepth = [never, 0, 1, 2, 3, 4];

/**
 * How `replaceRecursive` treats a value: a list, an object it merges into, or a leaf it replaces.
 * A `Date`, `RegExp`, `Map`, `Set`, `WeakMap`, `WeakSet`, `Promise` or function is a leaf, as a PHP object is.
 */
type MergeKind<T> = T extends readonly unknown[]
    ? "list"
    : T extends NonObjectItems | Date | RegExp | Promise<unknown>
      ? "leaf"
      : T extends object
        ? "object"
        : "leaf";

/** A merged object, or the list it becomes when its keys come out as `0..n-1`. */
type ListOrObject<M> = [
    Exclude<RequiredObjectKeys<M>, number | `${number}`>,
] extends [never]
    ? M | ObjectValue<Required<M>>[]
    : M;

/** What `replaceRecursive` stores when an existing value `A` meets a replacer value `B`. */
type DeepMergeValue<A, B, D extends number> = [D] extends [never]
    ? unknown
    : A extends unknown
      ? B extends unknown
          ? [MergeKind<A>, MergeKind<B>] extends ["object", "object"]
              ? DeepMergeSpread<A, B, ObjectDepth[D]>
              : [MergeKind<A>, MergeKind<B>] extends ["list", "list"]
                ? (
                      | ArrayInnerValue<A>
                      | ArrayInnerValue<B>
                      | DeepMergeValue<
                            ArrayInnerValue<A>,
                            ArrayInnerValue<B>,
                            ObjectDepth[D]
                        >
                  )[]
                : "leaf" extends MergeKind<A> | MergeKind<B>
                  ? B
                  : ListOrObject<DeepMergeSpread<A, B, ObjectDepth[D]>>
          : never
      : never;

/** A nested merge. Only the operand itself is unwrapped, so both sides are read as `{ ...value }` reads them. */
type DeepMergeSpread<A, B, D extends number> = [D] extends [never]
    ? Record<string | number, unknown>
    : DeepOverlayObjects<SpreadItems<A>, SpreadItems<B>, D>;

/** The value at key `K` after a merge: `L`'s alone, `W`'s alone, or both combined. */
type DeepOverlayValue<L, W, K, D extends number> =
    | (KeyPresence<W, K> extends "always" ? never : PresentValue<L, K>)
    | (KeyPresence<L, K> extends "always" ? never : PresentValue<W, K>)
    | DeepMergeValue<PresentValue<L, K>, PresentValue<W, K>, D> extends infer V
    ? V
    : never;

/** `W`'s entries merged into `L`'s: a key both may hold gets `DeepOverlayValue`. */
type DeepOverlayObjects<L, W, D extends number> = L extends unknown
    ? W extends unknown
        ? MergedEntries<
              L,
              W,
              {
                  [K in
                      | KnownObjectKeys<L>
                      | KnownObjectKeys<W>]: DeepOverlayValue<L, W, K, D>;
              },
              DeepOverlayValue<L, W, IndexKeyOf<L> | IndexKeyOf<W>, D>
          >
        : never
    : never;

/**
 * What `replaceRecursive(T1, T2)` returns. `T2` is read the way `arrayableItems()` reads it, but nothing nested is
 * unwrapped; nested lists and plain objects merge by key, as two PHP arrays do, and a built-in object is a leaf.
 * The runtime replaces a class instance whole too, but a type can't tell one from a plain object, so it merges.
 *
 * @example
 * DeepMergeObjects<{ a: { x: 1 } }, { a: { y: 2 } }> // { a: { x: 1; y: 2 } }
 * DeepMergeObjects<{ a: number[] }, { a: string[] }> // { a: (number | string)[] }
 */
export type DeepMergeObjects<T1, T2, D extends number = 5> = [D] extends [never]
    ? Record<string | number, unknown>
    : DeepOverlayObjects<SpreadItems<T1>, ArrayableItems<T2>, D>;

/**
 * The object produced by writing `V` at dot path `P`, creating nested objects
 * for missing or non-object segments the way `Arr::set` creates arrays. A Map
 * on the path stays a Map, holding the new key.
 *
 * @example
 * SetObjectPath<Record<never, never>, "a.b", 1>           // { a: { b: 1 } }
 * SetObjectPath<{ a: { x: 1 } }, "a.y", 2>                // { a: { x: 1; y: 2 } }
 * SetObjectPath<{ m: Map<string, number> }, "m.n", true>  // { m: Map<string | number, number | true> }
 */
export type SetObjectPath<T, P extends string, V> = P extends keyof T
    ? Simplify<Omit<T, P> & { [K in P]: V }>
    : P extends `${infer Head}.${infer Rest}`
      ? Simplify<
            Omit<T, Head> & {
                [K in Head]: Head extends keyof T
                    ? SetPathValue<T[Head], Rest, V>
                    : SetObjectPath<Record<never, never>, Rest, V>;
            }
        >
      : Simplify<Omit<T, P> & { [K in P]: V }>;

/** What a value on a `SetObjectPath` becomes once `Rest` is written into it: a Map stays a Map, the rest an object. */
type SetPathValue<X, Rest extends string, V> = [X] extends [
    Exclude<X, ReadonlyMap<unknown, unknown>>,
]
    ? SetObjectPath<
          [PlainObjectOf<X>] extends [never]
              ? Record<never, never>
              : PlainObjectOf<X>,
          Rest,
          V
      >
    :
          | SetMapPath<Extract<X, ReadonlyMap<unknown, unknown>>, Rest, V>
          | ([Exclude<X, ReadonlyMap<unknown, unknown>>] extends [never]
                ? never
                : SetPathValue<
                      Exclude<X, ReadonlyMap<unknown, unknown>>,
                      Rest,
                      V
                  >);

/**
 * A Map written into at `Rest`. Its keys widen to any PHP key, since a segment like `"0"` is stored as a number;
 * a deeper path writes inside one entry, which the Map's value type cannot single out.
 */
type SetMapPath<M, Rest extends string, V> =
    M extends ReadonlyMap<infer MK, infer MV>
        ? Rest extends `${string}.${string}`
            ? Map<MK | string | number, unknown>
            : Map<MK | string | number, MV | V>
        : never;

/**
 * A value `undot` may produce from leaves of type `V`: the leaf itself, or a
 * list or object nesting more of them.
 */
export type UndotObjectValue<V> =
    | V
    | UndotObjectValue<V>[]
    | { [key: string]: UndotObjectValue<V> };

/**
 * An item as `flatten()` and `collapse()` read it: a Collection-like one through `all()`, whose `Map` stands for a PHP
 * array and reads as a record. Any other item stays as it is, so one that is itself a `Map` is not walked.
 *
 * @example
 * EnumerableItems<{ all(): number[] }>            // number[]
 * EnumerableItems<{ all(): Map<string, number> }> // Record<string | number, number>
 * EnumerableItems<Map<string, number>>            // Map<string, number>
 */
export type EnumerableItems<T> = T extends {
    all: (...args: never[]) => infer R;
}
    ? R extends ReadonlyMap<infer K, infer V>
        ? Record<MapArrayKey<K>, V>
        : R
    : T;

/**
 * The plain record that `from()` and `mapWithKeys()` make of a collection's items. It has a type of its own, because a
 * class or an interface that `all()` names does not fit a `Record<string, unknown>`.
 *
 * @example
 * EnumerableRecord<{ all(): { x: number } }> // { x: number }
 * EnumerableRecord<{ all(): number[] }>      // Record<number, number>
 * EnumerableRecord<{ all(): unknown }>       // Record<string, unknown>
 */
export type EnumerableRecord<T> = EnumerableEntries<EnumerableItems<T>>;

/**
 * What `mapWithKeys()` gives for a callback that returns the collection `T`. Another `T` is the type of a value that
 * the caller names, for a callback that returns `any`.
 *
 * @example
 * MappedItems<{ all(): { x: number }; … }> // { x: number }
 * MappedItems<string>                      // Record<string, string>
 */
export type MappedItems<T> = T extends KeyedCollection
    ? EnumerableRecord<T>
    : Record<string, T>;

/** What a copy of the items holds, or a record of any key when their type names none; it holds `any` for `any`. */
type EnumerableEntries<I> = I extends object
    ? Simplify<SpreadItems<I>>
    : Record<string, unknown extends I ? I : unknown>;

/**
 * The leaf values left after fully flattening nested arrays and objects the way `flatten()` does: a Collection-like
 * value is read through `all()` first, and a `Date`, `RegExp`, `Map`, `Set`, `Promise` or function is a leaf.
 * The runtime keeps a class instance whole too, but a type can't tell one from a plain object, so it walks it.
 *
 * @example
 * ObjectFlatValue<{ a: [1, 2]; b: { c: "x" } }> // 1 | 2 | "x"
 * ObjectFlatValue<{ a: { all(): number[] } }>   // number
 */
export type ObjectFlatValue<T, D extends number = 5> = [D] extends [never]
    ? unknown
    : FlatLeafValue<EnumerableItems<T>, D>;

/** A value `flatten()` has read through `all()`: the leaves of a list or plain object, or the value itself. */
type FlatLeafValue<T, D extends number> = T extends readonly (infer E)[]
    ? ObjectFlatValue<E, ObjectDepth[D]>
    : MergeKind<T> extends "object"
      ? [keyof T] extends [never]
          ? unknown
          : ObjectFlatValue<ObjectValue<T>, ObjectDepth[D]>
      : T;

/**
 * Every value `flatten()` may push for `T` at some depth: `T` itself, or any value below it. At each level a
 * Collection-like value is read through `all()` first, and a `Date`, `RegExp`, `Map`, `Set`, `Promise` or function is
 * kept whole. `ObjectPathValue` cannot stand in: it drops `undefined` and never reads through `all()`.
 *
 * @example
 * FlattenReach<{ a: [1, { b: "x" }] }> // { a: [1, { b: "x" }] } | [1, { b: "x" }] | 1 | { b: "x" } | "x"
 */
export type FlattenReach<T, D extends number = 5> = [D] extends [never]
    ? unknown
    : T | FlattenItemReach<T, D>;

/**
 * The values flattening the item `T` may push, at any depth: those a list or object holds at every level below it,
 * read through `all()` first, or `T` itself when it is a scalar, `Date`, `RegExp`, `Map`, `Set`, `Promise` or function.
 * TypeScript cannot tell a class instance from a plain object, so a class instance item is typed as walked while the
 * runtime keeps it whole.
 *
 * @example
 * FlattenItemReach<number[][]> // number[] | number
 * FlattenItemReach<{ a: 1 }>   // 1
 */
export type FlattenItemReach<T, D extends number = 5> = FlattenReachOf<
    EnumerableItems<T>,
    D
>;

/** What lies below a value `flatten()` has read through `all()`: a list's or object's values, each reached in turn. */
type FlattenReachOf<T, D extends number> = T extends readonly (infer E)[]
    ? FlattenReach<E, ObjectDepth[D]>
    : T extends NonObjectItems | Date | RegExp | Promise<unknown>
      ? T
      : T extends object
        ? [keyof T] extends [never]
            ? unknown
            : FlattenReach<ObjectValue<T>, ObjectDepth[D]>
        : T;

/**
 * Every value `dot()` may keep for `T` at some depth: `T` itself, or any value below it. A list, plain object or `Map`
 * is walked, while a `Date`, `RegExp`, `Set`, `Promise` or function is kept whole. Unlike `FlattenReach`, it walks a
 * `Map`, as `dot()` does where `flatten()` keeps one whole, and never reads through `all()`.
 *
 * @example
 * DotReach<{ m: Map<string, number> }> // { m: Map<string, number> } | Map<string, number> | number
 */
export type DotReach<T, D extends number = 5> = [D] extends [never]
    ? unknown
    : T | DotReachOf<T, D>;

/** What lies below a value `dot()` walks: a list's, plain object's or Map's values, each reached in turn. */
type DotReachOf<T, D extends number> = T extends readonly (infer E)[]
    ? DotReach<E, ObjectDepth[D]>
    : T extends ReadonlyMap<unknown, infer V>
      ? DotReach<V, ObjectDepth[D]>
      : T extends NonObjectItems | Date | RegExp | Promise<unknown>
        ? T
        : T extends object
          ? [keyof T] extends [never]
              ? unknown
              : DotReach<ObjectValue<T>, ObjectDepth[D]>
          : T;

/**
 * The items whose own entries collapse copies; a Map, Set, Date, RegExp, Promise or scalar is skipped. The runtime
 * skips a class instance too, as PHP skips an object, but a type can't tell one from a plain object.
 */
type CollapseEntries<V> = Extract<
    Exclude<V, NonObjectItems | Date | RegExp | Promise<unknown>>,
    object
>;

/** An empty object fits Pick<I, K> only when K is optional in I; distributing checks each shape I may take. */
type CollapseRequired<I, K extends PropertyKey> = I extends unknown
    ? Record<never, never> extends Pick<I, K & keyof I>
        ? false
        : true
    : never;

/** A key is certain only when every shape I may take requires it; a Date, Map or scalar among them adds nothing. */
type CollapseAlwaysKeys<I> = [I] extends [CollapseEntries<I>]
    ? {
          [K in keyof I]-?: false extends CollapseRequired<I, K> ? never : K;
      }[keyof I]
    : never;

/** An item as its certain keys are read: a Map from all() stays a Map here, as its type names keys it may not hold. */
type CollapseCertain<V> = V extends { all: (...args: never[]) => infer R }
    ? R
    : V;

/** Only an item under a declared, required key of T is sure to be merged; an index signature may hold none. */
type CollapseGuaranteed<T> = {
    [P in keyof T]-?: string extends P
        ? never
        : number extends P
          ? never
          : Record<never, never> extends Pick<T, P>
            ? never
            : CollapseAlwaysKeys<CollapseCertain<T[P]>>;
}[keyof T];

/** Object.entries skips symbol keys, so collapse never copies one. */
type CollapseKeys<U> = U extends unknown ? Exclude<keyof U, symbol> : never;

/** The last item holding a key wins it, and a union has no order, so the key may hold any of their values. */
type CollapseValue<U, K extends PropertyKey> = U extends unknown
    ? K extends keyof U
        ? Required<U>[K]
        : never
    : never;

/** A string index signature swallows the literal keys beside it, so that result holds any item's value at any key. */
type CollapseMerge<U, G> =
    string extends CollapseKeys<U>
        ? Record<string, CollapseAnyValue<U>>
        : Simplify<
              { [K in Extract<CollapseKeys<U>, G>]: CollapseValue<U, K> } & {
                  [K in Exclude<CollapseKeys<U>, G>]?: CollapseValue<U, K>;
              }
          >;

/** Any value any item holds at any of its keys. */
type CollapseAnyValue<U> = U extends unknown
    ? Required<U>[CollapseKeys<U> & keyof U]
    : never;

/**
 * The object `collapse()` merges an object's (or a list's) items into, as `array_merge` does: every key an item may
 * have, required only where an item under a required key must have it, and integer keys renumbered. A list among the
 * items appends under integer keys, so that result holds any key and value.
 *
 * @example
 * CollapsedObject<{ a: { x: 1 }; b: { y: "s" } }>  // { x: 1; y: "s" }
 * CollapsedObject<Record<number, { a: number }>>   // { a?: number }
 * CollapsedObject<{ a: number[]; b: { y: "s" } }>  // Record<string | number, unknown>
 */
export type CollapsedObject<T> = [
    Extract<EnumerableItems<ObjectValue<T>>, readonly unknown[]>,
] extends [never]
    ? ReindexedObject<
          CollapseMerge<
              CollapseEntries<EnumerableItems<ObjectValue<T>>>,
              CollapseGuaranteed<T>
          >
      >
    : Record<string | number, unknown>;

/**
 * One row's items, as `mapSpread` reads it: a plain object or a Map stands for a PHP array, whose values spread, and
 * a null row gives none; an unknown or keyless object row may hold any, and a row of type `any` gives `any`. A type
 * cannot tell a class instance from a plain object, so an instance's fields spread and a plain object's `all` member
 * unwraps, both unlike the runtime.
 */
type SpreadRowItems<V> = unknown extends V
    ? V[]
    : V extends null
      ? []
      : V extends readonly unknown[]
        ? V
        : V extends (...args: never[]) => unknown
          ? [V]
          : V extends { all: (...args: never[]) => infer R }
            ? SpreadRowItems<R>
            : V extends ReadonlyMap<unknown, infer M>
              ? M[]
              : V extends
                      | ReadonlySet<unknown>
                      | WeakMap<object, unknown>
                      | WeakSet<object>
                      | Date
                      | RegExp
                      | Promise<unknown>
                ? [V]
                : V extends object
                  ? [keyof V] extends [never]
                      ? unknown[]
                      : ObjectValue<V>[]
                  : [V];

/** Rows of one fixed length zip into one tuple; rows of differing or open length give `false`. */
type SpreadZip<
    S extends readonly unknown[],
    A extends unknown[] = [],
> = S["length"] extends A["length"]
    ? A
    : A["length"] extends S["length"]
      ? false
      : SpreadZip<S, [...A, S[A["length"]]]>;

/**
 * The arguments `mapSpread` and `eachSpread` hand their callback for one row: the row's items, then its key.
 * Rows of one fixed length spread as a tuple, so a callback may leave off the key; otherwise the key's position
 * varies, so every argument may be any item or the key.
 *
 * @example
 * SpreadArgs<[number, string], "x">  // [number, string, "x"]
 * SpreadArgs<number[], number>       // number[]
 * SpreadArgs<{ all(): string[] }, 0> // (string | 0)[]
 */
export type SpreadArgs<TRow, TKey> =
    SpreadRowItems<TRow> extends infer S extends readonly unknown[]
        ? SpreadZip<S> extends infer Z extends unknown[]
            ? [...Z, TKey]
            : (S[number] | TKey)[]
        : never;

/**
 * The object members of a resolved type, falling back to a loose record when
 * it has none — `objectItem` throws for a non-object at runtime.
 *
 * @example
 * EnsureObject<{ a: 1 } | null> // { a: 1 }
 * EnsureObject<number>          // Record<string, unknown>
 */
export type EnsureObject<T> = [PlainObjectOf<T>] extends [never]
    ? Record<string, unknown>
    : PlainObjectOf<T>;

/**
 * `T`'s string-keyed entries plus integer-keyed entries holding `V` or `T`'s own
 * integer-keyed values, for helpers that renumber integer keys as they insert.
 *
 * @example
 * RenumberedObject<{ b: 2 }, "x"> // { b: 2 } & Record<number, "x">
 */
export type RenumberedObject<T, V> = Simplify<
    Omit<T, Extract<keyof T, number | `${number}`>>
> &
    Record<
        number,
        V | ObjectValue<Pick<T, Extract<keyof T, number | `${number}`>>>
    >;

/**
 * Every key of `T`, at every depth, made optional: what may remain after an
 * unknown set of dot paths is removed.
 *
 * @example
 * ObjectDeepPartial<{ a: { b: 1 } }> // { a?: { b?: 1 } }
 */
export type ObjectDeepPartial<T, D extends number = 5> = [D] extends [never]
    ? unknown
    : [PlainObjectOf<T>] extends [never]
      ? T
      : { [K in keyof T]?: ObjectDeepPartial<T[K], ObjectDepth[D]> };

/**
 * `T` with the value at dot path `P` removed: a declared key is omitted, a
 * nested path omits its leaf, and a path `T` does not have leaves it unchanged.
 *
 * @example
 * OmitObjectPath<{ a: 1; b: { c: 2; d: 3 } }, "b.c"> // { a: 1; b: { d: 3 } }
 */
export type OmitObjectPath<T, P extends string> = string extends P
    ? ObjectDeepPartial<T>
    : P extends keyof T
      ? Simplify<Omit<T, P>>
      : P extends `${infer Head}.${infer Rest}`
        ? Head extends keyof T
            ? [PlainObjectOf<T[Head]>] extends [never]
                ? T
                : Simplify<
                      Omit<T, Head> & {
                          [K in keyof T as K extends Head ? K : never]:
                              | OmitObjectPath<NonNullable<T[K]>, Rest>
                              | Extract<T[K], null | undefined>;
                      }
                  >
            : T
        : T;

/**
 * `T` with every dot path in the tuple `Ps` removed, left to right.
 *
 * @example
 * OmitObjectPaths<{ a: 1; b: { c: 2 } }, ["a", "b.c"]> // { b: {} }
 */
export type OmitObjectPaths<
    T,
    Ps extends readonly string[],
> = number extends Ps["length"]
    ? ObjectDeepPartial<T>
    : Ps extends readonly [
            infer First extends string,
            ...infer Rest extends readonly string[],
        ]
      ? OmitObjectPaths<OmitObjectPath<T, First>, Rest>
      : T;

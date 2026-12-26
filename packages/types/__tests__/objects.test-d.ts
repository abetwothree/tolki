import type {
    ArrayableItems,
    CollapsedObject,
    DeepMergeObjects,
    EnsureObject,
    EnumerableItems,
    FlattenItemReach,
    FlattenReach,
    FlipObject,
    MapArrayKey,
    MapData,
    MapEntryKey,
    MapEntryValue,
    MergeObjects,
    NonKeyedItems,
    NonNullableObject,
    NonObjectItems,
    NotAny,
    ObjectDotPath,
    ObjectDotPathValue,
    ObjectFlatValue,
    ObjectKey,
    ObjectPathValue,
    ObjectResolvePath,
    ObjectValue,
    PhpArrayKey,
    PrefixKeys,
    ReindexedObject,
    SetObjectPath,
    Simplify,
    SpreadArgs,
    SpreadObjects,
    TruthyObject,
    UnionToIntersection,
} from "@tolki/types";
import { describe, expectTypeOf, it } from "vitest";

interface TreeNode {
    value: number;
    children: TreeNode[];
}

describe("object helper types", () => {
    describe("PhpArrayKey", () => {
        it("turns canonical integer strings into numbers", () => {
            expectTypeOf<PhpArrayKey<"10">>().toEqualTypeOf<10>();
            expectTypeOf<PhpArrayKey<"-1">>().toEqualTypeOf<-1>();
            expectTypeOf<PhpArrayKey<0>>().toEqualTypeOf<0>();
        });

        it("keeps non-canonical numeric strings as strings", () => {
            expectTypeOf<PhpArrayKey<"01">>().toEqualTypeOf<"01">();
            expectTypeOf<PhpArrayKey<"1.5">>().toEqualTypeOf<"1.5">();
            expectTypeOf<PhpArrayKey<"1e3">>().toEqualTypeOf<"1e3">();
            expectTypeOf<PhpArrayKey<" 1">>().toEqualTypeOf<" 1">();
        });

        it("widens a string index signature to string | number", () => {
            expectTypeOf<PhpArrayKey<string>>().toEqualTypeOf<
                string | number
            >();
        });
    });

    describe("MapArrayKey", () => {
        it("casts a string key as PhpArrayKey does", () => {
            expectTypeOf<MapArrayKey<"10">>().toEqualTypeOf<10>();
            expectTypeOf<MapArrayKey<"01">>().toEqualTypeOf<"01">();
            expectTypeOf<MapArrayKey<string>>().toEqualTypeOf<
                string | number
            >();
        });

        it("keeps an integer key and widens a float one, which PHP truncates", () => {
            expectTypeOf<MapArrayKey<2>>().toEqualTypeOf<2>();
            expectTypeOf<MapArrayKey<-1>>().toEqualTypeOf<-1>();
            expectTypeOf<MapArrayKey<1.5>>().toEqualTypeOf<number>();
            expectTypeOf<MapArrayKey<number>>().toEqualTypeOf<number>();
        });

        it("still says number for an integer key past 2^53, which arrives as its digit string", () => {
            // A documented limit: at runtime `keys(new Map([[2 ** 53, "x"]]))` returns ["9007199254740992"],
            // as a key outside the safe integer range stays a digit string. PhpArrayKey shares the limit.
            expectTypeOf<
                MapArrayKey<9007199254740992>
            >().toEqualTypeOf<9007199254740992>();
            expectTypeOf<
                PhpArrayKey<"9007199254740992">
            >().toEqualTypeOf<9007199254740992>();
        });

        it("casts a boolean, null or undefined key as PHP casts an array offset", () => {
            expectTypeOf<MapArrayKey<true>>().toEqualTypeOf<1>();
            expectTypeOf<MapArrayKey<false>>().toEqualTypeOf<0>();
            expectTypeOf<MapArrayKey<boolean>>().toEqualTypeOf<0 | 1>();
            expectTypeOf<MapArrayKey<null>>().toEqualTypeOf<"">();
            expectTypeOf<MapArrayKey<undefined>>().toEqualTypeOf<"">();
        });

        it("widens any other key to what its string form may cast to", () => {
            expectTypeOf<MapArrayKey<object>>().toEqualTypeOf<
                string | number
            >();
            expectTypeOf<MapArrayKey<symbol>>().toEqualTypeOf<
                string | number
            >();
        });

        it("distributes over a union of keys", () => {
            expectTypeOf<MapArrayKey<"a" | "7" | 3>>().toEqualTypeOf<
                "a" | 7 | 3
            >();
        });
    });

    describe("MapEntryKey and MapEntryValue", () => {
        it("read a Map's keys as MapArrayKey and its values as they are", () => {
            expectTypeOf<MapEntryKey<Map<"1" | "a", string>>>().toEqualTypeOf<
                1 | "a"
            >();
            expectTypeOf<
                MapEntryValue<ReadonlyMap<string, boolean>>
            >().toEqualTypeOf<boolean>();
        });

        it("combine the keys and values of a union of Maps", () => {
            type TwoMaps = Map<string, number> | Map<number, string>;
            expectTypeOf<MapEntryKey<TwoMaps>>().toEqualTypeOf<
                string | number
            >();
            expectTypeOf<MapEntryValue<TwoMaps>>().toEqualTypeOf<
                string | number
            >();
            expectTypeOf<
                MapEntryKey<Map<boolean, string> | Map<2, string>>
            >().toEqualTypeOf<0 | 1 | 2>();
        });

        it("ignore a union member that is not a Map", () => {
            expectTypeOf<
                MapEntryKey<Map<number, string> | undefined>
            >().toEqualTypeOf<number>();
            expectTypeOf<
                MapEntryValue<Map<number, string> | string[] | null>
            >().toEqualTypeOf<string>();
            expectTypeOf<MapEntryValue<string[]>>().toEqualTypeOf<never>();
        });
    });

    describe("NotAny", () => {
        function rowFor<T>(data: NotAny<T> & { id: unknown }): T;
        function rowFor<T extends object>(data: T): "the row below";
        function rowFor(data: unknown): unknown {
            return data;
        }

        it("keeps any other type, unknown and never too", () => {
            expectTypeOf<NotAny<string | null>>().toEqualTypeOf<
                string | null
            >();
            expectTypeOf<NotAny<unknown>>().toEqualTypeOf<unknown>();
            expectTypeOf<NotAny<never>>().toEqualTypeOf<never>();
            // @ts-expect-error -- it is the string alone.
            expectTypeOf<NotAny<string>>().toEqualTypeOf<unknown>();
        });

        it("leaves any to the row below", () => {
            expectTypeOf(rowFor({ id: 1 })).toEqualTypeOf<{ id: number }>();
            // JSON.parse is typed as returning any.
            expectTypeOf(
                rowFor(JSON.parse("{}")),
            ).toEqualTypeOf<"the row below">();
            // @ts-expect-error -- the first row would give any.
            expectTypeOf(rowFor(JSON.parse("{}"))).toBeAny();
        });
    });

    describe("MapData", () => {
        function rowFor<TMap>(data: MapData<TMap>): MapEntryValue<TMap>;
        function rowFor(data: unknown): "no Map row";
        function rowFor(data: unknown): unknown {
            return data;
        }

        it("takes a Map, or a union of Maps, as it arrived", () => {
            expectTypeOf(rowFor(new Map([[2, "c"]]))).toEqualTypeOf<string>();
            expectTypeOf(
                rowFor(
                    new Map([[2, "c"]]) as
                        | Map<number, string>
                        | Map<string, boolean>,
                ),
            ).toEqualTypeOf<string | boolean>();
        });

        it("turns away any, and anything that is not a Map", () => {
            // JSON.parse is typed as returning any.
            expectTypeOf(
                rowFor(JSON.parse("{}")),
            ).toEqualTypeOf<"no Map row">();
            expectTypeOf(rowFor({ a: 1 })).toEqualTypeOf<"no Map row">();
            expectTypeOf(
                rowFor(new Map() as Map<number, string> | string[]),
            ).toEqualTypeOf<"no Map row">();
        });

        it("turns away a Map typed by a type parameter, which it cannot tell from any", () => {
            const generic = <M extends Map<string, number>>(map: M) =>
                rowFor(map);

            expectTypeOf(generic).returns.toEqualTypeOf<"no Map row">();
        });
    });

    describe("NonKeyedItems", () => {
        it("takes every NonObjectItems member except a Map", () => {
            expectTypeOf<number[]>().toExtend<NonKeyedItems>();
            expectTypeOf<ReadonlySet<string>>().toExtend<NonKeyedItems>();
            expectTypeOf<WeakMap<object, number>>().toExtend<NonKeyedItems>();
            expectTypeOf<WeakSet<object>>().toExtend<NonKeyedItems>();
            expectTypeOf<() => void>().toExtend<NonKeyedItems>();
            expectTypeOf<NonKeyedItems>().toExtend<NonObjectItems>();
        });

        it("does not take a Map keyed by PHP array keys or unknown, or a ReadonlyMap", () => {
            expectTypeOf<Map<string, number>>().not.toExtend<NonKeyedItems>();
            expectTypeOf<
                Map<number | boolean, number>
            >().not.toExtend<NonKeyedItems>();
            expectTypeOf<Map<unknown, string>>().not.toExtend<NonKeyedItems>();
            expectTypeOf<
                ReadonlyMap<unknown, unknown>
            >().not.toExtend<NonKeyedItems>();
        });

        it("still takes a Map keyed by objects, through the WeakMap member", () => {
            // The documented limit: such a Map has every member a WeakMap declares. On its own it
            // is claimed by each helper's Map row first; only inside a union does it reach this.
            expectTypeOf<Map<object, string>>().toExtend<NonKeyedItems>();
        });
    });

    describe("ObjectKey and ObjectValue", () => {
        it("reports keys the way PHP would", () => {
            expectTypeOf<
                ObjectKey<{ a: 1; 0: 2; "10": 3; "01": 4 }>
            >().toEqualTypeOf<"a" | 0 | 10 | "01">();
        });

        it("unions an object's values", () => {
            expectTypeOf<ObjectValue<{ a: number; b: string }>>().toEqualTypeOf<
                number | string
            >();
        });
    });

    describe("ReindexedObject", () => {
        it("keeps a string-keyed object as-is", () => {
            expectTypeOf<ReindexedObject<{ a: number }>>().toEqualTypeOf<{
                a: number;
            }>();
        });

        it("widens an integer-keyed object to a record of its values", () => {
            expectTypeOf<
                ReindexedObject<{ 0: string; a: number }>
            >().toEqualTypeOf<Record<string | number, string | number>>();
        });
    });

    describe("TruthyObject and NonNullableObject", () => {
        it("makes every surviving key optional and drops falsy-only keys", () => {
            expectTypeOf<
                TruthyObject<{ a: number; b: null; c: string }>
            >().toEqualTypeOf<{ a?: number; c?: string }>();
        });

        it("makes only nullable keys optional", () => {
            expectTypeOf<
                NonNullableObject<{ a: string | null; b: null; c: number }>
            >().toEqualTypeOf<{ a?: string; c: number }>();
        });
    });

    describe("FlipObject and PrefixKeys", () => {
        it("swaps literal keys and values, normalizing integer keys", () => {
            expectTypeOf<
                FlipObject<{ name: "taylor"; 0: "zero" }>
            >().toEqualTypeOf<{ taylor: "name"; zero: 0 }>();
        });

        it("prefixes every key", () => {
            expectTypeOf<PrefixKeys<{ a: 1; 0: 2 }, "item_">>().toEqualTypeOf<{
                item_a: 1;
                item_0: 2;
            }>();
        });
    });

    describe("ArrayableItems", () => {
        it("unwraps an Enumerable- or Arrayable-like operand", () => {
            expectTypeOf<
                ArrayableItems<{ all(): { a: number } }>
            >().toEqualTypeOf<{ a: number }>();
            expectTypeOf<
                ArrayableItems<{ toArray(): string[] }>
            >().toEqualTypeOf<Record<number, string>>();
        });

        it("keys a list, an iterable and a Map", () => {
            expectTypeOf<ArrayableItems<string[]>>().toEqualTypeOf<
                Record<number, string>
            >();
            expectTypeOf<ArrayableItems<Set<boolean>>>().toEqualTypeOf<
                Record<number, boolean>
            >();
            expectTypeOf<ArrayableItems<Map<string, number>>>().toEqualTypeOf<
                Record<string, number>
            >();
        });

        it("empties null, wraps a scalar and keeps a plain object", () => {
            expectTypeOf<ArrayableItems<null>>().toEqualTypeOf<
                Record<never, never>
            >();
            expectTypeOf<ArrayableItems<"x">>().toEqualTypeOf<{ 0: "x" }>();
            expectTypeOf<ArrayableItems<{ a: 1 }>>().toEqualTypeOf<{ a: 1 }>();
        });
    });

    describe("MergeObjects and DeepMergeObjects", () => {
        it("lets the left-most operand win each key, and a null operand adds nothing", () => {
            expectTypeOf<
                Simplify<MergeObjects<[{ a: 1 }, null, { a: 2; b: 3 }]>>
            >().toEqualTypeOf<{ a: 1; b: 3 }>();
        });

        it("adds a list operand's indices and keeps a key the winner may lack", () => {
            expectTypeOf<MergeObjects<[{ a: 1 }, number[]]>>().toEqualTypeOf<{
                [x: number]: number;
                a: 1;
            }>();
            expectTypeOf<
                MergeObjects<[{ a?: number }, { a: string }]>
            >().toEqualTypeOf<{ a: number | string }>();
        });

        it("reads the first operand by its own entries and unwraps only the later ones", () => {
            expectTypeOf<
                MergeObjects<
                    [{ all: () => "x"; b: 1 }, { all: () => { c: 2 } }]
                >
            >().toEqualTypeOf<{ all: () => "x"; b: 1; c: 2 }>();
            expectTypeOf<
                MergeObjects<[Map<string, 1>, null, { b: 2 }]>
            >().toEqualTypeOf<{ b: 2 }>();
        });

        it("merges nested objects by key and nested lists by index", () => {
            expectTypeOf<
                DeepMergeObjects<
                    { a: { x: 1; y: [1] }; b: 1 },
                    { a: { y: ["s"] }; c: true }
                >
            >().toEqualTypeOf<{
                a: { x: 1; y: (1 | "s")[] };
                b: 1;
                c: true;
            }>();
        });

        it("merges a list meeting an object by key", () => {
            expectTypeOf<
                DeepMergeObjects<{ k: string[] }, { k: { x: number } }>
            >().toEqualTypeOf<{ k: { [x: number]: string; x: number } }>();
        });

        it("unwraps a Collection-like replacer, but never a nested value", () => {
            expectTypeOf<
                DeepMergeObjects<
                    { a: { x: number } },
                    { all(): { a: { y: number } } }
                >
            >().toEqualTypeOf<{ a: { x: number; y: number } }>();
            expectTypeOf<
                DeepMergeObjects<
                    { a: { x: number } },
                    { a: { toArray(): string[] } }
                >
            >().toEqualTypeOf<{ a: { x: number; toArray(): string[] } }>();
        });

        it("replaces a Date, a Map or a RegExp whole, as PHP does an object", () => {
            expectTypeOf<
                DeepMergeObjects<
                    { d: Date; m: Map<string, number>; o: { a: 1 } },
                    { d: Date; m: Map<string, string>; o: RegExp }
                >
            >().toEqualTypeOf<{ d: Date; m: Map<string, string>; o: RegExp }>();
        });
    });

    describe("SpreadObjects", () => {
        it("lays the second operand's own entries over the first's", () => {
            expectTypeOf<
                SpreadObjects<{ a: 1; b: 2 }, { b: "x" }>
            >().toEqualTypeOf<{ a: 1; b: "x" }>();
            expectTypeOf<SpreadObjects<{ a: 1 }, { a?: "x" }>>().toEqualTypeOf<{
                a: 1 | "x";
            }>();
        });

        it("spreads a list's indices and nothing from a Map", () => {
            expectTypeOf<SpreadObjects<string[], { a: 1 }>>().toEqualTypeOf<{
                [x: number]: string;
                a: 1;
            }>();
            expectTypeOf<
                SpreadObjects<{ a: 1 }, Map<string, number>>
            >().toEqualTypeOf<{ a: 1 }>();
        });

        it("spreads nothing from a Date, a RegExp or a Promise", () => {
            expectTypeOf<SpreadObjects<Date, { a: number }>>().toEqualTypeOf<{
                a: number;
            }>();
            expectTypeOf<
                SpreadObjects<{ a: 1 }, RegExp | Promise<number>>
            >().toEqualTypeOf<{ a: 1 }>();
        });
    });

    describe("SetObjectPath", () => {
        it("creates nested objects for a missing path", () => {
            expectTypeOf<
                SetObjectPath<Record<never, never>, "a.b", 1>
            >().toEqualTypeOf<{ a: { b: 1 } }>();
        });

        it("replaces a scalar segment with an object", () => {
            expectTypeOf<
                SetObjectPath<
                    { products: string },
                    "products.desk.price",
                    number
                >
            >().toEqualTypeOf<{
                products: { desk: { price: number } };
            }>();
        });

        it("writes a literal key that contains a dot as one key", () => {
            expectTypeOf<
                SetObjectPath<{ "a.b": 1 }, "a.b", 2>
            >().toEqualTypeOf<{ "a.b": 2 }>();
        });
    });

    describe("ObjectFlatValue, EnsureObject and UnionToIntersection", () => {
        it("reaches the leaves of nested arrays and objects", () => {
            expectTypeOf<
                ObjectFlatValue<{ a: [1, 2]; b: { c: "x" } }>
            >().toEqualTypeOf<1 | 2 | "x">();
        });

        it("keeps a Date whole and reads a Collection-like value through all()", () => {
            expectTypeOf<
                ObjectFlatValue<{ d: Date; r: RegExp }>
            >().toEqualTypeOf<Date | RegExp>();
            expectTypeOf<
                ObjectFlatValue<{ c: { all(): [1, { x: "y" }] } }>
            >().toEqualTypeOf<1 | "y">();
        });

        it("reads a keyless object type as holding anything", () => {
            expectTypeOf<
                ObjectFlatValue<{ o: object; n: 1 }>
            >().toEqualTypeOf<unknown>();
        });

        it("keeps only object members, falling back to a loose record", () => {
            expectTypeOf<EnsureObject<{ a: 1 } | null>>().toEqualTypeOf<{
                a: 1;
            }>();
            expectTypeOf<EnsureObject<number>>().toEqualTypeOf<
                Record<string, unknown>
            >();
        });

        it("intersects a union", () => {
            expectTypeOf<
                UnionToIntersection<{ a: 1 } | { b: 2 }>
            >().toEqualTypeOf<{ a: 1 } & { b: 2 }>();
        });
    });

    describe("EnumerableItems", () => {
        it("reads a Collection-like item through all(), and any other item as it is", () => {
            expectTypeOf<
                EnumerableItems<{ all(): number[] | { a: 1 } } | "s">
            >().toEqualTypeOf<number[] | { a: 1 } | "s">();
        });

        it("reads a Map from all() as a record under the keys PHP stores, and keeps an item that is itself a Map", () => {
            expectTypeOf<
                EnumerableItems<{ all(): ReadonlyMap<"10" | "x", Date> }>
            >().toEqualTypeOf<Record<10 | "x", Date>>();
            expectTypeOf<
                EnumerableItems<{ all(): Map<string, number> }>
            >().toEqualTypeOf<Record<string | number, number>>();
            expectTypeOf<EnumerableItems<Map<string, number>>>().toEqualTypeOf<
                Map<string, number>
            >();
        });

        it("reads such a Map at every level flatten() walks, where a Map inside it is a leaf", () => {
            expectTypeOf<
                ObjectFlatValue<{
                    all(): Map<string, Map<1, 2> | { all(): Map<3, "x"> }>;
                }>
            >().toEqualTypeOf<Map<1, 2> | "x">();
        });
    });

    describe("FlattenReach and FlattenItemReach", () => {
        it("reaches a value itself and every value below it", () => {
            expectTypeOf<FlattenReach<{ a: [1, { b: "x" }] }>>().toEqualTypeOf<
                { a: [1, { b: "x" }] } | [1, { b: "x" }] | 1 | { b: "x" } | "x"
            >();
        });

        it("reaches what flattening one item can push, never a container it unwraps", () => {
            expectTypeOf<FlattenItemReach<number[][]>>().toEqualTypeOf<
                number[] | number
            >();
            expectTypeOf<FlattenItemReach<{ a: 1 }>>().toEqualTypeOf<1>();
            expectTypeOf<FlattenItemReach<"s">>().toEqualTypeOf<"s">();
        });

        it("keeps a Date whole and reads a Collection-like item through all()", () => {
            expectTypeOf<FlattenItemReach<Date>>().toEqualTypeOf<Date>();
            expectTypeOf<
                FlattenItemReach<{ all(): number[] }>
            >().toEqualTypeOf<number>();
        });
    });

    describe("CollapsedObject", () => {
        it("merges every item's entries, requiring the keys a required item must hold", () => {
            expectTypeOf<
                CollapsedObject<{ a: { x: 1 }; b: { y: "s" } }>
            >().toEqualTypeOf<{ x: 1; y: "s" }>();
        });

        it("makes each key optional where no item is sure to be there", () => {
            expectTypeOf<
                CollapsedObject<Record<number, { a: number }>>
            >().toEqualTypeOf<{ a?: number }>();
        });

        it("holds any key and value once a list sits among the items", () => {
            expectTypeOf<
                CollapsedObject<{ a: number[]; b: { y: "s" } }>
            >().toEqualTypeOf<Record<string | number, unknown>>();
        });
    });

    describe("SpreadArgs", () => {
        it("spreads a tuple row as a tuple, then appends the key", () => {
            expectTypeOf<SpreadArgs<[number, string], "x">>().toEqualTypeOf<
                [number, string, "x"]
            >();
        });

        it("zips same-length tuple rows position by position", () => {
            expectTypeOf<
                SpreadArgs<readonly [1, "a"] | readonly [2, "b"], "x" | "y">
            >().toEqualTypeOf<[1 | 2, "a" | "b", "x" | "y"]>();
        });

        it("types each argument as any item or the key when a row's length varies", () => {
            expectTypeOf<SpreadArgs<number[], number>>().toEqualTypeOf<
                number[]
            >();
            expectTypeOf<SpreadArgs<string[], number>>().toEqualTypeOf<
                (string | number)[]
            >();
            expectTypeOf<SpreadArgs<[1] | [1, 2], "k">>().toEqualTypeOf<
                (1 | 2 | "k")[]
            >();
        });

        it("spreads an object row's values", () => {
            expectTypeOf<
                SpreadArgs<{ x: number; y: string }, "p">
            >().toEqualTypeOf<(number | string | "p")[]>();
        });

        it("reads a Collection-like row through all()", () => {
            expectTypeOf<
                SpreadArgs<{ all(): number[] }, number>
            >().toEqualTypeOf<number[]>();
            expectTypeOf<
                SpreadArgs<{ all(): Record<string, boolean> }, "k">
            >().toEqualTypeOf<(boolean | "k")[]>();
        });

        it("hands a null row on as no items, so only its key follows", () => {
            expectTypeOf<SpreadArgs<null, "k">>().toEqualTypeOf<["k"]>();
            expectTypeOf<SpreadArgs<number[] | null, 0>>().toEqualTypeOf<
                number[]
            >();
        });

        it("spreads a Map row's values, as a Map stands for a PHP array", () => {
            expectTypeOf<SpreadArgs<Map<string, number>, "k">>().toEqualTypeOf<
                (number | "k")[]
            >();
        });

        it("passes a Set, Date, RegExp or Promise row whole, as none stands for a PHP array", () => {
            expectTypeOf<SpreadArgs<Date, 0>>().toEqualTypeOf<[Date, 0]>();
            expectTypeOf<SpreadArgs<Set<number>, 0>>().toEqualTypeOf<
                [Set<number>, 0]
            >();
        });

        it("passes a scalar or function row whole", () => {
            expectTypeOf<SpreadArgs<string, 0>>().toEqualTypeOf<[string, 0]>();
            expectTypeOf<SpreadArgs<() => void, 1>>().toEqualTypeOf<
                [() => void, 1]
            >();
        });

        it("types every argument as unknown for an unknown row, and as any for any", () => {
            expectTypeOf<SpreadArgs<unknown, "k">>().toEqualTypeOf<unknown[]>();
            expectTypeOf<SpreadArgs<any, "k">>().toEqualTypeOf<any[]>();
        });
    });

    describe("ObjectResolvePath", () => {
        it("trusts a literal path through declared keys", () => {
            expectTypeOf<
                ObjectResolvePath<{ a: { b: number } }, "a.b">
            >().toEqualTypeOf<number>();
        });

        it("adds the default for optional, nullable and missing segments", () => {
            expectTypeOf<
                ObjectResolvePath<{ a?: { b: number } }, "a.b">
            >().toEqualTypeOf<number | null>();
            expectTypeOf<
                ObjectResolvePath<{ a: { b: number } | null }, "a.b", "d">
            >().toEqualTypeOf<number | "d">();
            expectTypeOf<
                ObjectResolvePath<{ a: number }, "zzz">
            >().toEqualTypeOf<null>();
        });

        it("keeps a null leaf and adds the default only for an undefined one", () => {
            expectTypeOf<
                ObjectResolvePath<{ a: string | null }, "a">
            >().toEqualTypeOf<string | null>();
            expectTypeOf<
                ObjectResolvePath<{ a?: string }, "a", 0>
            >().toEqualTypeOf<string | 0>();
        });

        it("adds the default for index signatures and array indices", () => {
            expectTypeOf<
                ObjectResolvePath<Record<string, number>, "x", 0>
            >().toEqualTypeOf<number | 0>();
            expectTypeOf<
                ObjectResolvePath<{ tags: string[] }, "tags.0">
            >().toEqualTypeOf<string | null>();
        });

        it("reads a number index, a number key literally and a dotted top-level key whole", () => {
            expectTypeOf<
                ObjectResolvePath<Record<number, string>, "1">
            >().toEqualTypeOf<string | null>();
            expectTypeOf<
                ObjectResolvePath<{ 1: { 5: string } }, 1.5>
            >().toEqualTypeOf<null>();
            expectTypeOf<
                ObjectResolvePath<{ "a.b": number }, "a.b">
            >().toEqualTypeOf<number>();
            expectTypeOf<
                ObjectResolvePath<Record<string, number>, "a.b", 0>
            >().toEqualTypeOf<number | 0>();
        });

        it("walks past an optional dotted key and reads each member of a union", () => {
            expectTypeOf<
                ObjectResolvePath<{ "a.b"?: string; a: { b: number } }, "a.b">
            >().toEqualTypeOf<string | number | null>();
            expectTypeOf<
                ObjectResolvePath<
                    { "a.b": number } | { a: { b: string } },
                    "a.b"
                >
            >().toEqualTypeOf<number | string>();
            expectTypeOf<
                ObjectResolvePath<Record<number, { z: number }>, "1.5">
            >().toEqualTypeOf<{ z: number } | null>();
        });

        it("ends a path at a scalar or a built-in's prototype member, and past an unknown value", () => {
            expectTypeOf<
                ObjectResolvePath<{ s: string }, "s.length">
            >().toEqualTypeOf<null>();
            expectTypeOf<
                ObjectResolvePath<{ d: Date }, "d.getTime", 0>
            >().toEqualTypeOf<(() => number) | 0>();
            expectTypeOf<
                ObjectResolvePath<{ a: unknown }, "a.b">
            >().toEqualTypeOf<unknown>();
            expectTypeOf<
                ObjectResolvePath<object, "a.b">
            >().toEqualTypeOf<unknown>();
        });

        it("reads a tuple member at its own index", () => {
            type Pair = { list: [{ a: string }, string] };

            expectTypeOf<
                ObjectResolvePath<Pair, "list.0", never>
            >().toEqualTypeOf<{
                a: string;
            }>();
            expectTypeOf<
                ObjectResolvePath<Pair, "list.1", never>
            >().toEqualTypeOf<string>();
            expectTypeOf<ObjectResolvePath<Pair, "list.0">>().toEqualTypeOf<{
                a: string;
            }>();
            expectTypeOf<
                ObjectResolvePath<Pair, "list.0", never>
            >().not.toEqualTypeOf<{ a: string } | string>();
        });

        it("reads past a tuple's end and a list's index as maybe missing", () => {
            expectTypeOf<
                ObjectResolvePath<{ list: [{ a: string }, string] }, "list.2">
            >().toEqualTypeOf<{ a: string } | string | null>();
            expectTypeOf<
                ObjectResolvePath<{ l: { a: string }[] }, "l.0", never>
            >().toEqualTypeOf<{ a: string }>();
            expectTypeOf<
                ObjectResolvePath<{ l: { a: string }[] }, "l.0">
            >().toEqualTypeOf<{ a: string } | null>();
        });

        it("returns the whole object for a null path", () => {
            expectTypeOf<
                ObjectResolvePath<{ a: number }, null>
            >().toEqualTypeOf<{ a: number }>();
        });

        it("widens a non-literal path to every reachable value", () => {
            expectTypeOf<
                ObjectResolvePath<{ a: { b: number } }, string>
            >().toEqualTypeOf<{ b: number } | number | null>();
        });

        it("widens a template-literal path, which names no one key", () => {
            expectTypeOf<
                ObjectResolvePath<{ a: { b: number } }, `a.${string}`>
            >().toEqualTypeOf<{ b: number } | number | null>();
        });

        it("stays bounded on a self-referential type", () => {
            expectTypeOf<
                ObjectResolvePath<TreeNode, "children.0.value">
            >().toEqualTypeOf<number | null>();
            expectTypeOf<ObjectPathValue<TreeNode>>().toEqualTypeOf<unknown>();
        });
    });

    describe("ObjectDotPath", () => {
        it("lists every path into a nested object", () => {
            expectTypeOf<
                ObjectDotPath<{ a: { b: string }; c: string }>
            >().toEqualTypeOf<"a" | "a.b" | "c">();
        });

        it("lists a list's items by index", () => {
            expectTypeOf<ObjectDotPath<{ l: { x: string }[] }>>().toEqualTypeOf<
                "l" | `l.${number}` | `l.${number}.x`
            >();
            expectTypeOf<
                ObjectDotPath<{ t: readonly [{ x: string }, string] }>
            >().toEqualTypeOf<"t" | `t.${number}` | `t.${number}.x`>();
        });

        it("lists a number key and an optional or nullable key", () => {
            expectTypeOf<
                ObjectDotPath<{ 0: { z: string }; o?: { p: string } | null }>
            >().toEqualTypeOf<"0" | "0.z" | "o" | "o.p">();
        });

        it("keeps only the paths to a value of the given type", () => {
            expectTypeOf<
                ObjectDotPath<{ a: { b: string }; c: string }, object>
            >().toEqualTypeOf<"a">();
            expectTypeOf<
                ObjectDotPath<{ l: { x: string }[] }, string>
            >().toEqualTypeOf<`l.${number}.x`>();
        });

        it("stops at the given depth", () => {
            type Deep = { a: { b: { c: { d: { e: { f: { g: string } } } } } } };

            expectTypeOf<ObjectDotPath<Deep, unknown, 2>>().toEqualTypeOf<
                "a" | "a.b"
            >();
            expectTypeOf<"a.b.c.d.e">().toExtend<ObjectDotPath<Deep>>();
            expectTypeOf<"a.b.c.d.e.f">().not.toExtend<ObjectDotPath<Deep>>();
        });

        it("takes a depth of at most 10", () => {
            type Deep = { a: { b: string } };

            expectTypeOf<ObjectDotPath<Deep, unknown, 10>>().toEqualTypeOf<
                "a" | "a.b"
            >();

            // @ts-expect-error - a depth past 10 would lift the cap.
            type TooDeep = ObjectDotPath<Deep, unknown, 11>;

            expectTypeOf<TooDeep>().toBeString();
        });

        it("ends a path at a scalar, a function or a built-in object", () => {
            type Ends = {
                m: Map<string, { x: string }>;
                d: Date;
                f: () => { x: string };
                s: Set<{ x: string }>;
                r: RegExp;
                p: Promise<{ x: string }>;
                n: number;
                b: boolean;
                i: bigint;
                y: symbol;
            };

            expectTypeOf<ObjectDotPath<Ends>>().toEqualTypeOf<
                "m" | "d" | "f" | "s" | "r" | "p" | "n" | "b" | "i" | "y"
            >();
            expectTypeOf<
                ObjectDotPath<{
                    w: WeakMap<object, { x: string }>;
                    s: WeakSet<object>;
                }>
            >().toEqualTypeOf<"w" | "s">();
        });

        it("ends a path at an object with a method", () => {
            expectTypeOf<
                ObjectDotPath<{ el: HTMLElement }>
            >().toEqualTypeOf<"el">();
            expectTypeOf<
                ObjectDotPath<{
                    c: { n: number; inc(): void };
                    o: { f?: () => void; y: string };
                    d: { x: string };
                }>
            >().toEqualTypeOf<"c" | "o" | "d" | "d.x">();
        });

        it("accepts a key whose type is a type parameter", () => {
            function pick<T extends object>(key: ObjectDotPath<T>) {
                return key;
            }

            expectTypeOf(pick<{ a: { b: string } }>)
                .parameter(0)
                .toEqualTypeOf<"a" | "a.b">();
        });
    });

    describe("ObjectDotPathValue", () => {
        it("reads a list index as any member of a list or a tuple", () => {
            expectTypeOf<
                ObjectDotPathValue<{ l: { a: string }[] }, `l.${number}`>
            >().toEqualTypeOf<{ a: string }>();
            expectTypeOf<
                ObjectDotPathValue<
                    { t: [string, { a: string }] },
                    `t.${number}`
                >
            >().toEqualTypeOf<string | { a: string }>();
            expectTypeOf<
                ObjectDotPathValue<{ l: { a: string }[] }, `l.${number}.a`>
            >().toEqualTypeOf<string>();
            expectTypeOf<
                ObjectDotPathValue<{ l: { a: string }[] }, `l.${number}`>
            >().not.toEqualTypeOf<{ a: string } | string>();
        });

        it("reads an index signature's pattern as one key's value", () => {
            expectTypeOf<
                ObjectDotPathValue<
                    { r: Record<string, { x: number }> },
                    `r.${string}`
                >
            >().toEqualTypeOf<{ x: number }>();
            expectTypeOf<
                ObjectDotPathValue<
                    { r: Record<string, { x: number }> },
                    `r.${string}.x`
                >
            >().toEqualTypeOf<number>();
            expectTypeOf<
                ObjectDotPathValue<Record<number, string>, `${number}`>
            >().toEqualTypeOf<string>();
            expectTypeOf<
                ObjectDotPathValue<
                    Record<string, Record<string, number>>,
                    `${string}.${string}`
                >
            >().toEqualTypeOf<number>();
        });

        it("reads a literal path as ObjectResolvePath reads it", () => {
            expectTypeOf<
                ObjectDotPathValue<{ t: [string, { a: string }] }, "t.1">
            >().toEqualTypeOf<{ a: string }>();
            expectTypeOf<
                ObjectDotPathValue<{ "a.b": number; a: { b: string } }, "a.b">
            >().toEqualTypeOf<number>();
            expectTypeOf<
                ObjectDotPathValue<{ a: { b?: string } }, "a.b">
            >().toEqualTypeOf<string>();
        });

        // docs/php-parity/Arr/get.json, "get-dotted-key-below-the-top-level"
        it("reads a dotted key whole only at the top level", () => {
            expectTypeOf<
                ObjectDotPathValue<{ g: { "a.b": number } }, "g.a.b">
            >().toEqualTypeOf<never>();
        });

        it("reads past an optional segment and ends at a scalar or declared keys", () => {
            expectTypeOf<
                ObjectDotPathValue<{ l?: { a: string }[] }, `l.${number}`>
            >().toEqualTypeOf<{ a: string }>();
            expectTypeOf<
                ObjectDotPathValue<
                    { l: { a?: { b: string } }[] },
                    `l.${number}.a.b`
                >
            >().toEqualTypeOf<string>();
            expectTypeOf<
                ObjectDotPathValue<{ l: { a?: string }[] }, `l.${number}.a`>
            >().toEqualTypeOf<string>();
            expectTypeOf<
                ObjectDotPathValue<{ s: string }, `s.${number}`>
            >().toEqualTypeOf<never>();
            expectTypeOf<
                ObjectDotPathValue<{ o: { a: string } }, `o.${string}`>
            >().toEqualTypeOf<never>();
        });

        it("reads the paths ObjectDotPath lists through a recursive type", () => {
            type Rec = string | Rec[];

            expectTypeOf<
                ObjectDotPathValue<{ r: Rec }, `r.${number}`>
            >().toEqualTypeOf<Rec>();
            expectTypeOf<
                ObjectDotPathValue<{ r: Rec }, `r.${number}.${number}`>
            >().toEqualTypeOf<Rec>();
        });

        it("accepts a path whose type is a type parameter", () => {
            type Read = <T extends object, P extends ObjectDotPath<T>>(
                data: T,
                path: P,
            ) => ObjectDotPathValue<T, P>;
            const read = null as unknown as Read;

            expectTypeOf(read({ l: [{ a: "x" }] }, "l.0")).toEqualTypeOf<{
                a: string;
            }>();
        });
    });
});

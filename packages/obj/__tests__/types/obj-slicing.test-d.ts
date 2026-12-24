import * as Obj from "@tolki/obj";
import { describe, expectTypeOf, it } from "vitest";

import {
    abc,
    integerKeyed,
    listsByKey,
    mapOrList,
    mapUnion,
    maybeMap,
    NamedBag,
    numberList,
    numberMap,
    profile,
    unknownObject,
    user,
} from "./fixtures.js";

declare const maybeCount: number | undefined;

/** A collection-like operand, read through `all()`. */
declare const keyed: { all(): { x: number; y: number } };

/** A collection-like operand holding a list, read through `all()` by position. */
declare const listed: { all(): number[] };

describe("obj slicing type tests", () => {
    describe("take and slice", () => {
        it("keep the per-key types as optional", () => {
            expectTypeOf(Obj.take(abc, 2)).toEqualTypeOf<
                Partial<{ a: number; b: number; c: number }>
            >();
            expectTypeOf(Obj.slice(abc, 1, 1)).toEqualTypeOf<
                Partial<{ a: number; b: number; c: number }>
            >();
        });

        it("empty a list", () => {
            expectTypeOf(Obj.take(numberList, 1)).toEqualTypeOf<
                Record<string, never>
            >();
            expectTypeOf(Obj.slice(numberList, 0)).toEqualTypeOf<
                Record<string, never>
            >();
        });

        it("read a Map's values under string keys", () => {
            // A Map's keys are only known at runtime, so the kept keys are a string-keyed record.
            expectTypeOf(Obj.take(numberMap, 1)).toEqualTypeOf<
                Record<string, number>
            >();
            expectTypeOf(Obj.slice(numberMap, 0, 1)).toEqualTypeOf<
                Record<string, number>
            >();
            expectTypeOf(Obj.take(numberMap, 1)).not.toEqualTypeOf<
                Record<string, never>
            >();
        });

        it("read a union of Maps as its members' values combined", () => {
            expectTypeOf(Obj.take(mapUnion, 1)).toEqualTypeOf<
                Record<string, string | number>
            >();
            expectTypeOf(Obj.slice(mapUnion, 1)).toEqualTypeOf<
                Record<string, string | number>
            >();
        });

        it("answer the widest row, not an empty one, for a Map that may be missing or a list", () => {
            // Neither the Map row nor the empty-result row takes `Map | undefined` or `Map | list`;
            // the widest row's result is the one that holds for the Map's entries.
            expectTypeOf(Obj.take(maybeMap, 1)).toEqualTypeOf<
                Record<string, unknown>
            >();
            expectTypeOf(Obj.slice(maybeMap, 1)).toEqualTypeOf<
                Record<string, unknown>
            >();
            expectTypeOf(Obj.take(mapOrList, 1)).toEqualTypeOf<
                Record<string, unknown>
            >();
            expectTypeOf(Obj.slice(mapOrList, 1)).toEqualTypeOf<
                Record<string, unknown>
            >();
        });
    });

    describe("skipUntil, skipWhile, takeUntil and takeWhile", () => {
        it("keep the per-key types as optional for a value or a callback", () => {
            type Abc = Partial<{ a: number; b: number; c: number }>;

            expectTypeOf(Obj.skipUntil(abc, 2)).toEqualTypeOf<Abc>();
            expectTypeOf(Obj.skipWhile(abc, 1)).toEqualTypeOf<Abc>();
            expectTypeOf(
                Obj.takeUntil(abc, (value) => value > 2),
            ).toEqualTypeOf<Abc>();
            expectTypeOf(
                Obj.takeWhile(abc, (value) => value < 3),
            ).toEqualTypeOf<Abc>();
        });

        it("type the callback's value and key, handing integer-like keys over as numbers", () => {
            Obj.skipUntil(abc, (value, key) => {
                expectTypeOf(value).toEqualTypeOf<number>();
                expectTypeOf(key).toEqualTypeOf<"a" | "b" | "c">();

                return "0";
            });
            Obj.skipWhile(integerKeyed, (value, key) => {
                expectTypeOf(value).toEqualTypeOf<string>();
                expectTypeOf(key).toEqualTypeOf<0 | 1 | "name">();

                return [];
            });
            Obj.takeUntil(profile, (_value, key) => {
                expectTypeOf(key).toEqualTypeOf<
                    "name" | "nick" | "boss" | "age"
                >();

                return false;
            });
            Obj.takeWhile(integerKeyed, (_value, key) => {
                expectTypeOf(key).toEqualTypeOf<0 | 1 | "name">();

                return true;
            });
        });

        it("answer the widest row for a value of another type, which no item is identical to", () => {
            expectTypeOf(Obj.skipUntil(abc, "2")).toEqualTypeOf<
                Record<string, unknown>
            >();
            expectTypeOf(Obj.takeWhile(abc, "1")).toEqualTypeOf<
                Record<string, unknown>
            >();
        });

        it("empty a list", () => {
            expectTypeOf(Obj.skipUntil(numberList, 1)).toEqualTypeOf<
                Record<string, never>
            >();
            expectTypeOf(Obj.takeWhile(numberList, 1)).toEqualTypeOf<
                Record<string, never>
            >();
        });

        it("read a Map's values under string keys, casting a callback's key as PHP would", () => {
            expectTypeOf(Obj.skipUntil(numberMap, 1)).toEqualTypeOf<
                Record<string, number>
            >();
            expectTypeOf(
                Obj.skipWhile(numberMap, (value, key) => {
                    expectTypeOf(value).toEqualTypeOf<number>();
                    expectTypeOf(key).toEqualTypeOf<string | number>();

                    return true;
                }),
            ).toEqualTypeOf<Record<string, number>>();
            expectTypeOf(Obj.takeUntil(mapUnion, 1)).toEqualTypeOf<
                Record<string, string | number>
            >();
            Obj.takeWhile(mapUnion, (value, key) => {
                expectTypeOf(value).toEqualTypeOf<string | number>();
                expectTypeOf(key).toEqualTypeOf<string | number>();

                return true;
            });
        });

        it("answer the widest row for a Map that may be missing or a list, and for unknown data", () => {
            expectTypeOf(Obj.skipUntil(maybeMap, "c")).toEqualTypeOf<
                Record<string, unknown>
            >();
            expectTypeOf(Obj.takeUntil(mapOrList, "c")).toEqualTypeOf<
                Record<string, unknown>
            >();
            expectTypeOf(Obj.takeWhile(unknownObject, 1)).toEqualTypeOf<
                Record<string, unknown>
            >();
            Obj.skipWhile(unknownObject, (value, key) => {
                expectTypeOf(value).toEqualTypeOf<unknown>();
                expectTypeOf(key).toEqualTypeOf<string | number>();

                return true;
            });
        });
    });

    describe("chunk", () => {
        it("keeps keys by default", () => {
            expectTypeOf(Obj.chunk(abc, 2)).toEqualTypeOf<
                Record<number, Partial<{ a: number; b: number; c: number }>>
            >();
        });

        it("renumbers chunk keys when preserveKeys is false", () => {
            expectTypeOf(Obj.chunk(abc, 2, false)).toEqualTypeOf<
                Record<number, Record<number, number>>
            >();
        });

        it("accepts a boolean variable", () => {
            const preserve: boolean = Math.random() > 0.5;

            expectTypeOf(Obj.chunk(abc, 2, preserve)).toEqualTypeOf<
                Record<
                    number,
                    | Partial<{ a: number; b: number; c: number }>
                    | Record<number, number>
                >
            >();
        });

        it("returns no chunks for a list", () => {
            expectTypeOf(Obj.chunk(numberList, 2)).toEqualTypeOf<
                Record<number, never>
            >();
        });

        it("chunks a Map's values under string keys, or renumbered ones", () => {
            // A Map's keys are only known at runtime, so a kept-key chunk is a string-keyed record.
            expectTypeOf(Obj.chunk(numberMap, 2)).toEqualTypeOf<
                Record<number, Record<string, number>>
            >();
            expectTypeOf(Obj.chunk(numberMap, 2, true)).toEqualTypeOf<
                Record<number, Record<string, number>>
            >();
            expectTypeOf(Obj.chunk(numberMap, 2, false)).toEqualTypeOf<
                Record<number, Record<number, number>>
            >();
        });

        it("chunks a union of Maps, and answers the widest row for a Map in any other union", () => {
            expectTypeOf(Obj.chunk(mapUnion, 2)).toEqualTypeOf<
                Record<number, Record<string, string | number>>
            >();
            expectTypeOf(Obj.chunk(mapUnion, 2, false)).toEqualTypeOf<
                Record<number, Record<number, string | number>>
            >();
            expectTypeOf(Obj.chunk(maybeMap, 2)).toEqualTypeOf<
                Record<number, Record<string, unknown>>
            >();
            expectTypeOf(Obj.chunk(mapOrList, 2)).toEqualTypeOf<
                Record<number, Record<string, unknown>>
            >();
        });
    });

    describe("chunkWhile and chunkBy", () => {
        it("type the callback and return key-preserving chunks", () => {
            const whileResult = Obj.chunkWhile(
                { a: 1, b: 2 },
                (value, key, chunk) => {
                    expectTypeOf(value).toEqualTypeOf<number>();
                    expectTypeOf(key).toEqualTypeOf<"a" | "b">();
                    expectTypeOf(chunk).toEqualTypeOf<
                        Partial<{ a: number; b: number }>
                    >();

                    return true;
                },
            );

            expectTypeOf(whileResult).toEqualTypeOf<
                Record<number, Partial<{ a: number; b: number }>>
            >();
        });

        it("group by a callback or a key", () => {
            expectTypeOf(
                Obj.chunkBy({ a: { p: 1 } }, (value, key) => {
                    expectTypeOf(value).toEqualTypeOf<{ p: number }>();
                    expectTypeOf(key).toEqualTypeOf<"a">();

                    return value.p;
                }),
            ).toEqualTypeOf<Record<number, Partial<{ a: { p: number } }>>>();
            expectTypeOf(Obj.chunkBy({ a: { p: 1 } }, "p")).toEqualTypeOf<
                Record<number, Partial<{ a: { p: number } }>>
            >();
        });

        it("hand integer-like keys over as numbers", () => {
            Obj.chunkWhile(integerKeyed, (_value, key) => {
                expectTypeOf(key).toEqualTypeOf<0 | 1 | "name">();

                return true;
            });
        });

        it("walk a Map, casting its key as PHP would", () => {
            // A Map<string, …> key "2" reaches the callback as 2, as PHP casts it.
            expectTypeOf(
                Obj.chunkWhile(numberMap, (value, key, chunk) => {
                    expectTypeOf(value).toEqualTypeOf<number>();
                    expectTypeOf(key).toEqualTypeOf<string | number>();
                    expectTypeOf(chunk).toEqualTypeOf<Record<string, number>>();

                    return true;
                }),
            ).toEqualTypeOf<Record<number, Record<string, number>>>();
            expectTypeOf(
                Obj.chunkBy(new Map([[2, { p: 1 }]]), (value, key) => {
                    expectTypeOf(value).toEqualTypeOf<{ p: number }>();
                    expectTypeOf(key).toEqualTypeOf<number>();

                    return value.p;
                }),
            ).toEqualTypeOf<Record<number, Record<string, { p: number }>>>();
            expectTypeOf(Obj.chunkBy(numberMap, "p")).toEqualTypeOf<
                Record<number, Record<string, number>>
            >();
        });
    });

    describe("first and last", () => {
        it("return the value type or null", () => {
            expectTypeOf(Obj.first(abc)).toEqualTypeOf<number | null>();
            expectTypeOf(Obj.last(abc)).toEqualTypeOf<number | null>();
        });

        it("read a collection's items through all()", () => {
            expectTypeOf(Obj.first(keyed)).toEqualTypeOf<number | null>();
            expectTypeOf(Obj.last(keyed)).toEqualTypeOf<number | null>();
        });

        it("read a collection's list through all(), handing the callback each position", () => {
            expectTypeOf(Obj.first(listed)).toEqualTypeOf<number | null>();
            expectTypeOf(Obj.last(listed, null, "none")).toEqualTypeOf<
                number | string
            >();
            Obj.first(listed, (value, key) => {
                expectTypeOf(value).toEqualTypeOf<number>();
                expectTypeOf(key).toEqualTypeOf<number>();

                return true;
            });
        });

        it("replace null with the default's type", () => {
            expectTypeOf(Obj.first({ a: 1 }, null, "fallback")).toEqualTypeOf<
                number | string
            >();
            expectTypeOf(
                Obj.last(
                    abc,
                    (value) => value > 5,
                    () => "none",
                ),
            ).toEqualTypeOf<number | string>();
        });

        it("type the callback's value and key", () => {
            Obj.first(profile, (value, key) => {
                expectTypeOf(value).toEqualTypeOf<
                    string | { name: string } | number | null | undefined
                >();
                expectTypeOf(key).toEqualTypeOf<
                    "name" | "nick" | "boss" | "age"
                >();

                return true;
            });
        });

        it("walk a Map and return the default for a list", () => {
            expectTypeOf(
                Obj.first(numberMap, (value, key) => value > 0 && key !== ""),
            ).toEqualTypeOf<number | null>();
            expectTypeOf(Obj.last(numberMap, null, "fallback")).toEqualTypeOf<
                number | string
            >();
            expectTypeOf(
                Obj.first(numberList, null, "d"),
            ).toEqualTypeOf<string>();
        });

        it("walk a union of Maps, and answer unknown for a Map in any other union", () => {
            expectTypeOf(Obj.first(mapUnion)).toEqualTypeOf<
                string | number | null
            >();
            Obj.last(mapUnion, (value, key) => {
                expectTypeOf(value).toEqualTypeOf<string | number>();
                expectTypeOf(key).toEqualTypeOf<string | number>();

                return true;
            });
            // Not null: the Map's first value comes back.
            expectTypeOf(Obj.first(maybeMap)).toEqualTypeOf<unknown>();
            expectTypeOf(Obj.last(mapOrList)).toEqualTypeOf<unknown>();
        });

        it("fall back to unknown for unknown data", () => {
            expectTypeOf(Obj.first(unknownObject)).toEqualTypeOf<unknown>();
        });
    });

    describe("random", () => {
        it("returns one value without a count, since an empty object throws", () => {
            expectTypeOf(Obj.random(abc)).toEqualTypeOf<number>();
        });

        it("renumbers picked values unless keys are preserved", () => {
            expectTypeOf(Obj.random(abc, 2)).toEqualTypeOf<
                Record<number, number>
            >();
            expectTypeOf(Obj.random(abc, 2, false)).toEqualTypeOf<
                Record<number, number>
            >();
            expectTypeOf(Obj.random(abc, 2, true)).toEqualTypeOf<
                Partial<{ a: number; b: number; c: number }>
            >();
        });

        it("covers both shapes for a boolean variable", () => {
            const preserve: boolean = Math.random() > 0.5;

            expectTypeOf(Obj.random(abc, 2, preserve)).toEqualTypeOf<
                | Partial<{ a: number; b: number; c: number }>
                | Record<number, number>
            >();
        });

        it("keeps the typed rows for a forwarded nullable count", () => {
            // A caller forwarding an optional count used to drop to the `unknown` row.
            // `maybeCount` is declared, not initialized: a const with a literal
            // initializer narrows back to `number` and would not exercise the row.
            expectTypeOf(Obj.random(abc, maybeCount)).toEqualTypeOf<
                | number
                | Partial<{ a: number; b: number; c: number }>
                | Record<number, number>
            >();
        });

        it("picks a Map's values instead of answering the NonObjectItems row", () => {
            expectTypeOf(Obj.random(numberMap)).toEqualTypeOf<number>();
            expectTypeOf(Obj.random(numberMap, 1)).toEqualTypeOf<
                Record<number, number>
            >();
            expectTypeOf(Obj.random(numberMap, 1, false)).toEqualTypeOf<
                Record<number, number>
            >();
            expectTypeOf(Obj.random(numberMap, 1, true)).toEqualTypeOf<
                Record<string, number>
            >();
            expectTypeOf(
                Obj.random(numberMap, 1),
            ).not.toEqualTypeOf<null | Record<string, never>>();
        });

        it("covers a Map's shapes for a boolean variable or a forwarded nullable count", () => {
            const preserve: boolean = Math.random() > 0.5;

            expectTypeOf(Obj.random(numberMap, 1, preserve)).toEqualTypeOf<
                Record<string, number> | Record<number, number>
            >();
            expectTypeOf(Obj.random(numberMap, maybeCount)).toEqualTypeOf<
                number | Record<string, number> | Record<number, number>
            >();
        });

        it("picks from a union of Maps, and answers unknown for a Map in any other union", () => {
            expectTypeOf(Obj.random(mapUnion)).toEqualTypeOf<string | number>();
            expectTypeOf(Obj.random(mapUnion, 2)).toEqualTypeOf<
                Record<number, string | number>
            >();
            // Not `null | Record<string, never>`: the Map's values are picked.
            expectTypeOf(Obj.random(maybeMap)).toEqualTypeOf<unknown>();
            expectTypeOf(Obj.random(mapOrList, 2)).toEqualTypeOf<unknown>();
        });
    });

    describe("shuffle and reverse", () => {
        it("shuffle renumbers the values", () => {
            expectTypeOf(Obj.shuffle(user)).toEqualTypeOf<
                Record<number, string | number | { city: string; zip: number }>
            >();
        });

        it("reverse keeps string keys and widens integer-keyed data", () => {
            expectTypeOf(Obj.reverse(abc)).toEqualTypeOf<{
                a: number;
                b: number;
                c: number;
            }>();
            expectTypeOf(Obj.reverse(integerKeyed)).toEqualTypeOf<
                Record<string | number, string>
            >();
        });

        it("reverse reads a Map's values under string keys", () => {
            expectTypeOf(Obj.reverse(numberMap)).toEqualTypeOf<
                Record<string, number>
            >();
        });

        it("reverse reads a union of Maps, and answers the widest row for a Map in any other union", () => {
            expectTypeOf(Obj.reverse(mapUnion)).toEqualTypeOf<
                Record<string, string | number>
            >();
            expectTypeOf(Obj.reverse(maybeMap)).toEqualTypeOf<
                Record<string, unknown>
            >();
            expectTypeOf(Obj.reverse(mapOrList)).toEqualTypeOf<
                Record<string, unknown>
            >();
        });
    });

    describe("flatten", () => {
        it("reaches the leaves at full depth", () => {
            expectTypeOf(Obj.flatten(listsByKey)).toEqualTypeOf<number[]>();
            expectTypeOf(
                Obj.flatten({ a: { x: "s" }, b: [[true]] }),
            ).toEqualTypeOf<(string | boolean)[]>();
        });

        it("widens to every reachable value for an explicit depth", () => {
            expectTypeOf(Obj.flatten(listsByKey, 1)).toEqualTypeOf<
                (number[] | number)[]
            >();
        });

        it("keeps a Date whole and reads a Collection-like item through all()", () => {
            expectTypeOf(
                Obj.flatten({ d: new Date(0), c: { all: () => [1, 2] } }),
            ).toEqualTypeOf<(Date | number)[]>();
            expectTypeOf(
                Obj.flatten({ c: { all: () => [[1]] } }, 1),
            ).toEqualTypeOf<
                ({ all: () => number[][] } | number[] | number)[]
            >();
        });

        it("flattens the Map an item's all() gives to its values, and keeps an item that is itself a Map", () => {
            expectTypeOf(Obj.flatten({ q: new NamedBag() })).toEqualTypeOf<
                number[]
            >();
            expectTypeOf(Obj.flatten({ q: new NamedBag() }, 1)).toEqualTypeOf<
                (NamedBag | number)[]
            >();
            expectTypeOf(Obj.flatten({ q: new Map([["x", 1]]) })).toEqualTypeOf<
                Map<string, number>[]
            >();
        });

        it("reads a Map's values as it reads a record's", () => {
            expectTypeOf(Obj.flatten(new Map([["a", [1, 2]]]))).toEqualTypeOf<
                number[]
            >();
            expectTypeOf(
                Obj.flatten(new Map([["a", [1, 2]]]), 1),
            ).toEqualTypeOf<(number[] | number)[]>();
        });

        it("falls back for unknown data", () => {
            expectTypeOf(Obj.flatten(unknownObject)).toEqualTypeOf<unknown[]>();
        });
    });
});

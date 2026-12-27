import { defineEnum } from "@tolki/enum";
import * as Obj from "@tolki/obj";
import type { UndotObjectValue } from "@tolki/types";
import { describe, expectTypeOf, it } from "vitest";

import {
    abc,
    bareObject,
    integerKeyed,
    mapOrList,
    mapUnion,
    numberList,
    numberMap,
    type Row,
    rowsById,
    unknownObject,
    user,
} from "./fixtures.js";

/** Rows whose key field may be missing. */
declare const maybeIds: Record<"a" | "b", { id?: number }>;

/** Callbacks that answer a key `keyBy` can only throw for. */
declare const refused: {
    list: () => string[];
    readonlyList: () => readonly string[];
    tuple: () => [string, number];
    map: () => Map<string, number>;
    readonlyMap: () => ReadonlyMap<string, number>;
    set: () => Set<string>;
    readonlySet: () => ReadonlySet<string>;
    maybeMap: () => string | Map<string, number>;
};

/** An object that prints itself, as PHP's `Stringable` does. */
declare class Label {
    size: number;
    constructor(name: string);
    toString(): string;
}

describe("obj keying type tests", () => {
    describe("keyBy", () => {
        it("keys rows by a field's value as PHP stores that key, keeping the row type", () => {
            expectTypeOf(Obj.keyBy(rowsById, "id")).toEqualTypeOf<
                Record<number, Row>
            >();
            // A string value such as "10" is stored as the integer 10.
            expectTypeOf(Obj.keyBy(rowsById, "name")).toEqualTypeOf<
                Record<string | number, Row>
            >();
            // A row without the field is keyed by null, which PHP stores as "".
            expectTypeOf(Obj.keyBy(maybeIds, "id")).toEqualTypeOf<
                Record<number | "", { id?: number }>
            >();
        });

        it("keys by an array path", () => {
            const users = { r1: { user: { id: 1 } } };
            const mapped = new Map([["r1", { user: { id: 1 } }]]);

            expectTypeOf(Obj.keyBy(users, ["user", "id"])).toEqualTypeOf<
                Record<string | number, { user: { id: number } }>
            >();
            expectTypeOf(Obj.keyBy(mapped, ["user", "id"])).toEqualTypeOf<
                Record<string | number, { user: { id: number } }>
            >();
            expectTypeOf<{ user: string }>().not.toExtend<
                Parameters<typeof Obj.keyBy>[1]
            >();
        });

        it("keeps plain keys for an array path over a row with an any field", () => {
            const rows = {} as Record<
                string,
                { user: { id: number }; meta: any }
            >;

            expectTypeOf(Obj.keyBy(rows, ["user", "id"])).toEqualTypeOf<
                Record<string | number, (typeof rows)[string]>
            >();
        });

        it("keys rows by a callback's answer as PHP stores that key", () => {
            expectTypeOf(Obj.keyBy(rowsById, (row) => row.id)).toEqualTypeOf<
                Record<number, Row>
            >();
            expectTypeOf(
                Obj.keyBy(rowsById, (row) => (row.id > 1 ? null : 1.5)),
            ).toEqualTypeOf<Record<number | "", Row>>();
        });

        it("takes a callback that returns a Stringable or a boolean", () => {
            expectTypeOf(
                Obj.keyBy(rowsById, (row) => ({ toString: () => row.name })),
            ).toEqualTypeOf<Record<string | number, Row>>();
            expectTypeOf(
                Obj.keyBy(rowsById, (row) => row.id > 1),
            ).toEqualTypeOf<Record<0 | 1, Row>>();
            // The control: a number stays a numeric key.
            expectTypeOf(Obj.keyBy(rowsById, (row) => row.id)).toEqualTypeOf<
                Record<number, Row>
            >();
            expectTypeOf(
                Obj.keyBy(rowsById, (row) => row.id),
            ).not.toEqualTypeOf<Record<string | number, Row>>();
        });

        it("takes a callback that returns an enum case", () => {
            const Status = defineEnum({
                A: 1,
                B: 2,
                backed: true,
                _cases: ["A", "B"],
            } as const);

            expectTypeOf(
                Obj.keyBy(rowsById, () => Status.from(2)),
            ).toEqualTypeOf<Record<string | number, Row>>();
        });

        it("takes a date as the key, as it does any object with a text", () => {
            const rows = { a: { id: 1, at: new Date(0) } };
            type Dated = { id: number; at: Date };
            const date = () => new Date(0);

            expectTypeOf(Obj.keyBy(rows, "at")).toEqualTypeOf<
                Record<string | number, Dated>
            >();
            expectTypeOf(Obj.keyBy(rows, (row) => row.at)).toEqualTypeOf<
                Record<string | number, Dated>
            >();
            expectTypeOf(Obj.keyBy(numberMap, date)).toEqualTypeOf<
                Record<string | number, number>
            >();
            expectTypeOf(Obj.keyBy(mapUnion, date)).toEqualTypeOf<
                Record<string | number, string | number>
            >();
            expectTypeOf(Obj.keyBy(unknownObject, date)).toEqualTypeOf<
                Record<string, unknown>
            >();
            // The control: a number under the same rows stays a numeric key.
            expectTypeOf(Obj.keyBy(rows, "id")).not.toEqualTypeOf<
                Record<string | number, Dated>
            >();
        });

        it("takes a path or an object-keying callback held in one value", () => {
            const label = () => ({ toString: () => "a" });
            const keyer = "id" as "id" | typeof label;

            expectTypeOf(Obj.keyBy(rowsById, keyer)).toEqualTypeOf<
                Record<string | number, Row>
            >();
        });

        it("takes an object key over a Map, a union of Maps included", () => {
            const label = () => ({ toString: () => "a" });
            const keyer = "a" as "a" | typeof label;

            expectTypeOf(Obj.keyBy(numberMap, label)).toEqualTypeOf<
                Record<string | number, number>
            >();
            expectTypeOf(Obj.keyBy(numberMap, keyer)).toEqualTypeOf<
                Record<string | number, number>
            >();
            expectTypeOf(Obj.keyBy(mapUnion, label)).toEqualTypeOf<
                Record<string | number, string | number>
            >();
            expectTypeOf(Obj.keyBy(mapUnion, keyer)).toEqualTypeOf<
                Record<string | number, string | number>
            >();
        });

        it("takes an object key over a list, a list or Map, and unknown data", () => {
            const label = () => ({ toString: () => "a" });

            expectTypeOf(Obj.keyBy(numberList, label)).toEqualTypeOf<
                Record<string, never>
            >();
            expectTypeOf(Obj.keyBy(mapOrList, label)).toEqualTypeOf<
                Record<string, unknown>
            >();
            expectTypeOf(Obj.keyBy(unknownObject, label)).toEqualTypeOf<
                Record<string, unknown>
            >();
        });

        it("takes an array path over a union of Maps, a list, a list or Map, and unknown data", () => {
            const path = ["user", "id"];

            expectTypeOf(Obj.keyBy(mapUnion, path)).toEqualTypeOf<
                Record<string | number, string | number>
            >();
            expectTypeOf(Obj.keyBy(numberList, path)).toEqualTypeOf<
                Record<string, never>
            >();
            expectTypeOf(Obj.keyBy(mapOrList, path)).toEqualTypeOf<
                Record<string, unknown>
            >();
            expectTypeOf(Obj.keyBy(unknownObject, path)).toEqualTypeOf<
                Record<string, unknown>
            >();
        });

        it("types the callback's row and key", () => {
            Obj.keyBy(rowsById, (row, key) => {
                expectTypeOf(row).toEqualTypeOf<Row>();
                expectTypeOf(key).toEqualTypeOf<"r1" | "r2">();

                return row.id;
            });
        });

        it("keys by a boolean the way PHP does, and under a symbol a callback returns", () => {
            const sym = Symbol("k");

            expectTypeOf(
                Obj.keyBy(rowsById, (row) => row.id > 1),
            ).toEqualTypeOf<Record<0 | 1, Row>>();
            expectTypeOf(Obj.keyBy(rowsById, () => sym)).toEqualTypeOf<{
                [sym]?: Row;
            }>();
            expectTypeOf(
                Obj.keyBy(rowsById, (row) => (row.id > 1 ? sym : row.name)),
            ).toEqualTypeOf<Record<string | number, Row> & { [sym]?: Row }>();
            expectTypeOf(Obj.keyBy(rowsById, () => sym)[sym]).toEqualTypeOf<
                Row | undefined
            >();
            expectTypeOf(
                Obj.keyBy({ a: { id: sym } }, "id")[sym],
            ).toEqualTypeOf<{ id: symbol } | undefined>();
        });

        it("refuses a callback whose key can only throw", () => {
            // @ts-expect-error - an array is no key.
            Obj.keyBy(rowsById, refused.list);
            // @ts-expect-error - a read-only array is no key.
            Obj.keyBy(rowsById, refused.readonlyList);
            // @ts-expect-error - a tuple is no key.
            Obj.keyBy(rowsById, refused.tuple);
            // @ts-expect-error - a Map is no key.
            Obj.keyBy(rowsById, refused.map);
            // @ts-expect-error - a read-only Map is no key.
            Obj.keyBy(rowsById, refused.readonlyMap);
            // @ts-expect-error - a Set is no key.
            Obj.keyBy(rowsById, refused.set);
            // @ts-expect-error - a read-only Set is no key.
            Obj.keyBy(rowsById, refused.readonlySet);
        });

        it("refuses such a callback over a Map", () => {
            // @ts-expect-error - an array is no key.
            Obj.keyBy(numberMap, refused.list);
            // @ts-expect-error - a read-only array is no key.
            Obj.keyBy(numberMap, refused.readonlyList);
            // @ts-expect-error - a tuple is no key.
            Obj.keyBy(numberMap, refused.tuple);
            // @ts-expect-error - a Map is no key.
            Obj.keyBy(numberMap, refused.map);
            // @ts-expect-error - a read-only Map is no key.
            Obj.keyBy(numberMap, refused.readonlyMap);
            // @ts-expect-error - a Set is no key.
            Obj.keyBy(numberMap, refused.set);
            // @ts-expect-error - a read-only Set is no key.
            Obj.keyBy(numberMap, refused.readonlySet);
        });

        it("refuses such a callback over unknown data", () => {
            // @ts-expect-error - an array is no key.
            Obj.keyBy(unknownObject, refused.list);
            // @ts-expect-error - a read-only array is no key.
            Obj.keyBy(unknownObject, refused.readonlyList);
            // @ts-expect-error - a tuple is no key.
            Obj.keyBy(unknownObject, refused.tuple);
            // @ts-expect-error - a Map is no key.
            Obj.keyBy(unknownObject, refused.map);
            // @ts-expect-error - a read-only Map is no key.
            Obj.keyBy(unknownObject, refused.readonlyMap);
            // @ts-expect-error - a Set is no key.
            Obj.keyBy(unknownObject, refused.set);
            // @ts-expect-error - a read-only Set is no key.
            Obj.keyBy(unknownObject, refused.readonlySet);
        });

        it("refuses such a callback over a union of Maps, a list, and a list or Map", () => {
            // @ts-expect-error - an array is no key.
            Obj.keyBy(mapUnion, refused.list);
            // @ts-expect-error - a read-only Map is no key.
            Obj.keyBy(mapUnion, refused.readonlyMap);
            // @ts-expect-error - a read-only Set is no key.
            Obj.keyBy(mapUnion, refused.readonlySet);
            // @ts-expect-error - an array is no key.
            Obj.keyBy(numberList, refused.list);
            // @ts-expect-error - a read-only Map is no key.
            Obj.keyBy(numberList, refused.readonlyMap);
            // @ts-expect-error - a read-only Set is no key.
            Obj.keyBy(numberList, refused.readonlySet);
            // @ts-expect-error - an array is no key.
            Obj.keyBy(mapOrList, refused.list);
            // @ts-expect-error - a read-only Map is no key.
            Obj.keyBy(mapOrList, refused.readonlyMap);
            // @ts-expect-error - a read-only Set is no key.
            Obj.keyBy(mapOrList, refused.readonlySet);
        });

        it("refuses such a callback in a union with a key, or beside a path", () => {
            const keyer = "id" as "id" | typeof refused.map;

            // @ts-expect-error - a Map is no key.
            Obj.keyBy(rowsById, refused.maybeMap);
            // @ts-expect-error - a Map is no key.
            Obj.keyBy(rowsById, keyer);
            // @ts-expect-error - a Map is no key.
            Obj.keyBy(numberMap, keyer);
            // @ts-expect-error - a Map is no key.
            Obj.keyBy(mapUnion, keyer);
        });

        it("takes a class instance, any, undefined and a union of keys", () => {
            const label = () => new Label("a");
            const missing = () => undefined;
            const anything = (): any => 1;
            const mixed = (row: Row) =>
                row.id > 1 ? new Label("a") : row.id > 0 ? null : false;

            expectTypeOf(Obj.keyBy(rowsById, label)).toEqualTypeOf<
                Record<string | number, Row>
            >();
            expectTypeOf(Obj.keyBy(numberMap, label)).toEqualTypeOf<
                Record<string | number, number>
            >();
            expectTypeOf(Obj.keyBy(rowsById, missing)).toEqualTypeOf<
                Record<"", Row>
            >();
            expectTypeOf(Obj.keyBy(rowsById, anything)).toEqualTypeOf<
                Record<any, Row> & { [x: string]: Row | undefined }
            >();
            expectTypeOf(Obj.keyBy(rowsById, mixed)).toEqualTypeOf<
                Record<string | number, Row>
            >();
        });

        it("takes a callback whose key type is the caller's own", () => {
            const index = <T extends object, K extends string>(
                object: () => T,
                text: () => K,
            ) => [Obj.keyBy(rowsById, object), Obj.keyBy(rowsById, text)];

            expectTypeOf(index).returns.toBeArray();
        });

        it("takes a field or a callback held in one value", () => {
            const keyer = "name" as "name" | ((row: Row) => number);

            expectTypeOf(Obj.keyBy(rowsById, keyer)).toEqualTypeOf<
                Record<string | number, Row>
            >();
        });

        it("empties a list and falls back for unknown data", () => {
            expectTypeOf(Obj.keyBy(numberList, "id")).toEqualTypeOf<
                Record<string, never>
            >();
            expectTypeOf(Obj.keyBy(unknownObject, "id")).toEqualTypeOf<
                Record<string, unknown>
            >();
        });

        it("keys a Map's items, handing the callback each key PHP stores", () => {
            const rows = new Map([[2, { id: "r" }]]);

            expectTypeOf(Obj.keyBy(rows, "id")).toEqualTypeOf<
                Record<string | number, { id: string }>
            >();
            Obj.keyBy(rows, (row, key) => {
                expectTypeOf(row).toEqualTypeOf<{ id: string }>();
                expectTypeOf(key).toEqualTypeOf<number>();

                return row.id;
            });
            // A Map<string, …> key "2" reaches the callback as 2, as PHP casts it.
            Obj.keyBy(numberMap, (value, key) => {
                expectTypeOf(value).toEqualTypeOf<number>();
                expectTypeOf(key).toEqualTypeOf<string | number>();

                return key;
            });
            Obj.keyBy(
                new Map<"10" | "x", { id: number }>([["10", { id: 1 }]]),
                (_row, key) => {
                    expectTypeOf(key).toEqualTypeOf<10 | "x">();

                    return key;
                },
            );
        });

        it("keeps a symbol a callback returns for a Map as a key", () => {
            const sym = Symbol("k");

            expectTypeOf(
                Obj.keyBy(new Map([["a", { id: 1 }]]), () => sym),
            ).toEqualTypeOf<{ [sym]?: { id: number } }>();
        });
    });

    describe("pluck", () => {
        it("keys by a date as by any object with a text", () => {
            const rows = { a: { id: 1, at: new Date(0) } };

            expectTypeOf(Obj.pluck(rows, "id", "at")).toEqualTypeOf<
                Record<string | number, number>
            >();
            expectTypeOf(Obj.pluck(rows, "id", (row) => row.at)).toEqualTypeOf<
                Record<string | number, number>
            >();
            // The control: without a key, the result is a list.
            expectTypeOf(Obj.pluck(rows, "id")).not.toEqualTypeOf<
                Record<string | number, number>
            >();
        });
    });

    describe("prependKeysWith", () => {
        it("prefixes every key, including integer-like ones", () => {
            expectTypeOf(Obj.prependKeysWith(abc, "item_")).toEqualTypeOf<{
                item_a: number;
                item_b: number;
                item_c: number;
            }>();
            expectTypeOf(Obj.prependKeysWith(integerKeyed, "k")).toEqualTypeOf<{
                k0: string;
                k1: string;
                kname: string;
            }>();
        });

        it("keeps the key suffix for a widened prefix", () => {
            const prefix: string = "p";

            expectTypeOf(Obj.prependKeysWith({ a: 1 }, prefix)).toEqualTypeOf<{
                [x: `${string}a`]: number;
            }>();
        });

        it("keeps a Map's values under the string keys it builds", () => {
            expectTypeOf(
                Obj.prependKeysWith(new Map([[2, "c"]]), "k"),
            ).toEqualTypeOf<Record<string, string>>();
        });
    });

    describe("flip", () => {
        it("swaps literal keys and values", () => {
            expectTypeOf(Obj.flip({ name: "taylor" } as const)).toEqualTypeOf<{
                taylor: "name";
            }>();
        });

        it("collects keys that share a value type", () => {
            expectTypeOf(Obj.flip({ a: "x", b: "y" })).toEqualTypeOf<{
                [x: string]: "a" | "b";
            }>();
        });

        it("hands integer-like keys back as numbers", () => {
            expectTypeOf(Obj.flip({ 0: "zero" } as const)).toEqualTypeOf<{
                zero: 0;
            }>();
        });

        it("hands a Map's keys back as the keys PHP stores", () => {
            expectTypeOf(Obj.flip(new Map([[2, "c"]]))).toEqualTypeOf<
                Record<string, number>
            >();
            expectTypeOf(Obj.flip(new Map([["a", "x"]]))).toEqualTypeOf<
                Record<string, string | number>
            >();
        });
    });

    describe("dot", () => {
        it("keys every reachable value by its dot path", () => {
            expectTypeOf(Obj.dot(user)).toEqualTypeOf<
                Record<string, string | number | { city: string; zip: number }>
            >();
        });

        it("reads a nested keyless object type as reaching anything", () => {
            expectTypeOf(Obj.dot({ a: { b: 1 } as object })).toEqualTypeOf<
                Record<string, unknown>
            >();
        });

        it("keeps an undefined leaf a declared type allows", () => {
            expectTypeOf(
                Obj.dot({ a: { b: 1 as number | undefined } }),
            ).toEqualTypeOf<
                Record<string, { b: number | undefined } | number | undefined>
            >();
        });

        it("keys a Map's reachable values by their dot paths", () => {
            expectTypeOf(
                Obj.dot(new Map([[2, { city: "NYC" }]])),
            ).toEqualTypeOf<Record<string, string | { city: string }>>();
            expectTypeOf(Obj.dot(new Map([["a", 1]]), "p", 1)).toEqualTypeOf<
                Record<string, number>
            >();
        });

        it("empties a list and falls back for unknown data", () => {
            expectTypeOf(Obj.dot(numberList)).toEqualTypeOf<
                Record<string, never>
            >();
            expectTypeOf(Obj.dot(unknownObject)).toEqualTypeOf<
                Record<string, unknown>
            >();
        });
    });

    describe("undot", () => {
        it("nests the values it was given", () => {
            expectTypeOf(Obj.undot({ "a.b": 1, c: 2 })).toEqualTypeOf<
                Record<string, UndotObjectValue<number>>
            >();
        });

        it("types a list's entries under their indexes", () => {
            expectTypeOf(Obj.undot(numberList)).toEqualTypeOf<
                Record<number, unknown>
            >();
        });

        it("nests a Map's values as it nests a record's", () => {
            expectTypeOf(Obj.undot(new Map([["a.b", 1]]))).toEqualTypeOf<
                Record<string, UndotObjectValue<number>>
            >();
        });
    });

    describe("the bare object row", () => {
        // `keyof object` is empty, so ObjectValue/ObjectKey collapse to `never` and every
        // row built on them answered a type nothing can inhabit. The runtime still walks whatever
        // entries the value carries, so the answer is the widest sound one.
        it("keeps keyBy usable for data typed as the bare object", () => {
            expectTypeOf(Obj.keyBy(bareObject, "id")).toEqualTypeOf<
                Record<string | number, unknown>
            >();
        });

        it("keeps keys, values and first usable for the bare object", () => {
            expectTypeOf(Obj.keys(bareObject)).toEqualTypeOf<
                (string | number)[]
            >();
            expectTypeOf(Obj.values(bareObject)).toEqualTypeOf<unknown[]>();
            expectTypeOf(Obj.first(bareObject)).toEqualTypeOf<unknown>();
        });

        it("keeps pluck usable for the bare object", () => {
            expectTypeOf(Obj.pluck(bareObject, "id")).toEqualTypeOf<
                unknown[]
            >();
        });

        // Found by a generated sweep of all 89 exports; the five rows above were fixed by
        // inspection and missed these two, which are the only other ones that collapsed.
        it("keeps random and sole usable for the bare object", () => {
            expectTypeOf(Obj.random(bareObject)).toEqualTypeOf<unknown>();
            expectTypeOf(Obj.random(bareObject, 2)).toEqualTypeOf<
                Record<number, unknown>
            >();
            expectTypeOf(Obj.sole(bareObject)).toEqualTypeOf<unknown>();
        });
    });

    describe("flattenDot", () => {
        it("keys every reachable value by its dot path", () => {
            expectTypeOf(Obj.flattenDot(user, 1)).toEqualTypeOf<
                Record<string, string | number | { city: string; zip: number }>
            >();
        });

        it("keys a Map's reachable values by their dot paths", () => {
            expectTypeOf(
                Obj.flattenDot(new Map([[2, { city: "NYC" }]])),
            ).toEqualTypeOf<Record<string, string | { city: string }>>();
            expectTypeOf(Obj.flattenDot(mapUnion)).toEqualTypeOf<
                Record<string, string | number>
            >();
            expectTypeOf(Obj.flattenDot(numberList)).toEqualTypeOf<
                Record<string, never>
            >();
            expectTypeOf(Obj.flattenDot(mapOrList)).toEqualTypeOf<
                Record<string, unknown>
            >();
        });

        it("falls back for unknown data", () => {
            expectTypeOf(Obj.flattenDot(unknownObject)).toEqualTypeOf<
                Record<string, unknown>
            >();
        });
    });
});

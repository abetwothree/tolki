import * as Arr from "@tolki/arr";
import { defineEnum } from "@tolki/enum";
import { describe, expectTypeOf, it } from "vitest";

import {
    abPairs,
    idObjects,
    metaTagItems,
    numberGrid,
    readonlyNumbers,
    readonlyStrings,
    unionElements,
    users,
} from "./fixtures.js";

declare const untypedRows: unknown[];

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

describe("arr keying type tests", () => {
    describe("keyBy", () => {
        it("answers a readable value type for an untyped array", () => {
            // The row used to resolve its unfixed `TValue extends object` to `object`,
            // which permits no read at all.
            expectTypeOf(Arr.keyBy(untypedRows, "id")).toEqualTypeOf<
                Record<string, unknown>
            >();
        });

        it("keys by a field's value as PHP stores that key, keeping the element type", () => {
            expectTypeOf(Arr.keyBy(users, "id")).toEqualTypeOf<
                Record<number, { id: number; name: string }>
            >();
            // A string value such as "10" is stored as the integer 10.
            expectTypeOf(Arr.keyBy(users, "name")).toEqualTypeOf<
                Record<string | number, { id: number; name: string }>
            >();
        });

        it("preserves the element type with a callback key", () => {
            const data = [{ name: "John" }, { name: "Jane" }];
            const result = Arr.keyBy(data, (item) => {
                expectTypeOf(item).toEqualTypeOf<{ name: string }>();
                return item.name;
            });
            expectTypeOf(result).toEqualTypeOf<
                Record<string | number, { name: string }>
            >();
        });

        it("keys by a callback's answer as PHP stores that key", () => {
            expectTypeOf(
                Arr.keyBy(users, (item) => (item.id > 1 ? item.id : null)),
            ).toEqualTypeOf<
                Record<number | "", { id: number; name: string }>
            >();
        });

        it("takes a callback that returns a Stringable or a boolean", () => {
            expectTypeOf(
                Arr.keyBy(users, (item) => ({ toString: () => item.name })),
            ).toEqualTypeOf<
                Record<string | number, { id: number; name: string }>
            >();
            expectTypeOf(Arr.keyBy(users, (item) => item.id > 1)).toEqualTypeOf<
                Record<0 | 1, { id: number; name: string }>
            >();
            // The control: a number stays a numeric key.
            expectTypeOf(Arr.keyBy(users, (item) => item.id)).toEqualTypeOf<
                Record<number, { id: number; name: string }>
            >();
            expectTypeOf(Arr.keyBy(users, (item) => item.id)).not.toEqualTypeOf<
                Record<string | number, { id: number; name: string }>
            >();
        });

        it("takes a date as the key, as it does any object with a text", () => {
            const rows = [{ id: 1, at: new Date(0) }];
            type Dated = { id: number; at: Date };

            for (const keyed of [
                Arr.keyBy(rows, "at"),
                Arr.keyBy(rows, (row) => row.at),
                Arr.keyBy(rows, (row) => (row.id > 1 ? row.at : "none")),
            ]) {
                expectTypeOf(keyed).toEqualTypeOf<
                    Record<string | number, Dated>
                >();
            }

            // The control: a number under the same rows stays a numeric key.
            expectTypeOf(Arr.keyBy(rows, "id")).toEqualTypeOf<
                Record<number, Dated>
            >();
            expectTypeOf(Arr.keyBy(rows, "id")).not.toEqualTypeOf<
                Record<string | number, Dated>
            >();
        });

        it("takes a callback that returns an enum case", () => {
            const Status = defineEnum({
                A: 1,
                B: 2,
                backed: true,
                _cases: ["A", "B"],
            } as const);

            expectTypeOf(Arr.keyBy(users, () => Status.from(2))).toEqualTypeOf<
                Record<string | number, { id: number; name: string }>
            >();
        });

        it("takes a path or an object-keying callback held in one value", () => {
            const label = () => ({ toString: () => "a" });
            const keyer = "id" as "id" | typeof label;

            expectTypeOf(Arr.keyBy(users, keyer)).toEqualTypeOf<
                Record<string | number, { id: number; name: string }>
            >();
        });

        it("takes an object key over an untyped or nullish array", () => {
            const maybeRows = untypedRows as unknown[] | null | undefined;
            const label = () => ({ toString: () => "a" });

            expectTypeOf(Arr.keyBy(untypedRows, label)).toEqualTypeOf<
                Record<string, unknown>
            >();
            expectTypeOf(Arr.keyBy(maybeRows, label)).toEqualTypeOf<
                Record<string, unknown>
            >();
        });

        it("takes a boolean callback over an untyped array, or beside a path", () => {
            const flag = () => true;
            const keyer = "id" as "id" | typeof flag;

            expectTypeOf(Arr.keyBy(untypedRows, flag)).toEqualTypeOf<
                Record<string, unknown>
            >();
            expectTypeOf(Arr.keyBy(users, keyer)).toEqualTypeOf<
                Record<number, { id: number; name: string }>
            >();
        });

        it("refuses a callback whose key can only throw", () => {
            // @ts-expect-error - an array is no key.
            Arr.keyBy(users, refused.list);
            // @ts-expect-error - a read-only array is no key.
            Arr.keyBy(users, refused.readonlyList);
            // @ts-expect-error - a tuple is no key.
            Arr.keyBy(users, refused.tuple);
            // @ts-expect-error - a Map is no key.
            Arr.keyBy(users, refused.map);
            // @ts-expect-error - a read-only Map is no key.
            Arr.keyBy(users, refused.readonlyMap);
            // @ts-expect-error - a Set is no key.
            Arr.keyBy(users, refused.set);
            // @ts-expect-error - a read-only Set is no key.
            Arr.keyBy(users, refused.readonlySet);
        });

        it("refuses such a callback over an untyped array", () => {
            // @ts-expect-error - an array is no key.
            Arr.keyBy(untypedRows, refused.list);
            // @ts-expect-error - a read-only array is no key.
            Arr.keyBy(untypedRows, refused.readonlyList);
            // @ts-expect-error - a tuple is no key.
            Arr.keyBy(untypedRows, refused.tuple);
            // @ts-expect-error - a Map is no key.
            Arr.keyBy(untypedRows, refused.map);
            // @ts-expect-error - a read-only Map is no key.
            Arr.keyBy(untypedRows, refused.readonlyMap);
            // @ts-expect-error - a Set is no key.
            Arr.keyBy(untypedRows, refused.set);
            // @ts-expect-error - a read-only Set is no key.
            Arr.keyBy(untypedRows, refused.readonlySet);
        });

        it("refuses such a callback in a union with a key, or beside a path", () => {
            const keyer = "id" as "id" | typeof refused.map;

            // @ts-expect-error - a Map is no key.
            Arr.keyBy(users, refused.maybeMap);
            // @ts-expect-error - a Map is no key.
            Arr.keyBy(users, keyer);
        });

        it("takes a class instance, any, undefined and a union of keys", () => {
            const label = () => new Label("a");
            const missing = () => undefined;
            const anything = (): any => 1;
            const mixed = (item: { id: number }) =>
                item.id > 1 ? new Label("a") : item.id > 0 ? null : false;

            expectTypeOf(Arr.keyBy(users, label)).toEqualTypeOf<
                Record<string | number, { id: number; name: string }>
            >();
            expectTypeOf(Arr.keyBy(users, missing)).toEqualTypeOf<
                Record<"", { id: number; name: string }>
            >();
            expectTypeOf(Arr.keyBy(users, anything)).toEqualTypeOf<
                Record<any, { id: number; name: string }>
            >();
            expectTypeOf(Arr.keyBy(users, mixed)).toEqualTypeOf<
                Record<string | number, { id: number; name: string }>
            >();
            expectTypeOf(Arr.keyBy(untypedRows, label)).toEqualTypeOf<
                Record<string, unknown>
            >();
        });

        it("takes a callback whose key type is the caller's own", () => {
            const index = <T extends object, K extends string>(
                object: () => T,
                text: () => K,
            ) => [Arr.keyBy(users, object), Arr.keyBy(users, text)];

            expectTypeOf(index).returns.toBeArray();
        });

        it("takes a field or a callback held in one value", () => {
            const keyer = "id" as "id" | ((item: { id: number }) => string);

            expectTypeOf(Arr.keyBy(idObjects, keyer)).toEqualTypeOf<
                Record<string | number, { id: number }>
            >();
        });

        it("hands a callback the item's index as a number", () => {
            Arr.keyBy(users, (item, key) => {
                expectTypeOf(key).toEqualTypeOf<number>();
                return item.name;
            });
        });

        it("preserves nested object element types", () => {
            const result = Arr.keyBy(metaTagItems, "id");
            expectTypeOf(result).toEqualTypeOf<
                Record<number, { id: number; meta: { tag: string } }>
            >();
        });

        it("accepts a dot-notated key path", () => {
            const data = [{ meta: { id: 1 } }];
            const result = Arr.keyBy(data, "meta.id");
            expectTypeOf(result).toEqualTypeOf<
                Record<number, { meta: { id: number } }>
            >();
        });

        it("accepts a readonly array", () => {
            const data: readonly { id: number }[] = idObjects;
            expectTypeOf(Arr.keyBy(data, "id")).toEqualTypeOf<
                Record<number, { id: number }>
            >();
        });

        it("keys by an array path", () => {
            const rows = [{ user: { id: 1 } }];

            expectTypeOf(Arr.keyBy(rows, ["user", "id"])).toEqualTypeOf<
                Record<string | number, { user: { id: number } }>
            >();
            expectTypeOf(
                Arr.keyBy(rows, ["user", "id"] as const),
            ).toEqualTypeOf<
                Record<string | number, { user: { id: number } }>
            >();
            // @ts-expect-error - a map of segments is not a key path.
            Arr.keyBy(rows, { user: "id" });
        });

        it("keeps the row type for a path held as text or as segments", () => {
            const key = "id" as string | string[];

            expectTypeOf(Arr.keyBy(users, key)).toEqualTypeOf<
                Record<string | number, { id: number; name: string }>
            >();
            // The control: the untyped row's answer, which loses the row type.
            expectTypeOf(Arr.keyBy(users, key)).not.toEqualTypeOf<
                Record<string, unknown>
            >();
        });

        it("keys an untyped or nullish array by an array path", () => {
            const maybeRows = untypedRows as unknown[] | null | undefined;

            expectTypeOf(Arr.keyBy(maybeRows, ["user", "id"])).toEqualTypeOf<
                Record<string, unknown>
            >();
        });
    });

    describe("pluck", () => {
        it("keys by a date as by any object with a text", () => {
            const rows = [{ id: 1, at: new Date(0) }];

            expectTypeOf(Arr.pluck(rows, "id", "at")).toEqualTypeOf<
                Record<string | number, number>
            >();
            expectTypeOf(Arr.pluck(rows, "id", (row) => row.at)).toEqualTypeOf<
                Record<string | number, number>
            >();
            // The control: without a key, the result is a list.
            expectTypeOf(Arr.pluck(rows, "id")).not.toEqualTypeOf<
                Record<string | number, number>
            >();
        });
    });

    describe("prependKeysWith", () => {
        it("preserves a string element type", () => {
            expectTypeOf(
                Arr.prependKeysWith(["a", "b"], "item_"),
            ).toEqualTypeOf<Record<string, string>>();
        });

        it("preserves a number element type", () => {
            expectTypeOf(
                Arr.prependKeysWith(readonlyNumbers, "n_"),
            ).toEqualTypeOf<Record<string, number>>();
        });

        it("preserves an object element type", () => {
            expectTypeOf(Arr.prependKeysWith(idObjects, "row_")).toEqualTypeOf<
                Record<string, { id: number }>
            >();
        });

        it("preserves a union element type", () => {
            expectTypeOf(
                Arr.prependKeysWith(unionElements, "k_"),
            ).toEqualTypeOf<Record<string, string | number>>();
        });

        it("preserves a nested array element type", () => {
            expectTypeOf(Arr.prependKeysWith(numberGrid, "k_")).toEqualTypeOf<
                Record<string, number[]>
            >();
        });

        it("accepts a readonly array", () => {
            expectTypeOf(
                Arr.prependKeysWith(readonlyStrings, "k_"),
            ).toEqualTypeOf<Record<string, string>>();
        });

        it("rejects unknown data and keys it once narrowed", () => {
            const data: unknown = ["a"];
            // @ts-expect-error - arr's rows are array-shaped; bare `unknown` belongs to obj/data.
            Arr.prependKeysWith(data, "k_");
            expectTypeOf(
                Arr.prependKeysWith(data as unknown[], "k_"),
            ).toEqualTypeOf<Record<string, unknown>>();
        });
    });

    describe("select", () => {
        it("picks a single literal key from the element type", () => {
            const data = [{ a: 1, b: 2, c: 3 }];
            expectTypeOf(Arr.select(data, "a")).toEqualTypeOf<
                { a: number }[]
            >();
        });

        it("picks multiple literal keys from the element type", () => {
            const data = [{ a: 1, b: "x", c: true }];
            expectTypeOf(Arr.select(data, ["a", "b"])).toEqualTypeOf<
                { a: number; b: string }[]
            >();
        });

        it("picks all keys when every key is listed", () => {
            expectTypeOf(Arr.select(abPairs, ["a", "b"])).toEqualTypeOf<
                { a: number; b: number }[]
            >();
        });

        it("picks nested object values by their declared type", () => {
            expectTypeOf(Arr.select(metaTagItems, ["meta"])).toEqualTypeOf<
                { meta: { tag: string } }[]
            >();
        });

        it("falls back to Record<string, unknown>[] for a widened key", () => {
            const key: string = "a";
            expectTypeOf(Arr.select(abPairs, key)).toEqualTypeOf<
                Record<string, unknown>[]
            >();
        });

        it("falls back to Record<string, unknown>[] for a widened key array", () => {
            const keys: string[] = ["a"];
            expectTypeOf(Arr.select(abPairs, keys)).toEqualTypeOf<
                Record<string, unknown>[]
            >();
        });

        it("accepts a readonly array", () => {
            const data: readonly { a: number; b: number }[] = abPairs;
            expectTypeOf(Arr.select(data, ["a"])).toEqualTypeOf<
                { a: number }[]
            >();
        });

        it("rejects unknown data and selects once narrowed", () => {
            const data: unknown = [{ a: 1 }];
            // @ts-expect-error - arr's rows are array-shaped; bare `unknown` belongs to obj/data.
            Arr.select(data, ["a"]);
            expectTypeOf(Arr.select(data as unknown[], ["a"])).toEqualTypeOf<
                Record<string, unknown>[]
            >();
        });
    });
});

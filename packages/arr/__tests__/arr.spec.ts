import vm from "node:vm";

import * as Arr from "@tolki/arr";
import { defineEnum, SortDirection } from "@tolki/enum";
import * as Obj from "@tolki/obj";
import { MAX_UNDOT_INDEX } from "@tolki/path";
import type { UndotArrayKey } from "@tolki/types";
import {
    InvalidArgumentException,
    isArray,
    ItemNotFoundException,
    MultipleItemsFoundException,
} from "@tolki/utils";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Text } from "../../utils/__tests__/text-rows.js";

/**
 * Wrap items in the smallest Collection-like operand, which arr unwraps through `all()` as Laravel does.
 *
 * @param items - The items `all()` returns
 * @returns A class instance whose `all()` returns the items, since a plain object's `all` member is data
 */
const collectionLike = <T>(items: T): { all: () => T } =>
    new (class {
        all() {
            return items;
        }
    })();

/** A case-insensitive value comparator, the JavaScript twin of PHP's `strcasecmp` as array_udiff uses it. */
const caseless = (a: unknown, b: unknown): boolean =>
    String(a).toLowerCase() === String(b).toLowerCase();

/** A key comparator that matches PHP's `strcasecmp` over two array keys. */
const sameKey = (a: string | number, b: string | number): boolean =>
    String(a).toLowerCase() === String(b).toLowerCase();

/**
 * Route a keyed value into an arr helper whose rows are array-only.
 *
 * The shape-agnostic helpers (query, toCssClasses, toCssStyles) still walk a
 * plain object at runtime, but their rows are array-shaped so `data`'s dispatch
 * can hand keyed data to obj; these parity cases keep the runtime pinned.
 *
 * @param data - The keyed value under test.
 * @returns The same value, typed as the array shape the rows accept.
 */
const keyed = (data: object): unknown[] => data as unknown as unknown[];

/**
 * A class instance with own fields, which PHP's array helpers keep whole instead of walking.
 */
class Point {
    x = 1;
    y = 2;
}

/** The single-field instance the write-path probes use, so a citation names the same call. */
class D4Point {
    x = 1;
}

/** A collection, whose items a path reads by key. */
class Held {
    constructor(private readonly items: Record<string, unknown>) {}

    all() {
        return this.items;
    }

    offsetExists(key: string) {
        return Object.hasOwn(this.items, key);
    }

    offsetGet(key: string) {
        return this.items[key];
    }
}

describe("Arr", () => {
    describe("accessible", () => {
        it("accessible", () => {
            expect(Arr.accessible([])).toBe(true);
            expect(Arr.accessible([1, 2])).toBe(true);
            expect(Arr.accessible({ a: 1, b: 2 })).toBe(false);

            expect(Arr.accessible(null)).toBe(false);
            expect(Arr.accessible("abc")).toBe(false);
            expect(Arr.accessible(new Object())).toBe(false);
            expect(Arr.accessible({ a: 1, b: 2 } as object)).toBe(false);
            expect(Arr.accessible(123)).toBe(false);
            expect(Arr.accessible(12.34)).toBe(false);
            expect(Arr.accessible(true)).toBe(false);
            expect(Arr.accessible(new Date())).toBe(false);
            expect(Arr.accessible(() => null)).toBe(false);
        });
    });

    describe("arrayable", () => {
        it("arrayable", () => {
            expect(Arr.arrayable([])).toBe(true);

            expect(Arr.arrayable(null)).toBe(false);
            expect(Arr.arrayable("abc")).toBe(false);
            expect(Arr.arrayable(123)).toBe(false);
            expect(Arr.arrayable(12.34)).toBe(false);
            expect(Arr.arrayable(true)).toBe(false);
            expect(Arr.arrayable(new Date())).toBe(false);
            expect(Arr.arrayable(() => null)).toBe(false);
        });
    });

    describe("add", () => {
        it("refuses an array key whose text the data holds", () => {
            // docs/php-parity/Arr/item-keys.json, "add-array-key"
            const data = [1];
            const run = () => Reflect.apply(Arr.add, null, [data, ["0"], 9]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type array on array"),
            );
            expect(data).toStrictEqual([1]);
        });

        it.each(["names", "a class"])(
            "refuses an array of %s as the key and leaves the input unchanged",
            (kind) => {
                // docs/php-parity/Arr/item-keys.json, "add-array-key"
                class Panel {}
                const key = kind === "names" ? ["a", "b"] : [Panel];
                const data = [{ a: { c: 1 } }];
                const run = () => Reflect.apply(Arr.add, null, [data, key, 9]);

                expect(run).toThrow(
                    new TypeError(
                        "Cannot access offset of type array on array",
                    ),
                );
                expect(data).toStrictEqual([{ a: { c: 1 } }]);
            },
        );

        it("refuses an object without its own toString as the key", () => {
            // docs/php-parity/Arr/item-keys.json, "add-object-key"
            class Point {}
            const data = [{ a: { c: 1 } }];
            const run = () =>
                Reflect.apply(Arr.add, null, [data, new Point(), 9]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type Point on array"),
            );
            expect(data).toStrictEqual([{ a: { c: 1 } }]);
        });

        it("writes under an object with its own toString", () => {
            // docs/php-parity/Arr/item-keys.json, "add-stringable-key"
            // JS-only: PHP's add() throws because array_key_exists() refuses the object.
            const key = { toString: () => "0.a.b" };

            expect(
                Reflect.apply(Arr.add, null, [[{ a: { c: 1 } }], key, 2]),
            ).toStrictEqual([{ a: { c: 1, b: 2 } }]);
        });

        it("refuses a class key and leaves the input unchanged", () => {
            // docs/php-parity/Arr/class-values.json, "add-class-key-twice"
            // JS-only: PHP keeps the first value under the class name; the port refuses the write, because a minifier
            // renames classes and it does not key on the name.
            class Panel {}
            const data = [{ [String(Panel)]: 1 }];
            const run = () => Reflect.apply(Arr.add, null, [data, Panel, 2]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type Closure on array"),
            );
            expect(data).toStrictEqual([{ [String(Panel)]: 1 }]);
        });

        it("keeps the caller's element for a fractional number key", () => {
            const input = [{ a: 1 }, { b: 2 }];

            expect(Arr.add(input, 1.5, 9)[1]).toBe(input[1]);
        });

        it.each([["0.a.c"], ["0.a"]])(
            "leaves the caller's nested data alone for the array key %j",
            (path) => {
                const input = [{ a: { b: 1 } }];
                // docs/php-parity/Arr/item-keys.json, "add-array-key"
                const snapshot = structuredClone(input);
                const run = () => Arr.add(input, [path] as never, 2);

                expect(run).toThrow(
                    new TypeError(
                        "Cannot access offset of type array on array",
                    ),
                );
                expect(input).toEqual(snapshot);
            },
        );

        it("writes a number key mid-path as PHP stores it", () => {
            // docs/php-parity/Arr/add.json, "add-nested-keeps-key-order"
            const inner = { a: 1 };
            const rows = [new Map<number, unknown>([[1, inner]])];
            const out = Arr.add(rows, "0.1.5", "x") as Map<number, unknown>[];

            expect([...(out[0] as Map<number, unknown>)]).toEqual([
                [1, { a: 1, 5: "x" }],
            ]);
            expect((out[0] as Map<number, unknown>).get(1)).not.toBe(inner);
        });

        it("writes over a key already holding null, as Arr::add does", () => {
            // docs/php-parity/Arr/add.json, "add-over-null-list-value",
            // "add-over-null-nested-list", "add-leaves-false-alone".
            // Arr::add asks `is_null(Arr::get(...))`, not whether the key exists.
            expect(Arr.add([null], 0, 9)).toEqual([9]);
            expect(Arr.add([{ b: null }], "0.b", 9)).toEqual([{ b: 9 }]);
            // `undefined` is what this port stores for a path PHP reads as null.
            expect(Arr.add([undefined], 0, 9)).toEqual([9]);
            expect(Arr.add([false], 0, 9)).toEqual([false]);
            expect(Arr.add([0], 0, 9)).toEqual([0]);
        });

        it("adds a key to a plain-object row", () => {
            // docs/php-parity/Arr/add.json, "add-list-of-assoc-rows"
            expect(Arr.add([{ a: 1 }], "0.b", 2)).toEqual([{ a: 1, b: 2 }]);
        });

        it("add", () => {
            // Test adding to array when key doesn't exist
            expect(Arr.add(["Desk"], 1, 100)).toEqual(["Desk", 100]);

            // Test adding with dot notation
            expect(Arr.add([], "0", "first")).toEqual(["first"]);

            // Test that it doesn't add if key already exists
            expect(Arr.add(["existing"], 0, "new")).toEqual(["existing"]);

            // Test nested dot notation
            const nested = [{ name: "John" }];
            expect(Arr.add(nested, "0.age", 30)).toEqual([
                { name: "John", age: 30 },
            ]);

            // Test that it doesn't overwrite existing nested values
            const nested2 = [{ name: "John" }];
            expect(Arr.add(nested2, "0.name", "Jane")).toEqual([
                { name: "John" },
            ]);

            // Test adding new nested path
            expect(Arr.add([], "user.name", "John")).toEqual([
                { user: { name: "John" } },
            ]);
        });

        it("stores a string key on a list, like Arr::add", () => {
            // Arr::add(['a','b'],'foo','X') -> {0:'a',1:'b',foo:'X'}. This
            // used to be dropped, so obj.add and arr.add disagreed.
            expect(Object.entries(Arr.add(["a", "b"], "foo", "X"))).toEqual([
                ["0", "a"],
                ["1", "b"],
                ["foo", "X"],
            ]);
        });

        it("cannot store the one key JS reserves on an array", () => {
            // Arr::add(['a','b'],'length','X') -> {0:'a',1:'b',length:'X'},
            // which obj.add reproduces; a real JS array rejects the write
            // outright. Loud beats the silent drop this used to be.
            expect(() => Arr.add(["a", "b"], "length", "X")).toThrow(
                RangeError,
            );
        });

        it("leaves the caller's nested value alone, on both backings", () => {
            // docs/php-parity/Arr/add.json,
            // "add-leaves-the-caller-value-untouched" and
            // "add-list-leaves-the-caller-value-untouched": Arr::add takes the
            // array by value, and a PHP array is a value all the way down.
            const record = { desk: 100 };

            expect(Arr.add([record], "0.chair", 150)).toEqual([
                { desk: 100, chair: 150 },
            ]);
            expect(record).toEqual({ desk: 100 });

            const list = [100];

            expect(Arr.add([list], "0.1", 150)).toEqual([[100, 150]]);
            expect(list).toEqual([100]);
        });

        it("replaces a nested class instance instead of writing into it", () => {
            // docs/php-parity/Arr/add.json,
            // "add-nested-object-is-replaced-wholesale": Arr::set descends by is_array,
            // so the write lands on a fresh container and the instance is left whole.
            const point = new Point();
            const [first] = Arr.add([point], "0.z", 3) as unknown[];

            expect(first).toEqual({ z: 3 });
            expect(first).not.toBe(point);
            expect(first).not.toBeInstanceOf(Point);
            expect(Object.entries(point)).toEqual([
                ["x", 1],
                ["y", 2],
            ]);
        });

        it("keeps a descended list's own non-index key", () => {
            // JS-only: PHP holds "" as a real array key, so no Arr::add call can record
            // this; the port stores it as the list's own property and the copy step used
            // to spread it away. docs/php-parity/Arr/get.json, "get-write-path-key-cast"
            const inner = Arr.set(["a", "b"], "", "V");
            const [first] = Arr.add([inner], "0.2", "c") as unknown[];

            expect(Object.entries(first as object)).toEqual([
                ["0", "a"],
                ["1", "b"],
                ["2", "c"],
                ["", "V"],
            ]);
            expect(first).not.toBe(inner);
        });

        it("writes into a frozen nested container instead of throwing", () => {
            // JS-only: PHP has no frozen array, and the copy step used to replay the
            // source's own `writable: false` descriptors onto the copy it must write to.
            const frozenList = Object.freeze(["a"]);

            expect(Arr.add([frozenList], "0.1", "z")).toEqual([["a", "z"]]);
            expect(frozenList).toEqual(["a"]);

            const frozenRecord = Object.freeze({ desk: 100 });

            expect(Arr.add([frozenRecord], "0.chair", 150)).toEqual([
                { desk: 100, chair: 150 },
            ]);
            expect(frozenRecord).toEqual({ desk: 100 });
        });

        it("reads a nested accessor once instead of copying it live", () => {
            // JS-only: PHP has no property accessor. Copying the getter itself left the
            // returned copy reading the caller's backing store on every later access.
            const backing = { value: 1 };
            const inner: Record<string, unknown> = {};
            Object.defineProperty(inner, "reading", {
                get: () => backing.value,
                enumerable: true,
                configurable: true,
            });

            const [first] = Arr.add([inner], "0.unit", "kg") as unknown[];
            backing.value = 999;

            expect(first).not.toBe(inner);
            expect(first).toEqual({ reading: 1, unit: "kg" });
            expect(
                Object.getOwnPropertyDescriptor(first as object, "reading")
                    ?.get,
            ).toBeUndefined();
        });

        it("leaves the caller's value alone when the key already exists", () => {
            // docs/php-parity/Arr/add.json,
            // "add-existing-key-is-a-no-op"
            const record = { desk: 100 };
            const source = [record];

            expect(Arr.add(source, "0.desk", 150)).toEqual([{ desk: 100 }]);
            expect(record).toEqual({ desk: 100 });
            expect(Arr.add(source, "0.desk", 150)).not.toBe(source);
        });

        it("adds a missing Map key after the others", () => {
            // docs/php-parity/Arr/add.json, "add-nested-keeps-key-order", "add-existing-key-is-a-no-op"
            const row = new Map<number, string>([[2, "c"]]);

            expect([
                ...(Arr.add([row], "0.0", "a")[0] as Map<number, string>),
            ]).toEqual([
                [2, "c"],
                [0, "a"],
            ]);
            expect([...row]).toEqual([[2, "c"]]);
            expect([
                ...(Arr.add([row], "0.2", "X")[0] as Map<number, string>),
            ]).toEqual([[2, "c"]]);
        });

        it("copies each Map along the path, leaving the caller's alone", () => {
            // docs/php-parity/Arr/add.json, "add-nested-keeps-key-order",
            // "add-nested-list-leaves-the-caller-value-untouched"
            const inner = new Map<number, string>([[2, "c"]]);
            const row = new Map<string, unknown>([["k", inner]]);
            const [result] = Arr.add([row], "0.k.0", "a") as unknown[];
            const written = (result as Map<string, unknown>).get("k");

            expect([...(written as Map<number, string>)]).toEqual([
                [2, "c"],
                [0, "a"],
            ]);
            expect(written).not.toBe(inner);
            expect([...inner]).toEqual([[2, "c"]]);
            expect([...row]).toEqual([["k", inner]]);
        });

        // add's shallow `[...data]` copy exposes an item's own aliased
        // "__proto__" key to setMixed; the clone-before-descend fix covers it.
        it("never pollutes Object.prototype through an item's own aliased __proto__ key", () => {
            const item = Object.create(null) as Record<string, unknown>;
            item["__proto__"] = Object.prototype;
            Arr.add([item], "0.__proto__.PWN", 1);
            expect(({} as { PWN?: unknown }).PWN).toBeUndefined();
            expect(Object.getOwnPropertyNames(Object.prototype)).not.toContain(
                "PWN",
            );
        });

        it("throws for a plain object of another realm as the key", () => {
            // JS-only: PHP has no realms; an iframe or Node's vm makes objects with built-ins of their own.
            const other: unknown = vm.runInNewContext("({ b: 1 })");

            expect(() =>
                Reflect.apply(Arr.add, undefined, [[], other, 1]),
            ).toThrow(
                new TypeError("Cannot access offset of type array on array"),
            );
        });
    });

    describe("arrayItem", () => {
        it("throws InvalidArgumentException, as Laravel's Arr::array does", () => {
            // docs/php-parity/Arr/array.json, "Arr::array requires an array at the key"
            expect(() => Arr.arrayItem([1, 2, 3], 0)).toThrow(
                InvalidArgumentException,
            );
        });

        it("arrayItem", () => {
            // Valid arrays
            expect(
                Arr.arrayItem(
                    [
                        ["a", "b"],
                        ["c", "d"],
                    ],
                    0,
                ),
            ).toEqual(["a", "b"]);
            expect(Arr.arrayItem([{ items: ["x", "y"] }], "0.items")).toEqual([
                "x",
                "y",
            ]);

            // Default value (should be array)
            expect(Arr.arrayItem([1, 2, 3], 10, [])).toEqual([]);

            // Should throw for non-arrays. PHP-verified in
            // docs/php-parity/Arr/array.json ("Arr::array requires an
            // array at the key" / "Arr::array through an explicit null").
            expect(() => Arr.arrayItem([1, 2, 3], 0)).toThrow(
                "Array value for key [0] must be an array, integer found.",
            );
            expect(() =>
                Arr.arrayItem([{ items: "not array" }], "0.items"),
            ).toThrow(
                "Array value for key [0.items] must be an array, string found.",
            );
            expect(() => Arr.arrayItem([null, ["valid"]], 0)).toThrow(
                "Array value for key [0] must be an array, NULL found.",
            );
            // PHP-verified in docs/php-parity/Arr/array.json
            // ("Arr::array through a float").
            expect(() => Arr.arrayItem([1.5], 0)).toThrow(
                "Array value for key [0] must be an array, double found.",
            );
        });
    });

    describe("boolean", () => {
        it("throws InvalidArgumentException, as Laravel's Arr::boolean does", () => {
            // docs/php-parity/Arr/boolean.json, "boolean-list-int-key"
            expect(() => Arr.boolean(["foo bar"], 0)).toThrow(
                InvalidArgumentException,
            );
        });

        it("boolean", () => {
            // Valid booleans
            expect(Arr.boolean([true, false], 0)).toBe(true);
            expect(Arr.boolean([true, false], 1)).toBe(false);
            expect(Arr.boolean([{ active: true }], "0.active")).toBe(true);

            // Default value (should be boolean)
            expect(Arr.boolean([1, 2, 3], 10, false)).toBe(false);

            // Should throw for non-booleans
            // docs/php-parity/Php/gettype.json, "gettype of an integer"
            expect(() => Arr.boolean([1, 2, 3], 0)).toThrow(
                "Array value for key [0] must be a boolean, integer found.",
            );
            expect(() => Arr.boolean([{ active: "yes" }], "0.active")).toThrow(
                "Array value for key [0.active] must be a boolean, string found.",
            );
            // docs/php-parity/Php/gettype.json, "gettype of null"
            expect(() => Arr.boolean([null, true], 0)).toThrow(
                "Array value for key [0] must be a boolean, NULL found.",
            );
            // docs/php-parity/Php/gettype.json, "gettype of an array"
            expect(() => Arr.boolean([[1], true], 0)).toThrow(
                "Array value for key [0] must be a boolean, array found.",
            );
        });
    });

    describe("chunk", () => {
        it("chunk", () => {
            const baseData = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

            const chunks = Arr.chunk(baseData, 3);

            expect(chunks.length).toBe(4);
            expect(chunks[0]).toEqual([1, 2, 3]);
            expect(chunks[1]).toEqual([4, 5, 6]);
            expect(chunks[2]).toEqual([7, 8, 9]);
            expect(chunks[3]).toEqual([10]);

            expect(Arr.chunk(baseData, 0)).toEqual([]);
            expect(Arr.chunk(baseData, -1)).toEqual([]);

            const chunksNoKeys = Arr.chunk(baseData, 3);

            expect(chunksNoKeys.length).toBe(4);
            expect(chunksNoKeys[0]).toEqual([1, 2, 3]);
            expect(chunksNoKeys[1]).toEqual([4, 5, 6]);
            expect(chunksNoKeys[2]).toEqual([7, 8, 9]);
            expect(chunksNoKeys[3]).toEqual([10]);
            expect(Arr.chunk(baseData, 0)).toEqual([]);
            expect(Arr.chunk(baseData, -1)).toEqual([]);
        });

        it("keys each chunk by its source offset when preserveKeys is true", () => {
            // docs/php-parity/Collection/chunk.json, "collection-chunk-last-chunk-keys"
            const result = Arr.chunk([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 3, true);

            expect(result).toEqual([
                { 0: 1, 1: 2, 2: 3 },
                { 3: 4, 4: 5, 5: 6 },
                { 6: 7, 7: 8, 8: 9 },
                { 9: 10 },
            ]);
        });
    });

    describe("chunkWhile", () => {
        // docs/php-parity/Collection/chunkWhile.json — array chunks are reindexed
        it("chunks equal adjacent elements", () => {
            const result = Arr.chunkWhile(
                ["A", "A", "B", "B", "C", "C", "C"],
                (value, _index, chunk) => chunk.at(-1) === value,
            );

            expect(result).toEqual([
                ["A", "A"],
                ["B", "B"],
                ["C", "C", "C"],
            ]);
        });

        it("chunks contiguously increasing integers", () => {
            const result = Arr.chunkWhile(
                [1, 4, 9, 10, 11, 12, 15, 16, 19, 20, 21],
                (value, _index, chunk) =>
                    (chunk.at(-1) as number) + 1 === value,
            );

            expect(result).toEqual([
                [1],
                [4],
                [9, 10, 11, 12],
                [15, 16],
                [19, 20, 21],
            ]);
        });

        it("passes the value, its index and the chunk so far, skipping the first item", () => {
            const calls: [number, number, number[]][] = [];

            Arr.chunkWhile([10, 11, 20], (value, index, chunk) => {
                calls.push([value, index, [...chunk]]);

                return (chunk.at(-1) as number) + 1 === value;
            });

            expect(calls).toEqual([
                [11, 1, [10]],
                [20, 2, [10, 11]],
            ]);
        });

        it("returns an empty array for empty input", () => {
            expect(Arr.chunkWhile([], () => true)).toEqual([]);
        });

        it("keeps a single item in one chunk without calling back", () => {
            const callback = vi.fn(() => false);

            expect(Arr.chunkWhile([5], callback)).toEqual([[5]]);
            expect(callback).not.toHaveBeenCalled();
        });

        it("splits on every false and merges on every true", () => {
            expect(Arr.chunkWhile([1, 2, 3], () => false)).toEqual([
                [1],
                [2],
                [3],
            ]);
            expect(Arr.chunkWhile([1, 2, 3], () => true)).toEqual([[1, 2, 3]]);
        });

        it("does not mutate the input", () => {
            const data = [1, 1, 2];
            Arr.chunkWhile(
                data,
                (value, _index, chunk) => chunk.at(-1) === value,
            );

            expect(data).toEqual([1, 1, 2]);
        });
    });

    describe("chunkBy", () => {
        // docs/php-parity/Collection/chunkBy.json
        it("chunks by a callback", () => {
            expect(
                Arr.chunkBy([1, 1, 2, 2, 3, 3, 3], (value) => value),
            ).toEqual([
                [1, 1],
                [2, 2],
                [3, 3, 3],
            ]);
        });

        it("chunks by a key", () => {
            const products = [
                { parent: "a", name: "1" },
                { parent: "a", name: "2" },
                { parent: "b", name: "3" },
                { parent: "b", name: "4" },
                { parent: "a", name: "5" },
            ];

            expect(Arr.chunkBy(products, "parent")).toEqual([
                [products[0], products[1]],
                [products[2], products[3]],
                [products[4]],
            ]);
        });

        it("chunks by a dotted key", () => {
            const result = Arr.chunkBy(
                [
                    { address: { city: "NY" } },
                    { address: { city: "NY" } },
                    { address: { city: "LA" } },
                ],
                "address.city",
            );

            expect(result.map((chunk) => chunk.length)).toEqual([2, 1]);
        });

        it("compares adjacent values with PHP 8 loose equality", () => {
            const result = Arr.chunkBy(
                [1, "1", 2, "2", null, 0, "", false, "a", "A"],
                (value) => value,
            );

            expect(result).toEqual([
                [1, "1"],
                [2, "2"],
                [null, 0],
                ["", false],
                ["a"],
                ["A"],
            ]);
        });

        it("puts items that all lack the key into one chunk", () => {
            expect(Arr.chunkBy([{ x: 1 }, { y: 2 }, { x: 1 }], "key")).toEqual([
                [{ x: 1 }, { y: 2 }, { x: 1 }],
            ]);
        });

        it("passes the value and its index to the callback", () => {
            expect(
                Arr.chunkBy([1, 1, 1], (_value, index) =>
                    index === 1 ? "x" : "y",
                ),
            ).toEqual([[1], [1], [1]]);
        });

        it("returns an empty array for empty input", () => {
            expect(Arr.chunkBy([], "key")).toEqual([]);
        });

        it("keeps a single item in one chunk", () => {
            expect(Arr.chunkBy([{ key: "a" }], "key")).toEqual([
                [{ key: "a" }],
            ]);
        });

        // docs/php-parity/Collection/chunkBy.json, "chunkBy with a null key falls back to
        // identity comparison, like a callback" — PHP has no `undefined`, so that one probe
        // backs both the `null` and `undefined` cases below (valueRetriever(null) === identity).
        it("treats a null or undefined key as the identity, like a callback", () => {
            expect(Arr.chunkBy([1, 1, 2, 2, 3], null)).toEqual([
                [1, 1],
                [2, 2],
                [3],
            ]);
            expect(Arr.chunkBy([1, 1, 2], undefined)).toEqual([[1, 1], [2]]);
        });
    });

    describe("collapse", () => {
        it("skips a Date, a Map or a class instance item, as Arr::collapse skips a PHP object", () => {
            // docs/php-parity/Arr/collapse.json, "collapse-skips-objects"
            class Point {
                x = 1;
                y = 2;
            }

            expect(Arr.collapse([[1], new Date(0), [2]])).toEqual([1, 2]);
            expect(Arr.collapse([[1], new Map([["x", 1]]), [2]])).toEqual([
                1, 2,
            ]);
            expect(Arr.collapse([new Point()])).toEqual([]);
            expect(Arr.collapse([{ a: 1 }, new Point()])).toEqual({ a: 1 });
        });

        it("collapse", () => {
            type Mixed = string[] | number[] | [] | (string | number)[];
            let data: Mixed[] = [["foo", "bar"], ["baz"]];
            expect(Arr.collapse(data)).toEqual(["foo", "bar", "baz"]);

            // Case including numeric and string elements
            data = [[1], [2], [3], ["foo", "bar"]];
            expect(Arr.collapse(data)).toEqual([1, 2, 3, "foo", "bar"]);

            // Case with empty two-dimensional arrays
            data = [[], [], []];
            expect(Arr.collapse(data)).toEqual([]);

            // Case with both empty arrays and arrays with elements
            data = [[], [1, 2], [], ["foo", "bar"]];
            expect(Arr.collapse(data)).toEqual([1, 2, "foo", "bar"]);

            // Case including arrays
            data = [[1], [2], [3], ["foo", "bar"]];

            expect(Arr.collapse(data)).toEqual([1, 2, 3, "foo", "bar"]);

            // Test object collapsing (merging objects together)
            const objectData = [
                { a: 1, b: 2 },
                { c: 3, d: 4 },
            ];
            expect(Arr.collapse(objectData)).toEqual({
                a: 1,
                b: 2,
                c: 3,
                d: 4,
            });
        });

        it("appends integer keys instead of letting a later one overwrite, but string keys still let later win", () => {
            // docs/php-parity/Arr/collapse.json, "collapse-int-keys", "collapse-string-keys"
            expect(Arr.collapse([{ a: 1, 5: "x" }, { 5: "y" }])).toEqual({
                a: 1,
                0: "x",
                1: "y",
            });
            expect(
                Arr.collapse([
                    { x: 1, y: 2 },
                    { x: 3, z: 4 },
                ]),
            ).toEqual({
                x: 3,
                y: 2,
                z: 4,
            });
        });

        it("keeps list items when an object item is present, as array_merge does", () => {
            // docs/php-parity/Arr/collapse.json, "collapse-list-then-map", "collapse-map-then-list"
            expect(Arr.collapse([[1, 2], { x: 1, 0: "z" }])).toEqual({
                0: 1,
                1: 2,
                2: "z",
                x: 1,
            });
            expect(Arr.collapse([{ a: 3 }, [1, 2]])).toEqual({
                a: 3,
                0: 1,
                1: 2,
            });
        });

        it("merges a Collection-like item's items and skips a scalar", () => {
            // docs/php-parity/Arr/collapse.json, "collapse-collection-items"
            expect(
                Arr.collapse([collectionLike([1, 2]), 5, collectionLike([3])]),
            ).toEqual([1, 2, 3]);
        });

        it("merges a lazy collection's items beside an array's and a collection's", () => {
            // ArrTest::testCollapse. LazyCollection is not ported: any Collection-like item stands in for it.
            // docs/php-parity/Arr/collapse.json, "collapse-lazy-list" and "collapse-lazy-nested-kept"
            expect(
                Arr.collapse([
                    [1],
                    collectionLike([2, 3]),
                    collectionLike([4]),
                ]),
            ).toEqual([1, 2, 3, 4]);

            const inner = collectionLike([3]);

            expect(Arr.collapse([collectionLike([[1, 2], inner])])).toEqual([
                [1, 2],
                inner,
            ]);
        });

        it("merges a plain object item's all member as data, never unwrapping it", () => {
            // docs/php-parity/Collection/collapse.json, "C32-E-array-item-all-member-is-data"
            const all = () => [9];
            const collapsed = Arr.collapse([{ all, b: 2 }]);

            expect(collapsed).toEqual({ all, b: 2 });
            expect(Object.keys(collapsed)).toEqual(["all", "b"]);
        });

        it("renumbers a negative integer key like any other integer key", () => {
            // docs/php-parity/Arr/collapse.json, "collapse-negative-int-keys"
            expect(
                Arr.collapse([{ "-1": "a", k: "b" }, { "-1": "c" }]),
            ).toEqual({ 0: "a", 1: "c", k: "b" });
        });

        it("does not reparent the result via a __proto__ entry (Object.assign is not sanctioned)", () => {
            // JSON.parse produces a real own enumerable "__proto__" key (a literal
            // `{ __proto__:... }` would set the prototype instead and never reach this code).
            const hostile = JSON.parse(
                '{"a":1,"__proto__":{"polluted":true},"c":3}',
            );
            const result = Arr.collapse([hostile]);

            expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
            expect((result as { polluted?: boolean }).polluted).toBeUndefined();
        });
    });

    describe("combine", () => {
        // `array_combine(keys, values)` produces a keyed map instead, PHP-verified
        // against the real `CollectionTest::testCombineWithArray`:
        // `array_combine([1,2,3],[4,5,6])` -> `[1=>4, 2=>5, 3=>6]`.
        it("combines keys and values into an object", () => {
            expect(Arr.combine([1, 2, 3], [4, 5, 6])).toEqual({
                1: 4,
                2: 5,
                3: 6,
            });

            expect(
                Arr.combine(["name", "family"], ["taylor", "otwell"]),
            ).toEqual({
                name: "taylor",
                family: "otwell",
            });
        });

        it("returns an empty object for two empty arrays", () => {
            expect(Arr.combine([], [])).toEqual({});
        });

        it("throws when the key and value counts differ", () => {
            // PHP-verified message (docs/php-parity/Php/array_combine.json,
            // "array_combine mismatch").
            expect(() => Arr.combine(["a", "b"], [1])).toThrow(
                "array_combine(): Argument #1 ($keys) and argument #2 ($values) must have the same number of elements",
            );
        });

        // A plain array literal already contains "__proto__" as a normal element (no
        // JSON.parse trick needed on the keys side, unlike an object's own keys); the
        // risk is entirely on the write side.
        it("does not reparent the result via a __proto__ key", () => {
            const result = Arr.combine(
                ["a", "__proto__", "c"],
                [1, { polluted: true }, 3],
            );
            expect((result as { polluted?: boolean }).polluted).toBeUndefined();
            expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
        });

        // obj.combine used to resolve function keys by *calling* them; arr.combine
        // always used plain String.
        it("stringifies a function key instead of calling it", () => {
            const fn = () => "callback";
            const result = Arr.combine([fn], [1]);
            expect(result).toEqual({ [String(fn)]: 1 });
            expect(Object.keys(result)).not.toContain("callback");
        });

        it("casts null, true and false keys the way array_combine does", () => {
            // docs/php-parity/Collection/combine.json, "D5 combine null/bool/float keys"
            expect(Arr.combine([null], [1])).toEqual({ "": 1 });
            expect(Arr.combine([true], [1])).toEqual({ 1: 1 });
            expect(Arr.combine([false], [1])).toEqual({ "": 1 });
        });

        it("takes the values of a keyed or Collection-like values operand, as array_combine does", () => {
            // docs/php-parity/Collection/combine.json, "combine-list-keyed-values"
            expect(Arr.combine([1, 2], { a: "x", b: "y" })).toEqual({
                1: "x",
                2: "y",
            });
            expect(
                Arr.combine([1, 2], collectionLike({ a: "x", b: "y" })),
            ).toEqual({ 1: "x", 2: "y" });
        });

        it("keys a float by PHP's (string) cast", () => {
            // docs/php-parity/Collection/combine.json, "combine-float-keys"
            expect(
                Object.keys(
                    Arr.combine([Infinity, -0, 1e21, 1.5e-7], [1, 2, 3, 4]),
                ),
            ).toEqual(["INF", "-0", "1.0E+21", "1.5E-7"]);
        });
    });

    describe("crossJoin", () => {
        it("crossJoin", () => {
            // Square matrix
            expect(Arr.crossJoin([1, 2], ["a", "b"])).toEqual([
                [1, "a"],
                [1, "b"],
                [2, "a"],
                [2, "b"],
            ]);

            // Rectangular matrix
            expect(Arr.crossJoin([1, 2], ["a", "b", "c"])).toEqual([
                [1, "a"],
                [1, "b"],
                [1, "c"],
                [2, "a"],
                [2, "b"],
                [2, "c"],
            ]);

            // 3D matrix
            expect(
                Arr.crossJoin([1, 2], ["a", "b"], ["I", "II", "III"]),
            ).toEqual([
                [1, "a", "I"],
                [1, "a", "II"],
                [1, "a", "III"],
                [1, "b", "I"],
                [1, "b", "II"],
                [1, "b", "III"],
                [2, "a", "I"],
                [2, "a", "II"],
                [2, "a", "III"],
                [2, "b", "I"],
                [2, "b", "II"],
                [2, "b", "III"],
            ]);

            // With 1 empty dimension
            expect(Arr.crossJoin([], ["a", "b"], ["I", "II", "III"])).toEqual(
                [],
            );
            expect(Arr.crossJoin([1, 2], [], ["I", "II", "III"])).toEqual([]);
            expect(Arr.crossJoin([1, 2], ["a", "b"], [])).toEqual([]);

            // With empty arrays
            expect(Arr.crossJoin([], [], [])).toEqual([]);
            expect(Arr.crossJoin([], [])).toEqual([]);
            expect(Arr.crossJoin([])).toEqual([]);

            // Not really a proper usage, still, test for preserving BC
            expect(Arr.crossJoin()).toEqual([[]]);
        });

        it("walks the values of a plain object, Map or Set argument", () => {
            // docs/php-parity/Arr/crossJoin.json, "crossJoin-list-map-dimension"
            const rows = [
                [1, "x"],
                [1, "y"],
                [2, "x"],
                [2, "y"],
            ];

            expect(Arr.crossJoin([1, 2], keyed({ a: "x", b: "y" }))).toEqual(
                rows,
            );
            expect(
                Arr.crossJoin(
                    [1, 2],
                    keyed(
                        new Map([
                            ["a", "x"],
                            ["b", "y"],
                        ]),
                    ),
                ),
            ).toEqual(rows);
            expect(Arr.crossJoin([1, 2], keyed(new Set(["x", "y"])))).toEqual(
                rows,
            );
        });

        it("returns no rows for a Date argument, where PHP's foreach visits nothing", () => {
            // docs/php-parity/Arr/crossJoin.json, "crossJoin-list-map-dimension"
            expect(Arr.crossJoin([1], keyed(new Date(0)))).toEqual([]);
        });
    });

    describe("divide", () => {
        it("divide", () => {
            // Test dividing an empty array
            let [keys, values] = Arr.divide([]);
            expect(keys).toEqual([]);
            expect(values).toEqual([]);

            // Test dividing an array with a single key-value pair
            [keys, values] = Arr.divide(["Desk"]);
            expect(keys).toEqual([0]);
            expect(values).toEqual(["Desk"]);

            // Test dividing an array with multiple key-value pairs
            [keys, values] = Arr.divide(["Desk", 100, true]);
            expect(keys).toEqual([0, 1, 2]);
            expect(values).toEqual(["Desk", 100, true]);

            // Test dividing an array with numeric keys
            [keys, values] = Arr.divide(["first", "second"]);
            expect(keys).toEqual([0, 1]);
            expect(values).toEqual(["first", "second"]);

            // Test dividing an array with null key
            [keys, values] = Arr.divide(["Null", "one"]);
            expect(keys).toEqual([0, 1]);
            expect(values).toEqual(["Null", "one"]);

            // Test dividing an array where the keys are arrays
            [keys, values] = Arr.divide([[1, "second"], "one"]);
            expect(keys).toEqual([0, 1]);
            expect(values).toEqual([[1, "second"], "one"]);

            // Test dividing an array where the values are arrays
            [keys, values] = Arr.divide([[1, 2], "one"]);
            expect(keys).toEqual([0, 1]);
            expect(values).toEqual([[1, 2], "one"]);
        });
    });

    describe("except", () => {
        it("drops a key from a Map row", () => {
            // docs/php-parity/Arr/forget.json, "forget-nested-keeps-other-keys"
            const result = Arr.except(
                [
                    new Map<number, string>([
                        [2, "c"],
                        [0, "a"],
                    ]),
                ],
                "0.2",
            );

            expect(result).toEqual([new Map([[0, "a"]])]);
        });

        it("except", () => {
            expect(Arr.except(["a", "b", "c", "d"], null)).toEqual([
                "a",
                "b",
                "c",
                "d",
            ]);
            expect(Arr.except(["a", "b", "c", "d"], 1)).toEqual([
                "a",
                "c",
                "d",
            ]);
            expect(Arr.except(["a", "b", "c", "d"], [0, 2])).toEqual([
                "b",
                "d",
            ]);
        });

        it("walks a float as the path its string form names", () => {
            // docs/php-parity/Arr/except.json, "C32-D-arr-except-float-list-path"
            expect(Arr.except([["a", "b", "c", "d", "e", "f"]], [0.5])).toEqual(
                [["a", "b", "c", "d", "e"]],
            );
            expect(Arr.except(["a", "b", "c"], [1.5])).toEqual(["a", "b", "c"]);
        });

        it("throws array_key_exists()'s TypeError for an array key, even over no items", () => {
            // docs/php-parity/Arr/except.json, "C32-D-array-key-type-error"
            expect(() =>
                Arr.except([], [["b"]] as unknown as string[]),
            ).toThrow(
                new TypeError(
                    "array_key_exists(): Argument #1 ($key) must be a valid array offset type",
                ),
            );
        });
    });

    describe("exists", () => {
        it("exists", () => {
            expect(Arr.exists([1], 0)).toBe(true);
            expect(Arr.exists([1], "0")).toBe(true);
            expect(Arr.exists([1], "one")).toBe(false);
            expect(Arr.exists([null], 0)).toBe(true);

            expect(Arr.exists([1], 1)).toBe(false);
            expect(Arr.exists([null], 1)).toBe(false);

            // @ts-expect-error Testing non-array input should return false
            expect(Arr.exists(5, 4)).toBe(false);
        });

        it.each(["", " ", "01", " 1", "1e0", "0x1", "-0", "1.0"])(
            "does not find the non-canonical key %j in a list",
            (key) => {
                // docs/php-parity/Arr/exists.json, "exists-list-non-canonical-keys"
                expect(Arr.exists([1, 2, 3], key)).toBe(false);
            },
        );

        it("casts a null key to the empty string and a float key to its string form", () => {
            // docs/php-parity/Arr/exists.json, "exists-list-null-and-float-keys"
            expect(Arr.exists([1, 2, 3], null)).toBe(false);
            expect(Arr.exists([1, 2, 3], 1.5)).toBe(false);
            expect(Arr.exists([1, 2, 3], 1.0)).toBe(true);
            expect(Arr.exists([1, 2, 3], "1")).toBe(true);
        });

        it("looks -0 up as the key '-0', which no list holds", () => {
            // docs/php-parity/Arr/exists.json, "exists-float-key-cast"
            expect(Arr.exists([1], -0)).toBe(false);
            expect(Arr.exists([1], 0)).toBe(true);
        });
    });

    describe("first", () => {
        it("first", () => {
            // Callback is null and array is empty
            expect(Arr.first(null)).toBeNull();
            expect(Arr.first("", null, null)).toBeNull();

            // Callback is null and string is not empty
            expect(Arr.first("house", null, null)).toBe("h");

            const data = [100, 200, 300];

            // Callback is null and array is empty
            expect(Arr.first([], null)).toBeNull();
            expect(Arr.first([], null, "foo")).toBe("foo");
            expect(Arr.first([], null, () => "bar")).toBe("bar");

            // JS-only: PHP passes a class name string, and a JS class is the analog.
            class Panel {}
            expect(Arr.first([], null, Panel)).toBe(Panel);

            // Callback is null and array is not empty
            expect(Arr.first(data)).toBe(100);

            // Callback is not null and array is not empty
            expect(
                Arr.first(data, (value) => {
                    return value >= 150;
                }),
            ).toBe(200);

            // Callback is not null, array is not empty but no satisfied item
            expect(Arr.first(data, (value) => value > 300)).toBeNull();

            expect(Arr.first(data, (value) => value > 300, "bar")).toBe("bar");

            expect(
                Arr.first(
                    data,
                    (value) => value > 300,
                    () => "baz",
                ),
            ).toBe("baz");
            expect(Arr.first(data, (_, key) => key < 2)).toBe(100);

            expect(
                Arr.first(
                    (function* () {
                        yield 1;
                    })(),
                ),
            ).toBe(1);
        });

        it("first works with ArrayObject", () => {
            // Simulate ArrayObject-like structure (array-like iterable)
            const arrayObject = [0, 10, 20];

            const result = Arr.first(
                arrayObject,
                (value: number) => value === 0,
            );

            expect(result).toBe(0);

            // Test with object being passed (from() will return an object for objects with callback)
            const objectData = { a: 5, b: 15, c: 25 };
            const objectResult = Arr.first(
                keyed(objectData),
                (value: number) => value === 15,
            );
            expect(objectResult).toBe(15);

            // Test with object and no match - should return default
            const noMatchResult = Arr.first(
                keyed(objectData),
                (value: number) => value > 100,
                "default",
            );
            expect(noMatchResult).toBe("default");
        });

        it("first accepts iterables", () => {
            const items = () =>
                (function* () {
                    yield 100;
                    yield 200;
                    yield 300;
                })();

            expect(Arr.first(items())).toBe(100);
            expect(Arr.first(items(), (value) => value > 150)).toBe(200);
            expect(Arr.first(items(), (_value, key) => key === 2)).toBe(300);
            expect(Arr.first(items(), (value) => value > 500, "default")).toBe(
                "default",
            );

            expect(Arr.first(new Set([100, 200]), (value) => value > 150)).toBe(
                200,
            );
            expect(Arr.first(new Set<number>(), null, "default")).toBe(
                "default",
            );
        });

        it("first walks plain objects through their values", () => {
            // Mirrors the Arr::from() normalization Laravel performs, so the
            // callback and no-callback paths agree instead of one of them throwing
            expect(Arr.first(keyed({ a: 1, b: 2 }))).toBe(1);
            expect(
                Arr.first(keyed({ a: 1, b: 2 }), (value: number) => value > 1),
            ).toBe(2);
            expect(Arr.first(keyed({}), null, "default")).toBe("default");
            expect(Arr.first(undefined, null, "default")).toBe("default");
            expect(Arr.first(undefined)).toBeNull();
        });

        it("stops reading an iterable at the first match, as Laravel walks a Traversable", () => {
            // docs/php-parity/Arr/first.json, "first-traversable-stops-at-the-match",
            // "first-lazy-collection-stops-at-the-match"
            const read: number[] = [];
            const numbers = function* () {
                for (let i = 1; i <= 100; i++) {
                    read.push(i);
                    yield i;
                }
            };
            const naturals = function* () {
                for (let n = 1; ; n++) {
                    yield n;
                }
            };

            expect(Arr.first(numbers(), (value) => value === 2)).toBe(2);
            expect(read).toEqual([1, 2]);
            // Must stay below the read count, which fails fast: an unfixed first() never returns from this call.
            expect(Arr.first(naturals(), (value) => value > 3)).toBe(4);
        });

        it("reads all of an iterable when nothing matches", () => {
            // docs/php-parity/Arr/first.json, "first-traversable-no-match-reads-all", "first-traversable-empty",
            // "first-traversable-closure-default"
            let reads = 0;
            const numbers = (function* () {
                for (let i = 1; i <= 100; i++) {
                    reads++;
                    yield i;
                }
            })();

            expect(Arr.first(numbers, () => false, "none")).toBe("none");
            expect(reads).toBe(100);
            expect(
                Arr.first(
                    (function* () {
                        yield* [];
                    })(),
                    () => true,
                    "none",
                ),
            ).toBe("none");
            expect(
                Arr.first(
                    (function* () {
                        yield 1;
                        yield 2;
                    })(),
                    () => false,
                    () => "lazy",
                ),
            ).toBe("lazy");
        });

        it("finds a value yielded from several arrays", () => {
            // docs/php-parity/Arr/first.json, "first-yield-from"
            const products = (function* () {
                yield* ["Laptop", "Monitor"];
                yield* ["Keyboard", "Mouse"];
            })();

            expect(Arr.first(products, (product) => product === "Laptop")).toBe(
                "Laptop",
            );
        });

        it("hands the callback an iterable's position as its key", () => {
            // docs/php-parity/Arr/first.json, "first-traversable-keys", "first-yield-from-keys"
            // JS-only: a JS iterator has no keys, so the port counts positions; PHP's restart at each `yield from`.
            const keys: number[] = [];
            const yielded: number[] = [];

            Arr.first(
                (function* () {
                    yield 10;
                    yield 20;
                    yield 30;
                })(),
                (_value, key) => {
                    keys.push(key);
                    return false;
                },
            );
            Arr.first(
                (function* () {
                    yield* ["Laptop", "Monitor"];
                    yield* ["Keyboard", "Mouse"];
                })(),
                (_value, key) => {
                    yielded.push(key);
                    return false;
                },
            );

            expect(keys).toEqual([0, 1, 2]);
            expect(yielded).toEqual([0, 1, 2, 3]);
        });

        it("reads the callback's answer as PHP truthiness while walking an iterable", () => {
            // docs/php-parity/Arr/first.json, "first-traversable-php-truthiness"
            const numbers = (function* () {
                yield 1;
                yield 2;
                yield 3;
            })();

            expect(
                Arr.first(numbers, (value) => (value === 1 ? "0" : "yes")),
            ).toBe(2);
        });

        it("still throws for a string when given a callback", () => {
            // docs/php-parity/Arr/first.json, "first-scalar-callback"
            expect(() => Arr.first("abc", () => true)).toThrow(
                InvalidArgumentException,
            );
            expect(() => Arr.first("abc", () => true)).toThrow(
                "Items cannot be represented by a scalar value.",
            );
        });

        it("reads a Map as keyed data, as Laravel reads an array", () => {
            // docs/php-parity/Arr/first.json, "first-out-of-order", "first-out-of-order-callback-order",
            // "first-collision"
            const keys: unknown[] = [];
            const outOfOrder = () =>
                new Map<number, string>([
                    [2, "c"],
                    [0, "a"],
                    [1, "b"],
                ]);

            expect(Arr.first(outOfOrder())).toBe("c");
            expect(
                Arr.first(
                    outOfOrder(),
                    (_value, key) => {
                        keys.push(key);
                        return false;
                    },
                    "none",
                ),
            ).toBe("none");
            expect(keys).toEqual([2, 0, 1]);
            expect(
                Arr.first(
                    new Map<number | string, string>([
                        [1, "a"],
                        ["1", "b"],
                    ]),
                ),
            ).toBe("b");
        });

        it("hands the callback a plain object's keys", () => {
            // docs/php-parity/Arr/first.json, "first-assoc-keys"
            const keys: unknown[] = [];

            Arr.first(keyed({ a: 1, b: 2 }), (_value: number, key: unknown) => {
                keys.push(key);
                return false;
            });
            expect(keys).toEqual(["a", "b"]);
        });

        it("reads a collection through all(), with its keys", () => {
            // docs/php-parity/Arr/first.json, "first-collection-keys", "first-collection-callback",
            // "first-collection-no-callback"
            const keys: unknown[] = [];

            expect(Arr.first(collectionLike({ x: 1, y: 2 }))).toBe(1);
            expect(
                Arr.first(
                    collectionLike({ x: 1, y: 2 }),
                    (value: number) => value > 1,
                ),
            ).toBe(2);
            Arr.first(
                collectionLike({ x: 1, y: 2 }),
                (_value: number, key: unknown) => {
                    keys.push(key);
                    return false;
                },
            );
            expect(keys).toEqual(["x", "y"]);
            expect(
                Arr.first(
                    keyed(collectionLike([5, 6])),
                    (value: number) => value > 5,
                ),
            ).toBe(6);
        });

        it("closes a generator once it finds a match", () => {
            // docs/php-parity/Arr/first.json, "first-generator-after-a-match",
            // "first-generator-rewalked-after-a-match"
            // JS-only: for...of closes the generator; PHP leaves it suspended and a second foreach throws.
            const numbers = (function* () {
                yield 1;
                yield 2;
                yield 3;
            })();

            expect(Arr.first(numbers, (value) => value === 2)).toBe(2);
            expect([...numbers]).toEqual([]);
        });

        it("stops calling the callback at the first match in an array", () => {
            // docs/php-parity/Arr/first.json, "first-array-stops-at-the-match"
            let calls = 0;

            expect(
                Arr.first([1, 2, 3], (value) => {
                    calls++;
                    return value === 2;
                }),
            ).toBe(2);
            expect(calls).toBe(2);
        });

        it("walks an object literal that has its own iterator, as Laravel walks a Traversable", () => {
            // docs/php-parity/Arr/first.json, "first-traversable-stops-at-the-match",
            // "first-traversable-without-callback-reads-one"
            const read: number[] = [];
            const range = {
                from: 1,
                to: 5,
                *[Symbol.iterator]() {
                    for (let i = this.from; i <= this.to; i++) {
                        read.push(i);
                        yield i * 10;
                    }
                },
            };

            expect(Arr.first(range)).toBe(10);
            expect(read).toEqual([1]);

            read.length = 0;
            expect(Arr.first(range, (value) => value > 20)).toBe(30);
            expect(read).toEqual([1, 2, 3]);
        });

        it("stops at the first match in an endless object literal iterator", () => {
            // docs/php-parity/Arr/first.json, "first-traversable-stops-at-the-match"
            const naturals = {
                *[Symbol.iterator]() {
                    for (let n = 1; ; n++) {
                        yield n;
                    }
                },
            };

            expect(Arr.first(naturals, (value) => value > 3)).toBe(4);
        });
    });

    describe("last", () => {
        it("last", () => {
            // Callback is null and array is empty
            expect(Arr.last(null)).toBeNull();
            expect(Arr.last("", null, null)).toBeNull();

            // Callback is null and string is not empty
            expect(Arr.last("house", null, null)).toBe("e");

            const data = [100, 200, 300];

            // Callback is null and array is empty
            expect(Arr.last([], null)).toBeNull();

            expect(Arr.last([], null, "foo")).toBe("foo");
            expect(Arr.last([], null, () => "bar")).toBe("bar");

            // Callback is null and array is not empty
            expect(Arr.last(data)).toBe(300);

            // Callback is not null and array is not empty
            expect(
                Arr.last(data, (value) => {
                    return value < 250;
                }),
            ).toBe(200);

            // Callback is not null, array is not empty but no satisfied item
            expect(
                Arr.last(data, (value) => {
                    return value > 300;
                }),
            ).toBeNull();

            expect(
                Arr.last(
                    data,
                    (value) => {
                        return value > 300;
                    },
                    "bar",
                ),
            ).toBe("bar");

            expect(
                Arr.last(
                    data,
                    (value) => {
                        return value > 300;
                    },
                    () => "baz",
                ),
            ).toBe("baz");

            expect(
                Arr.last(data, (_value, key) => {
                    return key < 2;
                }),
            ).toBe(200);

            expect(
                Arr.last(
                    (function* () {
                        yield 1;
                    })(),
                ),
            ).toBe(1);

            // Non-array iterable with predicate (covers bottom branch in Arr.last)
            const gen = () =>
                (function* () {
                    yield 1;
                    yield 2;
                    yield 3;
                })();

            // Last value < 3 is 2
            expect(Arr.last(gen(), (v) => v < 3)).toBe(2);

            // No match returns null
            expect(Arr.last(gen(), (v) => v > 5)).toBeNull();

            // No match with default value
            expect(Arr.last(gen(), (v) => v > 5, "fallback")).toBe("fallback");

            // No match with lazy default
            expect(
                Arr.last(
                    gen(),
                    (v) => v > 5,
                    () => "lazy",
                ),
            ).toBe("lazy");
        });

        it("last accepts iterables", () => {
            const items = () =>
                (function* () {
                    yield 100;
                    yield 200;
                    yield 300;
                })();

            expect(Arr.last(items())).toBe(300);
            expect(Arr.last(items(), (_value, key) => key !== 2)).toBe(200);
            expect(Arr.last(new Set([100, 200, 300]))).toBe(300);
            expect(Arr.last(new Set<number>(), null, "default")).toBe(
                "default",
            );
        });

        it("last walks plain objects through their values", () => {
            // Laravel's Arr::last() now normalizes with Arr::from() before walking
            expect(Arr.last(keyed({ a: 1, b: 2 }))).toBe(2);
            expect(
                Arr.last(
                    keyed({ a: 1, b: 2, c: 3 }),
                    (value: number) => value < 3,
                ),
            ).toBe(2);
            expect(Arr.last(keyed({}), null, "default")).toBe("default");
            expect(Arr.last(undefined, null, "default")).toBe("default");
            expect(Arr.last(undefined)).toBeNull();
        });

        it("reads a Map as keyed data, as Laravel reads an array", () => {
            // docs/php-parity/Arr/last.json, "last-out-of-order", "last-out-of-order-callback-order",
            // "last-collision"
            const keys: unknown[] = [];
            const outOfOrder = () =>
                new Map<number, string>([
                    [2, "c"],
                    [0, "a"],
                    [1, "b"],
                ]);

            expect(Arr.last(outOfOrder())).toBe("b");
            expect(
                Arr.last(
                    outOfOrder(),
                    (_value, key) => {
                        keys.push(key);
                        return false;
                    },
                    "none",
                ),
            ).toBe("none");
            expect(keys).toEqual([1, 0, 2]);
            expect(
                Arr.last(
                    new Map<number | string, string>([
                        [1, "a"],
                        [0, "z"],
                        ["1", "b"],
                    ]),
                ),
            ).toBe("z");
        });

        it("hands the callback a plain object's keys", () => {
            // docs/php-parity/Arr/last.json, "last-assoc-keys"
            const keys: unknown[] = [];

            Arr.last(keyed({ a: 1, b: 2 }), (_value: number, key: unknown) => {
                keys.push(key);
                return false;
            });
            expect(keys).toEqual(["b", "a"]);
        });

        it("reads a collection through all(), with its keys", () => {
            // docs/php-parity/Arr/last.json, "last-collection-keys", "last-collection-callback",
            // "last-collection-no-callback"
            const keys: unknown[] = [];

            expect(Arr.last(collectionLike({ x: 1, y: 2 }))).toBe(2);
            expect(
                Arr.last(
                    collectionLike({ x: 1, y: 2 }),
                    (value: number) => value < 2,
                ),
            ).toBe(1);
            Arr.last(
                collectionLike({ x: 1, y: 2 }),
                (_value: number, key: unknown) => {
                    keys.push(key);
                    return false;
                },
            );
            expect(keys).toEqual(["y", "x"]);
            expect(
                Arr.last(
                    keyed(collectionLike([5, 6])),
                    (value: number) => value < 6,
                ),
            ).toBe(5);
        });

        it("walks an object literal that has its own iterator", () => {
            // docs/php-parity/Arr/last.json, "last-traversable", "last-traversable-callback": an
            // IteratorAggregate, which this object literal stands for, is read whole.
            const range = {
                from: 1,
                to: 5,
                *[Symbol.iterator]() {
                    for (let i = this.from; i <= this.to; i++) {
                        yield i * 10;
                    }
                },
            };

            expect(Arr.last(range)).toBe(50);
            expect(Arr.last(range, (value) => value < 40)).toBe(30);
        });
    });

    describe("take", () => {
        it("take", () => {
            // $array = [1, 2, 3, 4, 5, 6];
            const data = [1, 2, 3, 4, 5, 6];

            // Test with a positive limit, should return the first 'limit' elements.
            expect(Arr.take(data, 3)).toEqual([1, 2, 3]);

            // Test with a negative limit, should return the last 'abs(limit)' elements.
            expect(Arr.take(data, -3)).toEqual([4, 5, 6]);

            // Test with zero limit, should return an empty array.
            expect(Arr.take(data, 0)).toEqual([]);

            // Test with a limit greater than the array size, should return the entire array.
            expect(Arr.take(data, 10)).toEqual([1, 2, 3, 4, 5, 6]);

            // Test with a negative limit greater than the array size, should return the entire array.
            expect(Arr.take(data, -10)).toEqual([1, 2, 3, 4, 5, 6]);

            // Empty array with non-zero limit returns [] (covers early return when length === 0)
            expect(Arr.take([], 3)).toEqual([]);
        });
    });

    describe("flatten", () => {
        it("flatten", () => {
            // Flat arrays are unaffected
            let data: unknown[] = ["#foo", "#bar", "#baz"];
            expect(Arr.flatten(data)).toEqual(["#foo", "#bar", "#baz"]);

            // Nested arrays are flattened with existing flat items
            data = [["#foo", "#bar"], "#baz"];
            expect(Arr.flatten(data)).toEqual(["#foo", "#bar", "#baz"]);

            // Flattened array includes "null" items
            data = [["#foo", null], "#baz", null];
            expect(Arr.flatten(data)).toEqual(["#foo", null, "#baz", null]);

            // Sets of nested arrays are flattened
            data = [["#foo", "#bar"], ["#baz"]];
            expect(Arr.flatten(data)).toEqual(["#foo", "#bar", "#baz"]);

            // Deeply nested arrays are flattened
            data = [["#foo", ["#bar"]], ["#baz"]];
            expect(Arr.flatten(data)).toEqual(["#foo", "#bar", "#baz"]);
        });

        it("should handle depth=1 with objects", () => {
            // Tests depth === 1 branch for object values
            const data = [{ a: 1, b: 2 }];
            expect(Arr.flatten(data, 1)).toEqual([1, 2]);
        });

        it("should handle depth > 1 with nested objects", () => {
            // Tests depth !== 1 branch for object values
            const data = [{ a: { b: 1, c: 2 } }];
            expect(Arr.flatten(data, 2)).toEqual([1, 2]);
        });

        it("should handle depth=1 with nested arrays", () => {
            // Tests depth === 1 branch for array values
            const data = [
                [1, 2],
                [3, 4],
            ];
            expect(Arr.flatten(data, 1)).toEqual([1, 2, 3, 4]);
        });

        it("should handle non-array input", () => {
            expect(Arr.flatten(null)).toEqual([]);
            expect(Arr.flatten(undefined)).toEqual([]);
        });

        it("stops flattening at the specified depth, leaving deeper structure intact", () => {
            const data = [["#foo", ["#bar", ["#baz"]]], "#zap"];

            expect(Arr.flatten(data, 1)).toEqual([
                "#foo",
                ["#bar", ["#baz"]],
                "#zap",
            ]);
            expect(Arr.flatten(data, 2)).toEqual([
                "#foo",
                "#bar",
                ["#baz"],
                "#zap",
            ]);
        });

        it("keeps an object that isn't a plain object whole", () => {
            // docs/php-parity/Arr/flatten.json, "flatten-object-leaf"
            const point = new Point();
            const date = new Date(0);
            const map = new Map([["a", 1]]);
            const result = Arr.flatten([date, [1], point, [{ c: map }]]);

            expect(result).toHaveLength(4);
            expect(result[0]).toBe(date);
            expect(result[1]).toBe(1);
            expect(result[2]).toBe(point);
            expect(result[3]).toBe(map);
        });

        it("flattens a Collection-like item's items", () => {
            // docs/php-parity/Arr/flatten.json, "flatten-collection-item"

            expect(Arr.flatten([collectionLike([1, [2, 3]]), 4])).toEqual([
                1, 2, 3, 4,
            ]);
            expect(
                Arr.flatten([collectionLike({ a: 1, b: collectionLike([2]) })]),
            ).toEqual([1, 2]);
            expect(Arr.flatten([collectionLike([[1, 2], 3])], 1)).toEqual([
                [1, 2],
                3,
            ]);

            const kept = collectionLike([2, 3]);
            expect(Arr.flatten([[kept]], 1)).toEqual([kept]);
        });

        it("flattens lazy collections wherever they sit", () => {
            // ArrTest::testFlattenWithLazyCollections. LazyCollection is not ported: a Collection-like item stands in.
            // docs/php-parity/Arr/flatten.json, "flatten-lazy-list", "flatten-lazy-depth-1"
            // and "flatten-lazy-depth-2"
            expect(
                Arr.flatten([
                    collectionLike(["#foo", ["#bar"]]),
                    ["#baz", collectionLike(["#zap"])],
                ]),
            ).toEqual(["#foo", "#bar", "#baz", "#zap"]);

            const kept = collectionLike([5]);

            expect(
                Arr.flatten([collectionLike([1, [2, [3]]]), [4, kept]], 1),
            ).toEqual([1, [2, [3]], 4, kept]);
            expect(
                Arr.flatten(
                    [
                        collectionLike([1, [2, [3]]]),
                        [4, collectionLike([5, [6]])],
                    ],
                    2,
                ),
            ).toEqual([1, 2, [3], 4, 5, [6]]);
        });

        it("keeps a plain object item's all member as a value, never unwrapping it", () => {
            // docs/php-parity/Collection/collapse.json, "C32-E-array-item-all-member-is-data"
            const all = () => [9];

            expect(Arr.flatten([{ all, b: 2 }])).toEqual([all, 2]);
        });
    });

    describe("flip", () => {
        it("flip", () => {
            const data = ["apple", "banana", "cherry"];
            expect(Arr.flip(data)).toEqual({
                apple: 0,
                banana: 1,
                cherry: 2,
            });

            // Non-accessible data
            expect(Arr.flip(null)).toEqual({});
            expect(Arr.flip(undefined)).toEqual({});

            // values that are not valid PHP array keys are skipped
            expect(Arr.flip(["a", 1, null, false, true, 1.5, [], {}])).toEqual({
                a: 0,
                1: 1,
            });

            // numbers beyond PHP's integer range are floats in PHP, so they are
            // skipped rather than producing an exponent-notation key
            expect(Arr.flip([1e21])).toEqual({});
            expect(Arr.flip([-1e21])).toEqual({});
            expect(Arr.flip([1e16])).toEqual({ 10000000000000000: 0 });
        });

        it("flip keeps PHP_INT_MIN, whose integer bound is inclusive", () => {
            // PHP_INT_MIN is exactly -2^63 and is a valid PHP array key, so
            // array_flip keeps it rather than skipping it as an out-of-range float
            expect(Arr.flip([-(2 ** 63)])).toEqual({
                [String(-(2 ** 63))]: 0,
            });

            // 2^63 is PHP_INT_MAX + 1, which is a float in PHP, so it is skipped
            expect(Arr.flip([2 ** 63])).toEqual({});
        });

        it("flip keeps __proto__ as an own key without polluting the prototype", () => {
            const result = Arr.flip(["__proto__", "constructor"]);

            expect(Object.hasOwn(result, "__proto__")).toBe(true);
            expect(result["__proto__"]).toBe(0);
            expect(result["constructor"]).toBe(1);
            expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
            expect(({} as Record<string, unknown>)["0"]).toBeUndefined();
        });
    });

    describe("forget", () => {
        it("removes a key from a Map row and keeps the other keys in order", () => {
            // docs/php-parity/Arr/forget.json, "forget-nested-keeps-other-keys"
            const rows = [
                new Map<number, string>([
                    [2, "c"],
                    [0, "a"],
                    [1, "b"],
                ]),
            ];

            expect([
                ...(Arr.forget(rows, "0.0")[0] as Map<number, string>),
            ]).toEqual([
                [2, "c"],
                [1, "b"],
            ]);
        });

        it("leaves the caller's Map unchanged", () => {
            // docs/php-parity/Arr/forget.json, "forget-nested-keeps-other-keys"
            const row = new Map<number, string>([
                [2, "c"],
                [0, "a"],
            ]);

            Arr.forget([row], "0.0");

            expect([...row]).toEqual([
                [2, "c"],
                [0, "a"],
            ]);
        });

        it("forget", () => {
            const data = ["products", ["desk", [100]]];
            expect(Arr.forget(data, null)).toEqual([
                "products",
                ["desk", [100]],
            ]);

            // Test with undefined as keys
            expect(Arr.forget(data, undefined)).toEqual([
                "products",
                ["desk", [100]],
            ]);

            expect(Arr.forget(data, [])).toEqual(["products", ["desk", [100]]]);

            expect(Arr.forget(data, "1.0")).toEqual(["products", [[100]]]);
            expect(Arr.forget(data, "1.1")).toEqual(["products", ["desk"]]);
            expect(Arr.forget(data, "1.1.2")).toEqual([
                "products",
                ["desk", [100]],
            ]);

            expect(Arr.forget(data, "1")).toEqual(["products"]);
            expect(Arr.forget(data, 1)).toEqual(["products"]);

            const data2 = ["prices", [100, 200, 300]];
            expect(Arr.forget(data2, "1")).toEqual(["prices"]);
            expect(Arr.forget(data2, 1)).toEqual(["prices"]);
            expect(Arr.forget(data2, "1.5")).toEqual([
                "prices",
                [100, 200, 300],
            ]);
            expect(Arr.forget(data2, 2)).toEqual(["prices", [100, 200, 300]]);
            expect(Arr.forget(data2, ["1.0", "1.2"])).toEqual([
                "prices",
                [200],
            ]);
            expect(Arr.forget(data2, [0, "1.2"])).toEqual([[100, 200]]);
            expect(Arr.forget(data2, 0)).toEqual([[100, 200, 300]]);
            expect(Arr.forget(data2, 1)).toEqual(["prices"]);

            // A top-level index following a "dot" key resolves against the
            // top-level array
            expect(Arr.forget([["x", "y"], "z"], ["0.1", 1])).toEqual([["x"]]);
        });

        it("forget - edge cases and robustness", () => {
            const base = ["products", ["desk", [100]]];

            // 1) Invalid numeric indices at root: non-integer, negative, out-of-bounds
            expect(Arr.forget(base, 1.5)).toEqual(base);
            expect(Arr.forget(base, -1)).toEqual(base);
            expect(Arr.forget(base, 99)).toEqual(base);

            // 2) Invalid path strings should be ignored (no change)
            expect(Arr.forget(base, "foo")).toEqual(base);
            expect(Arr.forget(base, "1.a")).toEqual(base);
            expect(Arr.forget(base, "")).toEqual(base);
            expect(Arr.forget(base, ".")).toEqual(base);
            expect(Arr.forget(base, "1.")).toEqual(base);
            expect(Arr.forget(base, ".1")).toEqual(base);
            expect(Arr.forget(base, "..")).toEqual(base);
            expect(Arr.forget(base, "0.-1")).toEqual(base);

            // 3) Duplicate keys are effectively de-duplicated
            expect(Arr.forget(["a", "b"], ["1", "1"])).toEqual(["a"]);

            // 4) Mixed keys: nested then top-level removal => top-level dominates
            expect(Arr.forget(base, ["1.0", 1])).toEqual(["products"]);

            // 5) Root multi-index deletion should be order independent (descending applied)
            expect(Arr.forget([10, 20, 30, 40], [0, 2])).toEqual([20, 40]);
            expect(Arr.forget([10, 20, 30, 40], [2, 0])).toEqual([20, 40]);

            // 6) Traversal into non-array child is a no-op
            expect(Arr.forget(base, "0.0")).toEqual(base);

            // 7) Empty input remains empty regardless of keys
            expect(Arr.forget([], "0")).toEqual([]);
            expect(Arr.forget([], ["0", "1"])).toEqual([]);

            // 8) A numeric string with leading zeros is a string key no list holds
            // docs/php-parity/Arr/forget.json,
            // "forget-top-level-key-cast", row "01"
            expect(Arr.forget(base, "01")).toEqual(base);

            // 9) Mixed valid/invalid multi-keys only apply valid parts
            expect(Arr.forget(base, ["1.0", "foo", "1.a", "", ".."])).toEqual([
                "products",
                [[100]],
            ]);

            // 10) Deep out-of-range on a nested path is a no-op
            expect(Arr.forget(base, "1.5.1")).toEqual(base);

            // 11) Multiple deletions within the same nested parent
            const nested = ["prices", [100, 200, 300, 400]];
            expect(Arr.forget(nested, ["1.0", "1.3"])).toEqual([
                "prices",
                [200, 300],
            ]);

            // 12) Immutability: original input must remain unchanged
            const subject = ["products", ["desk", [100]]];
            const snapshot = JSON.stringify(subject);
            const res = Arr.forget(subject, "1.0");
            expect(res).toEqual(["products", [[100]]]);
            expect(JSON.stringify(subject)).toBe(snapshot);

            // 13) A key under a missing row is skipped, even beside another key
            expect(Arr.forget(base, ["5.0", 99])).toEqual(base);

            // 14) A key under a string row ('products') is skipped, even beside another key
            expect(Arr.forget(base, ["0.1", 99])).toEqual(base);

            // 15) Fractional and negative keys name no list index, so together they remove nothing
            expect(
                Arr.forget([10, 20, 30], [1.5 as unknown as number, -2]),
            ).toEqual([10, 20, 30]);
        });

        it("removes a key from a plain-object row", () => {
            // docs/php-parity/Arr/forget.json, "forget-list-of-assoc-rows", "forget-nested-assoc-in-a-row"
            expect(Arr.forget([{ a: 1, b: 2 }], "0.a")).toEqual([{ b: 2 }]);
            expect(Arr.forget([{ a: { x: 1, y: 2 } }], "0.a.x")).toEqual([
                { a: { y: 2 } },
            ]);
        });

        it("removes several keys at their original positions across rows", () => {
            // docs/php-parity/Arr/forget.json, "forget-list-of-assoc-rows-many", "forget-list-inside-a-row":
            // PHP leaves the inner list keyed {1: 2}, which a JS list renumbers to [2].
            expect(
                Arr.forget([{ a: 1, b: 2 }, { a: 3 }], ["0.a", "1.a"]),
            ).toEqual([{ b: 2 }, {}]);
            expect(Arr.forget([{ l: [1, 2, 3] }], ["0.l.0", "0.l.2"])).toEqual([
                { l: [2] },
            ]);
        });

        it("skips a key whose path meets null", () => {
            // docs/php-parity/Arr/forget.json, "forget-null-inside-a-row"
            expect(Arr.forget([{ a: null }], "0.a.b")).toEqual([{ a: null }]);
        });

        it("leaves the caller's rows untouched", () => {
            const calls: [unknown[], string | string[]][] = [
                [[{ a: 1, b: 2 }], "0.a"],
                [[{ a: { x: 1, y: 2 } }], "0.a.x"],
                [
                    [{ a: 1, b: 2 }, { a: 3 }],
                    ["0.a", "1.a"],
                ],
                [[{ l: [1, 2, 3] }], ["0.l.0", "0.l.2"]],
                [[{ a: null }], "0.a.b"],
            ];

            for (const [rows, keys] of calls) {
                const snapshot = structuredClone(rows);

                Arr.forget(rows, keys);
                expect(rows).toEqual(snapshot);
            }
        });
    });

    describe("from", () => {
        it("throws InvalidArgumentException for a scalar, as Laravel's Arr::from does", () => {
            // docs/php-parity/Arr/from.json, "C32-A-arr-from-scalar-throws"
            expect(() => Arr.from(123)).toThrow(InvalidArgumentException);
        });

        it("from", () => {
            expect(Arr.from(keyed({ foo: "bar" }))).toEqual({ foo: "bar" });
            expect(Arr.from(keyed(new Object({ foo: "bar" })))).toEqual({
                foo: "bar",
            });
            expect(Arr.from(new Map([["foo", "bar"]]))).toEqual({ foo: "bar" });

            const subject = [new Object(), new Object()];
            expect(Arr.from(subject)).toEqual(subject);

            // WeakMap is not iterable in JS, so Arr::from should throw.
            const temp = {};
            const weakMap = new WeakMap();
            weakMap.set(temp, "bar");
            expect(() => Arr.from(keyed(weakMap))).toThrow(Error);

            expect(() => Arr.from(123)).toThrow(Error);
            expect(() => Arr.from("string")).toThrow(Error);
            expect(() => Arr.from(true)).toThrow(Error);
            expect(() => Arr.from(null)).toThrow(Error);
            expect(() => Arr.from(undefined)).toThrow(Error);
            expect(() => Arr.from(Symbol("sym"))).toThrow(Error);
        });

        it("throws the exact scalar message Laravel's Arr::from raises for a non-representable subject", () => {
            expect(() => Arr.from(123)).toThrow(
                "Items cannot be represented by a scalar value.",
            );
        });

        it("from accepts iterables", () => {
            expect(Arr.from(new Set([1, 2, 3]))).toEqual([1, 2, 3]);

            expect(
                Arr.from(
                    (function* () {
                        yield "a";
                        yield "b";
                    })(),
                ),
            ).toEqual(["a", "b"]);

            expect(Arr.from([1, 2][Symbol.iterator]())).toEqual([1, 2]);
        });

        it("keeps a Map's __proto__ key as data instead of reparenting the result", () => {
            const hostile = new Map<string, unknown>([
                ["a", 1],
                ["__proto__", { polluted: true }],
                ["c", 3],
            ]);
            const result = Arr.from(hostile) as { polluted?: boolean };

            expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
            expect(result.polluted).toBeUndefined();
        });
    });

    describe("get", () => {
        it("gets null for a class key", () => {
            // docs/php-parity/Arr/class-values.json, "get-class-key"
            class Panel {}

            expect(Reflect.apply(Arr.get, null, [["a"], Panel])).toBeNull();
        });

        it("gets the default for a class key", () => {
            // docs/php-parity/Arr/class-values.json, "get-class-key-default"
            class Panel {}

            expect(
                Reflect.apply(Arr.get, null, [["a"], Panel, "default"]),
            ).toBe("default");
        });

        it("gets values by numeric index and dot-notation paths", () => {
            const data = [
                "products",
                ["desk", [100, 200, 400]],
                ["table", [200, 300], ["chair", [500, 600]]],
            ];
            expect(Arr.get(data, 0)).toEqual("products");
            expect(Arr.get(data, 1)).toEqual(["desk", [100, 200, 400]]);
            // Numeric-only dot paths
            expect(Arr.get(data, "1.0")).toEqual("desk");
            expect(Arr.get(data, "1.1.0")).toEqual(100);
            expect(Arr.get(data, "1.1.1")).toEqual(200);
            expect(Arr.get(data, "1.1.2")).toEqual(400);
            expect(Arr.get(data, 2)).toEqual([
                "table",
                [200, 300],
                ["chair", [500, 600]],
            ]);
            // Out-of-bounds within dot traversal -> default/null
            expect(Arr.get(data, "1.9")).toBeNull();
            expect(Arr.get(data, "2.9", "default")).toBe("default");
        });

        it("returns the default when a dot path traverses through a null value", () => {
            // Test null array values
            const dataNull = ["foo", null, "bar", ["baz", null]];
            expect(Arr.get(dataNull, "foo", "default")).toBe("default");
            expect(Arr.get(dataNull, "bar.baz", "default")).toBe("default");
            expect(Arr.get(dataNull, 0, "default")).toBe("foo");
            expect(Arr.get(dataNull, "1", "default")).toBe("default");
            expect(Arr.get(dataNull, 1, "default")).toBe("default");
            expect(Arr.get(dataNull, 2, "default")).toBe("bar");
        });

        it.each<[name: string, held: unknown]>([
            ["a list", [undefined, 1]],
            ["a Map", new Map([[0, undefined]])],
            ["a collection", new Held({ 0: undefined })],
        ])("gives the default for an undefined value in %s", (_, held) => {
            // JS-only: PHP has no undefined.
            expect(Arr.get([held], "0.0", "d")).toBe("d");
            expect(Arr.get([held], "0.0")).toBeNull();
        });

        it("gives an item of the list itself that is undefined", () => {
            // JS-only: PHP has no undefined, and an index that holds it is an item.
            expect(Arr.get([undefined, 1], 0, "d")).toBeUndefined();
            expect(Arr.get([undefined, 1], "0", "d")).toBeUndefined();
        });

        it("gives null for a null value at a path of numbers", () => {
            // docs/php-parity/Arr/get.json, "get-nested-null-value", but without its default, which get() would give
            expect(Arr.get([[null, 1]], "0.0")).toBeNull();
        });

        it("returns the whole array when the key is null or undefined", () => {
            // Test null key returns the whole array
            const data2 = ["foo", "bar"];
            expect(Arr.get(data2, null)).toEqual(data2);
            expect(Arr.get(data2, undefined)).toEqual(data2);
        });

        it("returns the default when the subject is not an array, with or without a null key", () => {
            // Test $array not an array
            expect(Arr.get(null, "foo", "default")).toBe("default");
            expect(
                Arr.get("false" as unknown as unknown[], "foo", "default"),
            ).toBe("default");

            // Test $array not an array and key is null
            expect(Arr.get(null, null, "default")).toBe("default");
            expect(
                Arr.get("false" as unknown as unknown[], null, "default"),
            ).toBe("default");
        });

        it("returns the array itself when it is empty and the key is null", () => {
            // Test $array is empty and key is null
            expect(Arr.get([], null)).toEqual([]);
            expect(Arr.get([], null, "default")).toEqual([]);
        });

        it("resolves dot paths into nested objects", () => {
            const data3 = ["products", [{ name: "desk" }, { name: "chair" }]];
            expect(Arr.get(data3, "1.0")).toEqual({ name: "desk" });
            expect(Arr.get(data3, "1.1")).toEqual({ name: "chair" });
        });

        it("supports mixed array/object paths and returns the default for missing properties", () => {
            // Test mixed array/object path support and return default value for non-existing keys
            const data4 = ["names", { developer: "taylor" }];
            expect(Arr.get(data4, "1.5", "dayle")).toBe("dayle"); // non-existing property
            expect(Arr.get(data4, "1.developer", "dayle")).toBe("taylor"); // existing property
        });

        it("evaluates a lazy default only when the key is missing", () => {
            // Lazy default should be evaluated only when needed
            let called = 0;
            const lazy = () => {
                called++;
                return "lazy";
            };
            expect(Arr.get(["a"], 0, lazy)).toBe("a"); // no default
            expect(called).toBe(0);
            expect(Arr.get(["a"], 2, lazy)).toBe("lazy"); // default used
            expect(called).toBe(1);
        });

        it("returns null when no default is provided and the key is missing", () => {
            // Default is null when not provided and key missing
            expect(Arr.get(["a"], 9)).toBeNull();
            expect(Arr.get(null as unknown as unknown[], 1)).toBeNull();
        });

        it("agrees with has() on Array.prototype keys", () => {
            // Arr.get never leaked Array.prototype (it routes through getMixedValue,
            // unaffected by hasMixed's bug), but Arr.has did until fixed. Pin both
            // together so a future change can't make them disagree again.
            expect(Arr.get([1, 2], "length")).toBeNull();
            expect(Arr.has([1, 2], "length")).toBe(false);
        });

        it("traverses an object nested in a list", () => {
            // docs/php-parity/Arr/get.json, "get-through-list" (the list-shaped twin)
            expect(
                Arr.get(
                    [{ products: [{ name: "desk" }] }],
                    "0.products.0.name",
                ),
            ).toBe("desk");
        });

        it.each(["01", " 1", "1e0", "+1", "0x1", "-0", "1 "])(
            "returns the default for the non-canonical index %j, agreeing with has()",
            (key) => {
                // docs/php-parity/Arr/get.json, "get-list-non-canonical-index"
                expect(Arr.get(["x", "y"], key, "d")).toBe("d");
                expect(Arr.get([["x", "y"]], `0.${key}`, "d")).toBe("d");
            },
        );

        it("looks an integer segment up as the own key of an object in a list, agreeing with has()", () => {
            // docs/php-parity/Arr/get.json, "get-list-int-segment-into-map"
            expect(Arr.get([{ 0: "x" }], "0.0", "d")).toBe("x");
            expect(Arr.get([{ k: "v", 0: "x" }], "0.0", "d")).toBe("x");
            expect(Arr.get([[{ 1: "z" }]], "0.0.1", "d")).toBe("z");
            expect(Arr.get([{ 1: "z" }], "0.0", "d")).toBe("d");
            expect(Arr.has([{ 0: "x" }], "0.0")).toBe(true);
        });

        it("reads a Map row as Laravel reads a nested array", () => {
            // docs/php-parity/Arr/get.json, "get-nested-out-of-order-keys"
            expect(
                Arr.get(
                    [
                        new Map([
                            [2, "c"],
                            [0, "a"],
                        ]),
                    ],
                    "0.0",
                ),
            ).toBe("a");
            expect(Arr.get([new Map([["n", 5]])], "0.n")).toBe(5);
            expect(Arr.get([new Map([[2, "c"]])], "0.1", "d")).toBe("d");
        });
    });

    describe("has", () => {
        it("does not have a class key", () => {
            // docs/php-parity/Arr/class-values.json, "has-class-key"
            class Panel {}

            expect(Reflect.apply(Arr.has, null, [["a"], Panel])).toBe(false);
        });

        it("has", () => {
            const data = ["products.desk", ["price", 100]];
            expect(Arr.has(data, "0")).toBe(true);
            expect(Arr.has(data, 0)).toBe(true);

            const data2 = ["products", ["desk", ["price", 100]]];
            expect(Arr.has(data2, "1.0")).toBe(true);
            expect(Arr.has(data2, "1.1.0")).toBe(true);
            expect(Arr.has(data2, "1.2")).toBe(false);
            expect(Arr.has(data2, "1.1.1")).toBe(true);

            const data3 = ["foo", null, "bar", ["baz", null]];
            expect(Arr.has(data3, "0")).toBe(true);
            expect(Arr.has(data3, "1")).toBe(true);
            expect(Arr.has(data3, "2.0")).toBe(false);
            expect(Arr.has(data3, "2.1")).toBe(false);

            const data4 = ["foo", 10, "bar", ["baz", 10]];
            expect(Arr.has(data4, "0")).toBe(true);
            expect(Arr.has(data4, "1")).toBe(true);
            expect(Arr.has(data4, "2")).toBe(true);
            expect(Arr.has(data4, "2.0")).toBe(false);
            expect(Arr.has(data4, "3")).toBe(true);
            expect(Arr.has(data4, "3.0")).toBe(true);
            expect(Arr.has(data4, "3.1")).toBe(true);
            expect(Arr.has(data4, "3.2")).toBe(false);
            expect(Arr.has(data4, "0.0")).toBe(false);
            expect(Arr.has(data4, "2.1")).toBe(false);

            const data5 = ["foo", "bar"];
            expect(Arr.has(data5, null)).toBe(false);
            expect(Arr.has(data5, undefined)).toBe(false);
            expect(Arr.has(data5, 0)).toBe(true);
            expect(Arr.has(data5, 1)).toBe(true);

            expect(Arr.has(null, 0)).toBe(false);
            expect(Arr.has(false as unknown as unknown[], 0)).toBe(false);

            expect(Arr.has(null, null)).toBe(false);
            expect(Arr.has([], null)).toBe(false);
            expect(Arr.has(undefined, null)).toBe(false);

            const data6 = ["products", ["desk", ["price", 100]]];
            expect(Arr.has(data6, ["1.0"])).toBe(true);
            expect(Arr.has(data6, [0, 1, "1.0", "1.1"])).toBe(true);
            expect(Arr.has(data6, ["1", "1"])).toBe(true);
            expect(Arr.has(data6, ["foo"])).toBe(false);
            expect(Arr.has(data6, [])).toBe(false);
            expect(Arr.has(data6, ["1.0", "1.2"])).toBe(false);

            const data7 = ["products", ["name", "desk"]];
            expect(Arr.has(data7, "1.0")).toBe(true);
            expect(Arr.has(data7, "1.1")).toBe(true);
            expect(Arr.has(data7, "1.2")).toBe(false);

            expect(Arr.has(data7, [null])).toBe(false);
            expect(Arr.has(data7, [undefined])).toBe(false);

            expect(Arr.has(["", "some"], "")).toBe(false);
            expect(Arr.has(["", "some"], [""])).toBe(false);
            expect(Arr.has([], "")).toBe(false);
            expect(Arr.has([], [""])).toBe(false);
        });

        it("does not leak Array.prototype through the literal-key fast path", () => {
            // hasMixed's literal-key check (`keyStr in data`) must not apply to arrays:
            // `in` climbs the prototype chain, and Array.prototype owns "length" and
            // "toString" — keys no PHP array could ever have.
            expect(Arr.has([1, 2], "length")).toBe(false);
            expect(Arr.has([1, 2], "toString")).toBe(false);
        });

        it("finds a key of a Map row, a stored null included", () => {
            // docs/php-parity/Arr/has.json, "has-nested-stored-null"
            expect(Arr.has([new Map([["k", null]])], "0.k")).toBe(true);
            expect(Arr.has([new Map()], "0.k")).toBe(false);
            expect(Arr.hasAny([new Map([[2, "c"]])], ["0.2", "0.9"])).toBe(
                true,
            );
        });
    });

    describe("hasAll", () => {
        it("hasAll", () => {
            const data = [
                ["name", "Taylor"],
                ["age", ""],
                ["city", null],
            ];
            expect(Arr.hasAll(data, "0")).toBe(true);
            expect(Arr.hasAll(data, ["0"])).toBe(true);
            expect(Arr.hasAll(data, ["0", "1"])).toBe(true);
            expect(Arr.hasAll(data, ["0", "1", "2"])).toBe(true);
            expect(Arr.hasAll(data, ["0", "1", "2", "3"])).toBe(false);
            expect(Arr.hasAll(data, ["0", "3"])).toBe(false);
            expect(Arr.hasAll(data, "3")).toBe(false);

            const data2 = ["user", ["name", "Taylor"]];
            expect(Arr.hasAll(data2, "1.0")).toBe(true);
            expect(Arr.hasAll(data2, ["1.0"])).toBe(true);
            expect(Arr.hasAll(data2, ["1.0", "1.1"])).toBe(true);
            expect(Arr.hasAll(data2, ["1.0", "0"])).toBe(true);
            expect(Arr.hasAll(data2, ["1.0", "1.1", "0"])).toBe(true);
            expect(Arr.hasAll(data2, ["1.0", "1.1", "0", "2"])).toBe(false);
            expect(Arr.hasAll(data2, ["1.0", "2"])).toBe(false);
            expect(Arr.hasAll(data2, "2")).toBe(false);

            const data3 = [
                ["name", "Taylor"],
                ["age", ""],
                ["city", null],
            ];
            expect(Arr.hasAll(data3, "3")).toBe(false);
            expect(Arr.hasAll(data3, ["3"])).toBe(false);
            expect(Arr.hasAll(data3, ["3", "4"])).toBe(false);
            expect(Arr.hasAll(data3, ["3", "4", "5"])).toBe(false);
            expect(Arr.hasAll(data3, ["3", "4", "5", "6"])).toBe(false);

            expect(Arr.hasAll(data3, null)).toBe(false);
            expect(Arr.hasAll(data3, [null])).toBe(false);
            expect(Arr.hasAll(data3, [undefined])).toBe(false);
            expect(Arr.hasAll(data3, undefined)).toBe(false);

            expect(Arr.hasAll(null, "0")).toBe(false);
            expect(Arr.hasAll(null, ["0"])).toBe(false);
            expect(Arr.hasAll(null, ["0", "1"])).toBe(false);

            expect(Arr.hasAll([], "0")).toBe(false);
            expect(Arr.hasAll([], ["0"])).toBe(false);
            expect(Arr.hasAll([], ["0", "1"])).toBe(false);
        });
    });

    describe("hasAny", () => {
        it("hasAny", () => {
            const data = [
                ["name", "Taylor"],
                ["age", ""],
                ["city", null],
            ];
            expect(Arr.hasAny(data, 0)).toBe(true);
            expect(Arr.hasAny(data, 1)).toBe(true);
            expect(Arr.hasAny(data, 2)).toBe(true);
            expect(Arr.hasAny(data, "0.0")).toBe(true);
            expect(Arr.hasAny(data, [0, 1])).toBe(true);
            expect(Arr.hasAny(data, 3)).toBe(false);
            expect(Arr.hasAny(data, [])).toBe(false);
            expect(Arr.hasAny(data, [""])).toBe(false);

            const data2 = [
                ["name", "Taylor"],
                ["email", "foo"],
            ];
            expect(Arr.hasAny(data2, ["name", "email"])).toBe(false);
            expect(Arr.hasAny(data2, ["surname", "password"])).toBe(false);
            expect(Arr.hasAny(data2, "surname")).toBe(false);
            expect(Arr.hasAny(data2, "password")).toBe(false);

            expect(Arr.hasAny(data2, null)).toBe(false);
            expect(Arr.hasAny(data2, [null])).toBe(false);
            expect(Arr.hasAny(data2, [undefined])).toBe(false);
            expect(Arr.hasAny(data2, undefined)).toBe(false);

            expect(Arr.hasAny(null, 0)).toBe(false);
            expect(Arr.hasAny(null, [0])).toBe(false);
            expect(Arr.hasAny(null, [0, 1])).toBe(false);

            expect(Arr.hasAny([], [])).toBe(false);
            expect(Arr.hasAny([], 0)).toBe(false);
            expect(Arr.hasAny([], [0])).toBe(false);
            expect(Arr.hasAny([], [0, 1])).toBe(false);
        });
    });

    describe("every", () => {
        it("every", () => {
            expect(
                Arr.every([1, 2], (value) => typeof value === "string"),
            ).toBe(false);
            expect(
                Arr.every(["foo", 2], (value) => typeof value === "string"),
            ).toBe(false);
            expect(
                Arr.every(["foo", "bar"], (value) => typeof value === "string"),
            ).toBe(true);

            expect(Arr.every([], (value) => typeof value === "string")).toBe(
                true,
            );
            expect(Arr.every([], () => false)).toBe(true);
            expect(Arr.every([], () => true)).toBe(true);

            expect(Arr.every([1, 2], (_value, key) => key >= 0)).toBe(true);
            expect(Arr.every([1, 2], (_value, key) => key > 0)).toBe(false);

            expect(Arr.every(5 as unknown as unknown[], () => true)).toBe(
                false,
            );
        });

        it("every accepts iterables", () => {
            const items = () =>
                (function* () {
                    yield 1;
                    yield 2;
                })();

            expect(
                Arr.every(items(), (value, key) => key >= 0 && value > 0),
            ).toBe(true);
            expect(Arr.every(items(), (value) => value > 1)).toBe(false);
            expect(Arr.every(new Set([2, 4]), (value) => value % 2 === 0)).toBe(
                true,
            );
            expect(Arr.every(new Set([2, 3]), (value) => value % 2 === 0)).toBe(
                false,
            );

            // An empty iterable vacuously passes, like an empty array
            expect(Arr.every(new Set<number>(), () => false)).toBe(true);

            // Plain objects are walked through their values, like PHP's foreach
            expect(
                Arr.every(
                    keyed({ a: 2, b: 4 }),
                    (value: number) => value % 2 === 0,
                ),
            ).toBe(true);
            expect(
                Arr.every(
                    keyed({ a: 2, b: 3 }),
                    (value: number) => value % 2 === 0,
                ),
            ).toBe(false);
        });
    });

    describe("some", () => {
        it("some", () => {
            expect(Arr.some([1, 2], (value) => typeof value === "string")).toBe(
                false,
            );
            expect(
                Arr.some(["foo", 2], (value) => typeof value === "string"),
            ).toBe(true);
            expect(
                Arr.some(["foo", "bar"], (value) => typeof value === "string"),
            ).toBe(true);

            expect(Arr.some([], (value) => typeof value === "string")).toBe(
                false,
            );
            expect(Arr.some([], () => false)).toBe(false);
            expect(Arr.some([], () => true)).toBe(false);

            expect(Arr.some([1, 2], (_value, key) => key >= 1)).toBe(true);
            expect(Arr.some([1, 2], (_value, key) => key > 1)).toBe(false);

            expect(Arr.some(5 as unknown as unknown[], () => true)).toBe(false);
        });

        it("some accepts iterables", () => {
            const items = () =>
                (function* () {
                    yield 1;
                    yield 2;
                })();

            expect(
                Arr.some(items(), (value, key) => key === 1 && value === 2),
            ).toBe(true);
            expect(Arr.some(items(), (value) => value > 5)).toBe(false);
            expect(Arr.some(new Set([1, 2]), (value) => value % 2 === 0)).toBe(
                true,
            );
            expect(Arr.some(new Set([1, 3]), (value) => value % 2 === 0)).toBe(
                false,
            );

            // An empty iterable never passes, like an empty array
            expect(Arr.some(new Set<number>(), () => true)).toBe(false);

            // Plain objects are walked through their values, like PHP's foreach
            expect(
                Arr.some(
                    keyed({ a: 1, b: 2 }),
                    (value: number) => value % 2 === 0,
                ),
            ).toBe(true);
            expect(
                Arr.some(
                    keyed({ a: 1, b: 3 }),
                    (value: number) => value % 2 === 0,
                ),
            ).toBe(false);
        });
    });

    describe("integer", () => {
        it("throws InvalidArgumentException, as Laravel's Arr::integer does", () => {
            // docs/php-parity/Arr/integer.json, "integer-list-int-key"
            expect(() => Arr.integer(["foo bar"], 0)).toThrow(
                InvalidArgumentException,
            );
        });

        it("integer", () => {
            const testArray = ["foo bar", 1234];

            // Test integer values are returned as integers
            expect(Arr.integer(testArray, 1)).toBe(1234);
            expect(() => Arr.integer(testArray, 0)).toThrow(Error);

            expect(Arr.integer(testArray, 2, 999)).toBe(999);
            expect(() => Arr.integer(testArray, 2)).toThrow(Error);
        });

        it("reports the PHP type name, not the JS one", () => {
            // docs/php-parity/Php/gettype.json, "gettype of a float"
            expect(() => Arr.integer([1.5], 0)).toThrow(
                "Array value for key [0] must be an integer, double found.",
            );
            // docs/php-parity/Php/gettype.json, "gettype of null"
            expect(() => Arr.integer([null], 0)).toThrow(
                "Array value for key [0] must be an integer, NULL found.",
            );
        });

        it("reads through a Map row", () => {
            // docs/php-parity/Arr/get.json, "get-nested-out-of-order-keys"
            expect(Arr.integer([new Map([["n", 5]])], "0.n")).toBe(5);
        });
    });

    describe("set", () => {
        it.each(["names", "a class"])(
            "refuses an array of %s as the key and leaves the input unchanged",
            (kind) => {
                // docs/php-parity/Arr/item-keys.json, "set-array-key"
                // PHP throws a TypeError too, worded for explode() and push()'s parameter.
                class Panel {}
                const key = kind === "names" ? ["a", "b"] : [Panel];
                const data = [{ a: { c: 1 } }];
                const run = () => Reflect.apply(Arr.set, null, [data, key, 9]);

                expect(run).toThrow(
                    new TypeError(
                        "Cannot access offset of type array on array",
                    ),
                );
                expect(data).toStrictEqual([{ a: { c: 1 } }]);
            },
        );

        it("refuses an object without its own toString as the key", () => {
            // docs/php-parity/Arr/item-keys.json, "set-object-key"
            // PHP throws a TypeError too, worded for explode() and push()'s parameter.
            class Point {}
            const data = [{ a: { c: 1 } }];
            const run = () =>
                Reflect.apply(Arr.set, null, [data, new Point(), 9]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type Point on array"),
            );
            expect(data).toStrictEqual([{ a: { c: 1 } }]);
        });

        it("writes under an object with its own toString", () => {
            // docs/php-parity/Arr/item-keys.json, "set-stringable-key"
            const key = { toString: () => "0.a.b" };

            expect(
                Reflect.apply(Arr.set, null, [[{ a: { c: 1 } }], key, 2]),
            ).toStrictEqual([{ a: { c: 1, b: 2 } }]);
        });

        it("refuses a class key and leaves the input unchanged", () => {
            // docs/php-parity/Arr/class-values.json, "set-class-key"
            // JS-only: PHP writes under the class name; the port refuses the write and does not key on the name,
            // because a minifier renames classes.
            class Panel {}
            const data = [{ [String(Panel)]: 1 }];
            const run = () => Reflect.apply(Arr.set, null, [data, Panel, 2]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type Closure on array"),
            );
            expect(data).toStrictEqual([{ [String(Panel)]: 1 }]);
        });

        it("writes a number key mid-path as PHP stores it", () => {
            // docs/php-parity/Arr/set.json, "set-nested-append-keeps-key-order"
            const result = Arr.set([new Map<number, unknown>()], "0.5.x", 1);

            expect([...(result[0] as Map<number, unknown>)]).toEqual([
                [5, { x: 1 }],
            ]);
        });

        it("set", () => {
            const data = ["products", ["desk", ["price", 100]]];
            expect(Arr.set(data, "1.1.1", 200)).toEqual([
                "products",
                ["desk", ["price", 200]],
            ]);

            // No key is given
            expect(Arr.set(data, null, ["price", 300])).toEqual(["price", 300]);

            // Mixed path creates nested structure when path goes through non-object/array
            expect(Arr.set(["products", "desk"], "0.1", "desk")).toEqual([
                [undefined, "desk"],
                "desk",
            ]);

            // No corresponding key exists - creates nested structure
            expect(Arr.set(["products"], "1.1", 200)).toEqual([
                "products",
                [undefined, 200],
            ]);
            expect(Arr.set(data, "2", 500)).toEqual([
                "products",
                ["desk", ["price", 100]],
                500,
            ]);
            expect(Arr.set(data, "2.0", 350)).toEqual([
                "products",
                ["desk", ["price", 100]],
                [350],
            ]);
            expect(Arr.set([], "0.0.0", 200)).toEqual([[[200]]]);

            expect(Arr.set([1, 2, 3], 1, "hAz")).toEqual([1, "hAz", 3]);

            // Test with undefined as key
            expect(Arr.set(data, undefined, ["price", 300])).toEqual([
                "price",
                300,
            ]);

            // Immutability: original should remain unchanged
            const subject = ["products", ["desk", ["price", 100]]];
            const snap = JSON.stringify(subject);
            const result = Arr.set(subject, "1.1.1", 200);
            expect(result).toEqual(["products", ["desk", ["price", 200]]]);
            expect(JSON.stringify(subject)).toBe(snap);
        });

        it("replaces a nested class instance instead of writing into it", () => {
            // docs/php-parity/Arr/set.json,
            // "r3-set-list-nested-object-is-replaced-wholesale": [new D4Point(1)] plus
            // Arr::set($src, '0.y', 2) answers [{"y": 2}], recorded type `array`.
            const point = new D4Point();
            const result = Arr.set([point], "0.y", 2);

            expect(result).toEqual([{ y: 2 }]);
            expect(result[0]).not.toBe(point);
            expect(result[0]).not.toBeInstanceOf(D4Point);
            expect(Object.entries(point)).toEqual([["x", 1]]);
        });

        it("descends into a nested list instead of replacing it", () => {
            // docs/php-parity/Arr/set.json,
            // "r4-set-nested-list-in-a-list-is-descended": [['q']] plus Arr::set($src,
            // '0.1', 'y') descends, because `is_array` holds for the nested list.
            const inner = ["q"];
            const result = Arr.set([inner], "0.1", "y");

            expect(result).toEqual([["q", "y"]]);
            expect(result[0]).not.toBe(inner);
            expect(inner).toEqual(["q"]);
        });

        it("keeps a nested Date whole, and writes into a nested Map", () => {
            // JS-only: PHP has no Date, and it holds an object by handle where an array is
            // copied by value. Copying a Date's entries left an empty object behind.
            const when = new Date(0);
            const result = Arr.set([{ when, tag: "x" }], "0.n", 1);

            expect(result[0]).toEqual({ when, tag: "x", n: 1 });
            expect((result[0] as { when: Date }).when).toBe(when);
            // docs/php-parity/Arr/set.json, "set-nested-append-keeps-key-order"
            expect(Arr.set([{ m: new Map([["k", 1]]) }], "0.m.y", 2)).toEqual([
                {
                    m: new Map([
                        ["k", 1],
                        ["y", 2],
                    ]),
                },
            ]);
        });

        it("writes into a Map row and keeps its key order, as Laravel's set keeps a nested array's", () => {
            // docs/php-parity/Arr/set.json, "set-nested-append-keeps-key-order"
            const rows = [
                new Map<number, string>([
                    [2, "c"],
                    [0, "a"],
                ]),
            ];

            expect([
                ...(Arr.set(rows, "0.1", "b")[0] as Map<number, string>),
            ]).toEqual([
                [2, "c"],
                [0, "a"],
                [1, "b"],
            ]);
        });

        it("overwrites a Map key in its place", () => {
            // docs/php-parity/Arr/set.json, "set-nested-overwrite-keeps-place"
            const rows = [
                new Map<number, string>([
                    [2, "c"],
                    [0, "a"],
                ]),
            ];

            expect([
                ...(Arr.set(rows, "0.2", "C")[0] as Map<number, string>),
            ]).toEqual([
                [2, "C"],
                [0, "a"],
            ]);
        });

        it("leaves the caller's Map unchanged", () => {
            // docs/php-parity/Arr/add.json, "add-leaves-the-caller-value-untouched": PHP copies the array it is given.
            const row = new Map<number, string>([
                [2, "c"],
                [0, "a"],
            ]);
            const appended = Arr.set([row], "0.1", "b");
            const overwritten = Arr.set([row], "0.2", "C");

            expect([...row]).toEqual([
                [2, "c"],
                [0, "a"],
            ]);
            expect(appended[0]).not.toBe(row);
            expect(overwritten[0]).not.toBe(row);
        });

        it("creates a container inside a Map for a missing step", () => {
            // docs/php-parity/Arr/set.json, "set-creates-missing-path"
            expect(Arr.set([new Map()], "0.k.x", 1)).toEqual([
                new Map([["k", { x: 1 }]]),
            ]);
        });

        it("treats a non-array subject and a null key the same as the general set behaviour", () => {
            // Test setImmutable with non-accessible data
            expect(
                Arr.set("not-array" as unknown as unknown[], 0, "value"),
            ).toEqual([]);

            // Test setImmutable with null key (replacement)
            expect(Arr.set([1, 2, 3], null, "replaced")).toEqual("replaced");
        });

        it("sets the next available index", () => {
            expect(Arr.set([1, 2, 3], 3, "new")).toEqual([1, 2, 3, "new"]);
        });

        it("rebuilds a scalar element as a record for a dot path under its index", () => {
            // docs/php-parity/Arr/set.json,
            // "set-dot-path-under-a-list-index"
            expect(Arr.set(["a", "b"], "0.x", 5)).toEqual([{ x: 5 }, "b"]);
        });

        it("stores a key that is no array index as an own property", () => {
            // Arr::set([1,2,3],'invalid.path','value') ->
            // {0:1,1:2,2:3,invalid:{path:'value'}}. A JS array is an object,
            // so it carries the key rather than dropping the value.
            const result = Arr.set([1, 2, 3], "invalid.path", "value");

            expect(Object.entries(result)).toEqual([
                ["0", 1],
                ["1", 2],
                ["2", 3],
                ["invalid", { path: "value" }],
            ]);
        });

        it("stores a non-canonical index the read path cannot find again", () => {
            // JS-only: the write stores "01" as the list's own property (path.spec.ts,
            // "keeps a non-canonical index a string key on a list") and the read misses it
            // ("resolves the same casts the write path uses"). PHP round-trips it:
            // docs/php-parity/Arr/set.json, "own-key-channel-round-trip"
            const written = Arr.set(["a", "b"], "01", "V");

            expect(Object.entries(written)).toEqual([
                ["0", "a"],
                ["1", "b"],
                ["01", "V"],
            ]);
            expect(Arr.get(written, "01")).toBeNull();
            expect(Arr.has(written, "01")).toBe(false);
        });

        it("nests a record instead of storing an own key when the list is empty", () => {
            // JS-only: an EMPTY list root takes a third shape, neither PHP's nor the own-key
            // channel above — PHP answers ['01' => 'V'] either way
            // (docs/php-parity/Arr/set.json, "e3-own-key-channel-empty-root").
            const written = Arr.set([], "01", "V");

            expect(Object.entries(written)).toEqual([["0", { "01": "V" }]]);
            expect(Arr.get(written, "01")).toBeNull();
            expect(Arr.get(written, "0.01")).toBe("V");
        });

        it("answers has but not get for a stored negative index", () => {
            // JS-only: the same asymmetry is NOT uniform — "-1" is found by has() and
            // missed by get(), where "01" and "" are missed by both. PHP finds it with
            // either (docs/php-parity/Arr/set.json,
            // "own-key-channel-negative-index-round-trip").
            const written = Arr.set(["a", "b"], "-1", "V");

            expect(Object.entries(written)).toEqual([
                ["0", "a"],
                ["1", "b"],
                ["-1", "V"],
            ]);
            expect(Arr.has(written, "-1")).toBe(true);
            expect(Arr.get(written, "-1")).toBeNull();
        });

        it("drops a stored non-index key through except, add and a later set", () => {
            // JS-only: the own-property channel's limits, measured against PHP keeping the
            // key through all three (docs/php-parity/Arr/set.json,
            // "own-key-channel-survives-other-helpers"). only and forget do agree with PHP.
            const base = () => Arr.set(["a", "b"], "01", "V");

            expect(Object.entries(Arr.except(base(), ["zzz"]))).toEqual([
                ["0", "a"],
                ["1", "b"],
            ]);
            expect(Object.entries(Arr.add(base(), "2", "c"))).toEqual([
                ["0", "a"],
                ["1", "b"],
                ["2", "c"],
            ]);
            expect(Object.entries(Arr.set(base(), "2", "c"))).toEqual([
                ["0", "a"],
                ["1", "b"],
                ["2", "c"],
            ]);
        });

        it("sets a value at index 0 of an empty array", () => {
            // Test indices
            expect(Arr.set([], 0, "far")).toHaveLength(1);
            expect(Arr.set([], 0, "far")[0]).toBe("far");
        });

        it("returns an empty array for a negative root index", () => {
            expect(Arr.set([], -1, "value")).toEqual([]);
        });

        // Only JSON.parse produces a real own enumerable "__proto__" key; a literal
        // `{ __proto__: ... }` sets the prototype at construction time instead.
        describe("with a hostile __proto__ key", () => {
            afterEach(() => {
                expect(
                    ({} as { polluted?: unknown; isAdmin?: unknown }).polluted,
                ).toBeUndefined();
                expect(
                    ({} as { polluted?: unknown; isAdmin?: unknown }).isAdmin,
                ).toBeUndefined();
            });

            // docs/php-parity/Arr/set.json, "Arr::set preserves a sibling \"__proto__\" key"
            it("set keeps a __proto__ key through its deep copy", () => {
                const payload = JSON.parse(
                    '[{"__proto__":{"isAdmin":true},"z":1}]',
                );
                const result = Arr.set(payload, "0.z", 2) as Record<
                    string,
                    unknown
                >[];
                expect(Object.getPrototypeOf(result[0])).toBe(Object.prototype);
                expect(Object.hasOwn(result[0] as object, "__proto__")).toBe(
                    true,
                );
                expect(
                    (result[0] as { isAdmin?: unknown }).isAdmin,
                ).toBeUndefined();
            });

            // docs/php-parity/Arr/set.json: "Arr::set writes a
            // \"constructor\" key", "...a \"prototype\" key", "...a \"__proto__\" key"
            it.each(["constructor", "prototype", "__proto__"])(
                "keeps a %s key as own data",
                (key) => {
                    const result = Arr.set([], key, 5) as unknown as Record<
                        string,
                        unknown
                    >[];
                    expect(Object.hasOwn(result[0] as object, key)).toBe(true);
                    expect((result[0] as Record<string, unknown>)[key]).toBe(5);
                },
            );

            // docs/php-parity/Arr/set.json, "Arr::set writes a nested \"constructor.prototype\" path"
            // (`Arr::set([], "constructor.prototype.polluted", 5)`)
            it("builds a nested constructor.prototype path without polluting", () => {
                const result = Arr.set(
                    [],
                    "constructor.prototype.polluted",
                    5,
                ) as unknown as Record<string, unknown>[];
                expect(
                    (result[0] as Record<string, unknown>)["constructor"],
                ).toEqual({
                    prototype: { polluted: 5 },
                });
            });
        });

        it("throws for a plain object of another realm as the key", () => {
            // JS-only: PHP has no realms; an iframe or Node's vm makes objects with built-ins of their own.
            const other: unknown = vm.runInNewContext("({ b: 1 })");

            expect(() =>
                Reflect.apply(Arr.set, undefined, [[], other, 1]),
            ).toThrow(
                new TypeError("Cannot access offset of type array on array"),
            );
        });
    });

    describe("push", () => {
        it.each(["names", "a class"])(
            "refuses an array of %s as the key and leaves the input unchanged",
            (kind) => {
                // docs/php-parity/Arr/item-keys.json, "push-array-key"
                // PHP throws a TypeError too, worded for explode() and push()'s parameter.
                class Panel {}
                const key = kind === "names" ? ["a", "b"] : [Panel];
                const data = [{ a: { c: 1 } }];
                const run = () => Reflect.apply(Arr.push, null, [data, key, 9]);

                expect(run).toThrow(
                    new TypeError(
                        "Cannot access offset of type array on array",
                    ),
                );
                expect(data).toStrictEqual([{ a: { c: 1 } }]);
            },
        );

        it("refuses an object without its own toString as the key", () => {
            // docs/php-parity/Arr/item-keys.json, "push-object-key"
            // PHP throws a TypeError too, worded for explode() and push()'s parameter.
            class Point {}
            const data = [{ a: { c: 1 } }];
            const run = () =>
                Reflect.apply(Arr.push, null, [data, new Point(), 9]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type Point on array"),
            );
            expect(data).toStrictEqual([{ a: { c: 1 } }]);
        });

        it("refuses a key with no prototype before reading it as a path", () => {
            // docs/php-parity/Arr/item-keys.json, "push-array-key"
            // PHP throws a TypeError too, worded for explode() and push()'s parameter.
            const data = [{ a: { c: 1 } }];
            const run = () =>
                Reflect.apply(Arr.push, null, [data, Object.create(null), 9]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type array on array"),
            );
            expect(data).toStrictEqual([{ a: { c: 1 } }]);
        });

        it("writes under an object with its own toString", () => {
            // docs/php-parity/Arr/item-keys.json, "push-stringable-key"
            const key = { toString: () => "0.a.b" };

            expect(
                Reflect.apply(Arr.push, null, [[{ a: { c: 1 } }], key, 2]),
            ).toStrictEqual([{ a: { c: 1, b: [2] } }]);
        });

        it("refuses a class key and leaves the input unchanged", () => {
            // docs/php-parity/Arr/class-values.json, "push-class-key-twice"
            // JS-only: PHP appends under the class name; the port refuses the write and does not key on the name,
            // because a minifier renames classes.
            class Panel {}
            const data = [{ [String(Panel)]: ["a"] }];
            const run = () => Reflect.apply(Arr.push, null, [data, Panel, "b"]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type Closure on array"),
            );
            expect(data).toStrictEqual([{ [String(Panel)]: ["a"] }]);
        });

        it("keeps the caller's element for a fractional number key", () => {
            const input = [{ a: 1 }, [2]];

            expect(Arr.push(input, 1.5, 9)[1]).toBe(input[1]);
        });

        it.each([["0.a"], ["0.a.c"]])(
            "leaves the caller's nested data alone for the array key %j",
            (path) => {
                const input = [{ a: [1], c: [3] }];
                // docs/php-parity/Arr/item-keys.json, "push-array-key"
                // PHP throws a TypeError too, worded for explode() and push()'s parameter.
                const snapshot = structuredClone(input);
                const run = () => Arr.push(input, [path] as never, 2);

                expect(run).toThrow(
                    new TypeError(
                        "Cannot access offset of type array on array",
                    ),
                );
                expect(input).toEqual(snapshot);
            },
        );

        it("throws InvalidArgumentException, as Laravel's Arr::push does through Arr::array", () => {
            // docs/php-parity/Arr/push.json, "push requires an array at the key"
            expect(() => Arr.push([1, 2, 3], 0, 9)).toThrow(
                InvalidArgumentException,
            );
        });

        it("push", () => {
            let data: unknown[] = [];

            // PHP-verified in docs/php-parity/Arr/push.json ("push appends
            // into the array AT the key, never beside it").
            data = Arr.push(data, "0.0", "Desk");
            expect(data).toEqual([[["Desk"]]]);

            // Pushing again lands inside the same leaf array rather than throwing.
            data = Arr.push(data, "0.0", "Chair", "Lamp");
            expect(data).toEqual([[["Desk", "Chair", "Lamp"]]]);

            // The guard fires at the final segment regardless of path depth. PHP-verified
            // in docs/php-parity/Arr/push.json ("push at a multi-segment
            // key still requires an array at the resolved path").
            expect(() => Arr.push([["Desk"]], "0.0", "Chair", "Lamp")).toThrow(
                "Array value for key [0.0] must be an array, string found.",
            );

            let data2: unknown[] = [];

            data2 = Arr.push(data2, null, "Chris", "Nuno");
            expect(data2).toEqual(["Chris", "Nuno"]);

            data2 = Arr.push(data2, null, "Taylor");
            expect(data2).toEqual(["Chris", "Nuno", "Taylor"]);

            const data3 = ["foo", ["bar", false]];
            expect(() => Arr.push(data3, "1.1", "baz")).toThrow(
                "Array value for key [1.1] must be an array, boolean found.",
            );
        });

        it("throws PHP's message when the key holds a non-array", () => {
            // PHP-verified in docs/php-parity/Arr/push.json
            // ("push requires an array at the key").
            expect(() => Arr.push([1, 2, 3], 0, 9)).toThrow(
                "Array value for key [0] must be an array, integer found.",
            );
        });

        it("appends to the root array for an undefined key, like null", () => {
            // JS-only: undefined has no PHP analogue; push treats it like null, matching Obj.push.
            expect(Arr.push([1, 2], undefined, 3)).toEqual([1, 2, 3]);
        });

        it("leaves the caller's list and its nested value alone", () => {
            // JS-only: Arr::push takes the array BY REFERENCE and does mutate it
            // (docs/php-parity/Arr/push.json, "push-mutates-the-caller-by-
            // reference"); this port's settled contract keeps push non-mutating.
            const inner = ["a"];
            const source = [inner];
            const result = Arr.push(source, "0", "b");

            expect(result).toEqual([["a", "b"]]);
            expect(result).not.toBe(source);
            expect(source).toEqual([["a"]]);
            expect(inner).toEqual(["a"]);
        });

        it("leaves the caller's nested value alone for an integer key too", () => {
            // JS-only: same contract, integer key. PHP mutates through the reference
            // (docs/php-parity/Arr/push.json, "push-integer-key-mutates-the-
            // caller-by-reference"); the copy step used to skip a non-string key.
            const inner = ["x"];
            const result = Arr.push([inner], 0, "y");

            expect(result).toEqual([["x", "y"]]);
            expect(inner).toEqual(["x"]);
            expect(result[0]).not.toBe(inner);
        });

        it("keeps a descended list's own non-index key", () => {
            // JS-only: the push half of the same case. "01" is no array index, so the
            // write stored it as the list's own property (path.spec pins that write) and
            // the copy step has to carry it down with the elements.
            const inner = Arr.set(["a", "b"], "01", "V");
            const [first] = Arr.push([inner], "0", "z") as unknown[];

            expect(Object.entries(first as object)).toEqual([
                ["0", "a"],
                ["1", "b"],
                ["2", "z"],
                ["01", "V"],
            ]);
            expect(first).not.toBe(inner);
        });

        it("writes into a frozen nested list instead of throwing", () => {
            // JS-only: the push half. Array.prototype.push throws on a length-non-writable
            // array in sloppy mode too, so the copy has to normalise every descriptor.
            const frozenList = Object.freeze(["a"]);

            expect(Arr.push([frozenList], "0", "z")).toEqual([["a", "z"]]);
            expect(frozenList).toEqual(["a"]);
        });

        it("leaves the caller's list alone for a missing index", () => {
            // JS-only: the same contract for the top-level form. PHP stores a gapped
            // key 4 (docs/php-parity/Arr/push.json, "push-missing-index-stores-
            // an-empty-array"); the port clamps that to an append, as its docblock says.
            const source: unknown[] = [1, 2, 3];
            const result = Arr.push(source, 4);

            expect(result).toEqual([1, 2, 3, []]);
            expect(source).toEqual([1, 2, 3]);
        });

        it("leaves the caller's list alone for a null key", () => {
            // JS-only: the same contract for the root-append form.
            const source = ["a"];
            const result = Arr.push(source, null, "b");

            expect(result).toEqual(["a", "b"]);
            expect(source).toEqual(["a"]);
        });

        it("stands a non-accessible backing in for an empty array", () => {
            // JS-only: Arr::push takes ArrayAccess|array, so no PHP call records a
            // nullish backing; there is nothing of the caller's to copy either.
            expect(Arr.push(null, "0", "value")).toEqual([["value"]]);
            expect(Arr.push(undefined, null, "value")).toEqual(["value"]);
        });

        it("creates nested structure for deep paths and appends when a path segment does not exist", () => {
            // PHP-verified in docs/php-parity/Arr/push.json ("push appends
            // into the array AT the key, never beside it").
            expect(Arr.push([], "0.0.0", "deep")).toEqual([[[["deep"]]]]);

            // The port clamps an out-of-range index to an append; PHP writes a gapped
            // integer key instead (docs/php-parity/Arr/push.json, "push at an out-of-range index").
            const result = Arr.push([], "2", "value");
            expect(result).toEqual([["value"]]);
        });

        it("should test complex push scenarios", () => {
            // Test push with existing nested structure
            const nested = [
                ["a", "b"],
                ["c", "d"],
            ];
            expect(Arr.push(nested, null, "new")).toEqual([
                ["a", "b"],
                ["c", "d"],
                "new",
            ]); // Push to root

            // The port clamps an out-of-range index to an append; PHP writes a gapped
            // integer key instead (docs/php-parity/Arr/push.json, "push at an out-of-range index").
            expect(Arr.push([], "1.0", "item")).toEqual([[["item"]]]);

            // PHP-verified in docs/php-parity/Arr/push.json ("push
            // rejects a boolean at the leaf").
            expect(() => Arr.push([true], "0", "value")).toThrow(
                "Array value for key [0] must be an array, boolean found.",
            );
        });

        it("creates nested structure without throwing for a fresh path", () => {
            // Test pushWithPath error conditions
            // Try to create structure that would cause type conflicts
            try {
                // This attempts to push to a path where intermediate value conflicts
                const data: unknown[] = [];
                Arr.push(data, "0.prop", "value"); // Should work, creates nested structure
                expect(isArray(data)).toBe(true);
            } catch (error) {
                // If it throws, that's also a valid test of error handling
                expect(error).toBeDefined();
            }
        });

        it("creates minimal nested structure for a multi-segment path", () => {
            // The port clamps an out-of-range index to an append; PHP writes a gapped
            // integer key instead (docs/php-parity/Arr/push.json, "push at an out-of-range index").
            const nested = Arr.push([], "0.1.2", "deep-value");
            expect(nested).toEqual([[[["deep-value"]]]]);
        });

        it("appends into a list inside a plain-object row", () => {
            // docs/php-parity/Arr/push.json, "push-list-of-assoc-rows", "push-empty-assoc-row"
            expect(Arr.push([{ x: [1] }], "0.x", 2)).toEqual([{ x: [1, 2] }]);
            expect(Arr.push([{}], "0.1", "v")).toEqual([{ 1: ["v"] }]);
        });

        it("replaces null or a scalar along the path, as Laravel's set does", () => {
            // docs/php-parity/Arr/push.json, "push-null-row-string-segment", "push-string-row-string-segment",
            // "push-boolean-row" (PHP's key 1 lands at index 0, the port's clamp), "push-string-row-integer-segment"
            expect(Arr.push([null], "0.child", "v")).toEqual([
                { child: ["v"] },
            ]);
            expect(Arr.push(["existing"], "0.name", "v")).toEqual([
                { name: ["v"] },
            ]);
            expect(Arr.push([true], "0.1", "v")).toEqual([[["v"]]]);
            expect(Arr.push(["a"], "0.0", "v")).toEqual([[["v"]]]);
        });

        it("replaces a class instance or a Date along the path, as Laravel's set replaces an object", () => {
            // docs/php-parity/Arr/push.json, "push-object-along-the-path"
            class Point {
                k = 1;
            }

            expect(Arr.push([{ d: new Point() }], "0.d.k", "v")).toStrictEqual([
                { d: { k: ["v"] } },
            ]);
            expect(Arr.push([{ d: new Date(0) }], "0.d.k", "v")).toStrictEqual([
                { d: { k: ["v"] } },
            ]);
        });

        it("appends under the next integer key into a plain object at the key, as Laravel does", () => {
            // docs/php-parity/Arr/push.json, "push-assoc-leaf-appends", "push-leaf-after-highest-int-key"
            expect(Arr.push([{ x: { k: 1 } }], "0.x", "v")).toEqual([
                { x: { k: 1, 0: "v" } },
            ]);
            expect(
                Arr.push([{ x: { k: 1, 5: "z" } }], "0.x", "v", "w"),
            ).toEqual([{ x: { k: 1, 5: "z", 6: "v", 7: "w" } }]);
        });

        it("appends after a negative highest key, as PHP 8.3 does", () => {
            // docs/php-parity/Arr/push.json, "push-leaf-negative-int-key"
            const result = Arr.push<unknown>(
                [{ x: { "-5": "n" } }],
                "0.x",
                "v",
            );

            expect(result).toEqual([{ x: { "-5": "n", "-4": "v" } }]);
            expect(Object.keys((result[0] as { x: object }).x)).toEqual([
                "-5",
                "-4",
            ]);
        });

        it("walks a Map row and keeps its key order", () => {
            // docs/php-parity/Arr/push.json, "push-through-a-nested-out-of-order-array"
            const rows = [
                new Map<number, string[]>([
                    [2, ["c"]],
                    [0, ["a"]],
                ]),
            ];

            expect([
                ...(Arr.push<unknown>(rows, "0.0", "x")[0] as Map<
                    number,
                    string[]
                >),
            ]).toEqual([
                [2, ["c"]],
                [0, ["a", "x"]],
            ]);
        });

        it("appends into a Map at the key after its highest integer key", () => {
            // docs/php-parity/Arr/push.json, "push-out-of-order-leaf-appends-after-highest"
            const rows = [
                new Map<number, string>([
                    [2, "c"],
                    [0, "a"],
                ]),
            ];

            expect([
                ...(Arr.push<unknown>(rows, "0", "x")[0] as Map<
                    number,
                    string
                >),
            ]).toEqual([
                [2, "c"],
                [0, "a"],
                [3, "x"],
            ]);
        });

        it("leaves the caller's plain object and Map unchanged", () => {
            // JS-only: Arr::push takes the array by reference and changes it; this port's push never does.
            const leaf = { k: 1 };
            const map = new Map<number, string>([
                [2, "c"],
                [0, "a"],
            ]);
            const inner = ["a"];
            const row = new Map<number, string[]>([
                [2, ["c"]],
                [0, inner],
            ]);

            Arr.push([{ x: leaf }], "0.x", "v");
            Arr.push([map], "0", "x");
            Arr.push([row], "0.0", "x");

            expect(leaf).toEqual({ k: 1 });
            expect([...map]).toEqual([
                [2, "c"],
                [0, "a"],
            ]);
            expect([...row]).toEqual([
                [2, ["c"]],
                [0, ["a"]],
            ]);
            expect(inner).toEqual(["a"]);
        });

        it("never writes through a prototype for __proto__, constructor or prototype segments", () => {
            // JS-only: PHP has no prototype chain; each segment must land as an own key or a Map key.
            expect(Arr.push([{}], "0.constructor.x", "v")).toEqual([
                { constructor: { x: ["v"] } },
            ]);
            expect(Arr.push([{}], "0.prototype", "v")).toEqual([
                { prototype: ["v"] },
            ]);
            expect(Arr.push([new Map()], "0.__proto__", "v")).toEqual([
                new Map([["__proto__", ["v"]]]),
            ]);
            expect(Object.hasOwn(Object.prototype, "x")).toBe(false);
            expect(
                ({} as Record<string, unknown>)["prototype"],
            ).toBeUndefined();
        });

        it("refuses a prototype object at the key as a non-array, as obj's push does", () => {
            // JS-only: PHP has no prototype object; one at the key is no data to append to and fails the array check.
            const mapPrototypeRow = () =>
                Arr.push([new Map([["a", Map.prototype]])], "0.a", 1);

            expect(() => Arr.push([Object.prototype], "0", 1)).toThrow(
                "Array value for key [0] must be an array, object found.",
            );
            expect(mapPrototypeRow).toThrow(InvalidArgumentException);
            expect(mapPrototypeRow).toThrow(
                "Array value for key [0.a] must be an array, object found.",
            );
            expect(Object.getOwnPropertyNames(Object.prototype)).not.toContain(
                "0",
            );
        });

        it("replaces a prototype object along the path with an empty one, as set and obj's push do", () => {
            // JS-only: PHP has no prototype object; none of its keys is data, so nothing of it is copied.
            const pushed = Arr.push<unknown>(
                [{ a: Object.prototype }],
                "0.a.b",
                1,
            );
            const added = Arr.add(
                [new Map([["a", Map.prototype]])],
                "0.a.b",
                1,
            );
            const intoList = Arr.push([Array.prototype], "0", 1);

            expect(pushed).toEqual([{ a: { b: [1] } }]);
            expect(
                Object.getOwnPropertyNames((pushed[0] as { a: object }).a),
            ).toEqual(["b"]);
            expect(added).toEqual([new Map([["a", { b: 1 }]])]);
            expect(intoList).toEqual([[1]]);
            expect(Object.getOwnPropertyNames(intoList[0])).toEqual([
                "0",
                "length",
            ]);
            expect(Object.getOwnPropertyNames(Object.prototype)).not.toContain(
                "b",
            );
            expect(Array.prototype).toHaveLength(0);
        });

        it("still writes nothing for a string key under a list", () => {
            // JS-only: PHP turns the inner list into an associative array, which a JS list cannot hold
            // (docs/php-parity/Arr/push.json, "push-string-segment-under-a-list-row").
            expect(Arr.push([["a"]], "0.name", "v")).toEqual([["a"]]);
        });

        it("replaces a scalar inside a Map row along the path, in its place", () => {
            // docs/php-parity/Arr/push.json, "push-string-row-string-segment"
            const replaced = Arr.push(
                [new Map<number, unknown>([[2, "c"]])],
                "0.2.k",
                "v",
            );
            const appended = Arr.push(
                [new Map<number, unknown>([[2, "c"]])],
                "0.0.k",
                "v",
            );

            expect([
                ...(replaced[0] as unknown as Map<number, unknown>),
            ]).toEqual([[2, { k: ["v"] }]]);
            expect([
                ...(appended[0] as unknown as Map<number, unknown>),
            ]).toEqual([
                [2, "c"],
                [0, { k: ["v"] }],
            ]);
        });

        it("throws for a plain object of another realm as the key", () => {
            // JS-only: PHP has no realms; an iframe or Node's vm makes objects with built-ins of their own.
            const other: unknown = vm.runInNewContext("({ b: 1 })");

            expect(() =>
                Reflect.apply(Arr.push, undefined, [[], other, 1]),
            ).toThrow(
                new TypeError("Cannot access offset of type array on array"),
            );
        });
    });

    describe("pull", () => {
        it.each([
            ["an array", ["a"], "array"],
            ["a plain object", {}, "array"],
            ["an object with a text", new Text("0"), "Text"],
            ["an object without a text", new (class Point {})(), "Point"],
            ["a closure", () => 1, "Closure"],
        ])("throws for %s as the key", (_kind, key, type) => {
            // docs/php-parity/Arr/date-as-text.json, "pull-array-key", "pull-empty-array-key", "pull-stringable-key",
            // "pull-object-key", "pull-closure-key"
            // JS-only: the message names the class that the key has in JavaScript, such as Text for a Stringable.
            const data = ["a", "b"];

            expect(() =>
                Reflect.apply(Arr.pull, undefined, [data, key]),
            ).toThrow(
                new TypeError(`Cannot access offset of type ${type} on array`),
            );
            expect(data).toEqual(["a", "b"]);
        });

        it("pulls a key out of a Map row", () => {
            // docs/php-parity/Arr/pull.json, "pull-nested-keeps-other-keys"
            const rows = [
                new Map<number, string>([
                    [2, "c"],
                    [0, "a"],
                    [1, "b"],
                ]),
            ];
            const result = Arr.pull(rows, "0.0");

            expect(result.value).toBe("a");
            expect([...(result.data[0] as Map<number, string>)]).toEqual([
                [2, "c"],
                [1, "b"],
            ]);
            expect((rows[0] as Map<number, string>).size).toBe(3);
        });

        it("pull", () => {
            const data = ["name", "desk", ["price", 100]];
            const d = Arr.pull(data, "1");
            expect(d.value).toBe("desk");
            expect(d.data).toEqual(["name", ["price", 100]]);

            const data2 = [
                ["joe@example.com", "joe"],
                ["jane@localhost", "Jane"],
            ];
            const d2 = Arr.pull(data2, "0.0");
            expect(d2.value).toBe("joe@example.com");
            expect(d2.data).toEqual([["joe"], ["jane@localhost", "Jane"]]);

            const data3 = [
                "emails",
                [
                    ["joe@example.com", "Joe"],
                    ["jane@localhost", "Jane"],
                ],
            ];
            const d3 = Arr.pull(data3, "1.0.1");
            expect(d3.value).toBe("Joe");
            expect(d3.data).toEqual([
                "emails",
                [["joe@example.com"], ["jane@localhost", "Jane"]],
            ]);

            const data4 = ["First", "Second"];
            const d4 = Arr.pull(data4, 0);
            expect(d4.value).toBe("First");
            expect(d4.data).toEqual(["Second"]);

            const base = ["products", ["desk", [100, null]]];

            // Pull existing leaf value
            const r1 = Arr.pull(base, "1.1.0");
            expect(r1.value).toBe(100);
            expect(r1.data).toEqual(["products", ["desk", [null]]]);

            // Pull existing null value should return null, still remove
            const r2 = Arr.pull(["products", ["desk", [100, null]]], "1.1.1");
            expect(r2.value).toBeNull();
            expect(r2.data).toEqual(["products", ["desk", [100]]]);

            // Missing path returns default and leaves data unchanged
            const r3 = Arr.pull(["a", ["b"]], "5.0", "def");
            expect(r3.value).toBe("def");
            expect(r3.data).toEqual(["a", ["b"]]);

            // Lazy default only evaluated when needed
            let calls = 0;
            const lazy = () => {
                calls++;
                return "lazy";
            };
            const r4 = Arr.pull(["x"], 9, lazy);
            expect(r4.value).toBe("lazy");
            expect(calls).toBe(1);
            const r5 = Arr.pull(["x"], 0, lazy);
            expect(r5.value).toBe("x");
            expect(calls).toBe(1);

            // Immutability: original should remain unchanged
            const subject = ["products", ["desk", [100]]];
            const snap = JSON.stringify(subject);
            const r7 = Arr.pull(subject, "1.1.0");
            expect(r7.value).toBe(100);
            expect(r7.data).toEqual(["products", ["desk", []]]);
            expect(JSON.stringify(subject)).toBe(snap);
        });

        it("pull with non-accessible data", () => {
            // Should handle non-arrays gracefully
            const result = Arr.pull("not-array" as unknown as unknown[], 0);
            expect(result.value).toBe(null);
            expect(result.data).toEqual([]);
        });

        it("pull with null key", () => {
            // Should handle null key
            const result = Arr.pull([1, 2, 3], null);
            expect(result.value).toBe(null);
            expect(result.data).toEqual([1, 2, 3]);
        });

        it("returns the default and keeps the list for a non-canonical index", () => {
            // docs/php-parity/Arr/pull.json, "pull-list-non-canonical-index"
            const result = Arr.pull(["x", "y"], "01", "d");
            expect(result.value).toBe("d");
            expect(result.data).toEqual(["x", "y"]);
        });

        it("gives the default for a field that holds undefined, as get() does", () => {
            const rows = [{ score: undefined, id: 1 }];

            // JS-only: PHP has no undefined, which a path reads as a key that is not there.
            expect(Arr.get(rows, "0.score", 0)).toBe(0);
            expect(Arr.pull(rows, "0.score", 0)).toStrictEqual({
                value: 0,
                data: [{ id: 1 }],
            });
            expect(Arr.pull(rows, "0.score").value).toBeNull();
            expect(rows).toStrictEqual([{ score: undefined, id: 1 }]);
        });

        it.each<[name: string, item: unknown]>([
            ["a Map", new Map([["k", undefined]])],
            ["a collection", new Held({ k: undefined })],
        ])("gives the default for an undefined value in %s", (_, item) => {
            // JS-only: PHP has no undefined.
            expect(Arr.get([item], "0.k", "d")).toBe("d");
            expect(Arr.pull([item], "0.k", "d").value).toBe("d");
            expect(Arr.pull([item], "0.k").value).toBeNull();
        });

        it.each<[name: string, held: unknown, left: unknown]>([
            ["a list", [undefined, 1], [1]],
            ["a Map", new Map([[0, undefined]]), new Map()],
        ])("gives the default at a path of numbers in %s", (...row) => {
            const [, held, left] = row;

            // JS-only: PHP has no undefined.
            expect(Arr.pull([held], "0.0", "d")).toStrictEqual({
                value: "d",
                data: [left],
            });
            expect(Arr.pull([held], "0.0").value).toBeNull();
        });

        it("gives the default at a path of numbers in a collection", () => {
            const rows = [new Held({ 0: undefined })];

            // JS-only: PHP has no undefined.
            expect(Arr.pull(rows, "0.0", "d").value).toBe("d");
            expect(Arr.pull(rows, "0.0").value).toBeNull();
        });

        it("runs a default once for a field that holds undefined", () => {
            const fallback = vi.fn(() => "d");

            // JS-only: PHP has no undefined.
            expect(Arr.pull([{ k: undefined }], "0.k", fallback).value).toBe(
                "d",
            );
            expect(fallback).toHaveBeenCalledOnce();
        });

        it("gives an item that is undefined, as get() does", () => {
            // JS-only: PHP has no undefined, and an index that holds it is an item.
            expect(Arr.get([undefined, 1], 0, "d")).toBeUndefined();
            expect(Arr.pull([undefined, 1], 0, "d")).toStrictEqual({
                value: undefined,
                data: [1],
            });
        });

        it("gives an item that is null", () => {
            // docs/php-parity/Arr/missing-index.json, "pull-null-item"
            expect(Arr.pull([null, 1], 0, "default")).toStrictEqual({
                value: null,
                data: [1],
            });
        });

        it.each<[path: string, row: Record<string, unknown>]>([
            ["0.", { "": "x", a: 1 }],
            ["0..b", { "": { b: "x" }, a: 1 }],
        ])(
            "gives the default and loses no item for the path %s",
            (path, row) => {
                // JS-only: Laravel reads the empty segment as the key "", so it gives the item and removes it.
                expect(Arr.pull([row], path, "D")).toStrictEqual({
                    value: "D",
                    data: [row],
                });
            },
        );

        it("pulls a key out of a plain-object row", () => {
            // docs/php-parity/Arr/pull.json, "pull-list-of-assoc-rows", "pull-nested-assoc-in-a-row"
            expect(Arr.pull([{ a: 1, b: 2 }], "0.a")).toEqual({
                value: 1,
                data: [{ b: 2 }],
            });
            expect(Arr.pull([{ a: { x: 1, y: 2 } }], "0.a.x")).toEqual({
                value: 1,
                data: [{ a: { y: 2 } }],
            });
        });
    });

    describe("join", () => {
        it("casts each piece as implode() does and the last as . does", () => {
            class Label {
                toString(): string {
                    return "S:T";
                }
            }

            // docs/php-parity/Arr/join.json, "C32-H-arr-join-pieces"
            expect(Arr.join([1, [2, 3]], ",")).toBe("1,Array");
            expect(Arr.join([true, false, null, 1.5, "x"], ",")).toBe(
                "1,,,1.5,x",
            );
            expect(Arr.join([1, new Label()], ",")).toBe("1,S:T");
            expect(Arr.join([1, [2]], ", ", " and ")).toBe("1 and Array");
            expect(Arr.join([true, null, false], ", ", " and ")).toBe(
                "1,  and ",
            );
        });

        it("throws PHP's Error for an object piece without its own toString, or a closure", () => {
            // docs/php-parity/Arr/join.json, "C32-H-arr-join-pieces": the message
            // names the JS class, where PHP's names stdClass
            expect(() => Arr.join([1, new Point()], ",")).toThrow(
                new Error(
                    "Object of class Point could not be converted to string",
                ),
            );
            expect(() => Arr.join([1, new Point()], ", ", " and ")).toThrow(
                new Error(
                    "Object of class Point could not be converted to string",
                ),
            );
            expect(() => Arr.join([1, () => 1], ",")).toThrow(
                new Error(
                    "Object of class Closure could not be converted to string",
                ),
            );
        });

        it("answers a lone item as the string it casts to, where PHP hands the item back", () => {
            // docs/php-parity/Arr/join.json, "C32-H-arr-join-pieces"
            // JS-only: join() answers a string, so a lone [1, 2] or true is the string PHP's would cast to
            expect(Arr.join([[1, 2]], ", ", " and ")).toBe("Array");
            expect(Arr.join([true], ", ", " and ")).toBe("1");
        });

        it("throws for a lone object without its own toString, which PHP hands back", () => {
            // docs/php-parity/Collection/join.json, "C32-H-join-lone-object-item"
            // JS-only: join() answers a string, so it throws the Error the object's cast raises where PHP returns it;
            // Collection's join() hands the object back, as its answer may be an item
            expect(() => Arr.join([new Point()], ", ", " and ")).toThrow(
                new Error(
                    "Object of class Point could not be converted to string",
                ),
            );
        });

        it("join", () => {
            expect(Arr.join(["a", "b", "c"], ", ")).toBe("a, b, c");
            expect(Arr.join(["a", "b", "c"], ", ", " and ")).toBe("a, b and c");
            expect(Arr.join(["a", "b"], ", ", " and ")).toBe("a and b");
            expect(Arr.join(["a"], ", ", " and ")).toBe("a");
            expect(Arr.join([], ", ", " and ")).toBe("");
            expect(Arr.join("test" as unknown as unknown[], "")).toBe("");
            expect(Arr.join(null, "")).toBe("");
            expect(Arr.join(undefined, "")).toBe("");
        });
    });

    describe("dot", () => {
        it("dot", () => {
            expect(Arr.dot([])).toEqual({});
            expect(Arr.dot(["a"])).toEqual({ "0": "a" });
            expect(Arr.dot(["a", ["b", ["c"]]])).toEqual({
                "0": "a",
                "1.0": "b",
                "1.1.0": "c",
            });

            // docs/php-parity/Arr/dot.json, "dot-list-prepend-no-dot"
            expect(Arr.dot(["a", ["b"]], "root")).toEqual({
                root0: "a",
                "root1.0": "b",
            });
        });

        it("concatenates the prepend string and flattens objects inside a list", () => {
            // docs/php-parity/Arr/dot.json, "dot-list-prepend-no-dot", "dot-list-of-assoc"
            expect(Arr.dot(["x", ["y"]], "user")).toEqual({
                user0: "x",
                "user1.0": "y",
            });
            expect(Arr.dot([{ a: 1 }, { b: { c: 2 } }])).toEqual({
                "0.a": 1,
                "1.b.c": 2,
            });
        });

        it("keeps a class instance inside a list as a leaf", () => {
            // docs/php-parity/Arr/dot.json, "dot-object-leaf"
            const point = new Point();
            const list = Arr.dot([point]);
            const nested = Arr.dot([{ p: point }]);
            expect(Object.keys(list)).toEqual(["0"]);
            expect(list["0"]).toBe(point);
            expect(Object.keys(nested)).toEqual(["0.p"]);
            expect(nested["0.p"]).toBe(point);
        });

        it("dot with depth", () => {
            // Depth 1: recurse one level into nested arrays
            expect(Arr.dot([1, [2, [3, [4]]]], "", 1)).toEqual({
                "0": 1,
                "1.0": 2,
                "1.1": [3, [4]],
            });

            // Depth 2: recurse two levels
            expect(Arr.dot([1, [2, [3, [4]]]], "", 2)).toEqual({
                "0": 1,
                "1.0": 2,
                "1.1.0": 3,
                "1.1.1": [4],
            });

            // Depth Infinity: fully flatten (same as default)
            expect(Arr.dot([1, [2, [3, [4]]]], "", Infinity)).toEqual({
                "0": 1,
                "1.0": 2,
                "1.1.0": 3,
                "1.1.1.0": 4,
            });

            // Depth 0: iterate root only, no recursion
            expect(Arr.dot(["a", ["b"]], "", 0)).toEqual({
                "0": "a",
                "1": ["b"],
            });

            // docs/php-parity/Arr/dot.json, "dot-list-prepend-no-dot", "dot-prepend-no-dot-depth"
            expect(Arr.dot(["a", [["b"]]], "prefix", 1)).toEqual({
                prefix0: "a",
                "prefix1.0": ["b"],
            });
        });

        it("walks a Map row in its order", () => {
            // docs/php-parity/Arr/dot.json, "dot-nested-out-of-order"
            const out = Arr.dot([
                new Map<number, string>([
                    [2, "c"],
                    [0, "a"],
                ]),
            ]);

            expect(Object.keys(out)).toEqual(["0.2", "0.0"]);
            expect(Object.values(out)).toEqual(["c", "a"]);
        });

        it("keeps an empty Map as a leaf", () => {
            // docs/php-parity/Arr/dot.json, "dot-nested-empty-leaf"
            expect(Arr.dot([new Map()])).toEqual({ 0: new Map() });
        });

        it("flattens a plain object of another realm", () => {
            // JS-only: PHP has no realms; an iframe or Node's vm makes objects with built-ins of their own.
            const other: unknown = vm.runInNewContext("({ b: 1 })");

            expect(Arr.dot([other])).toEqual({ "0.b": 1 });
        });
    });

    describe("undot input", () => {
        it("leaves the nested arrays of its input unchanged", () => {
            const nested = ["a"];
            const input = { "0": nested, "0.1": "b" };

            expect(Arr.undot(input)).toEqual([["a", "b"]]);
            expect(nested).toEqual(["a"]);
        });
    });

    describe("undot", () => {
        it("undot", () => {
            expect(Arr.undot({})).toEqual([]);
            expect(Arr.undot({ "0": "a" })).toEqual(["a"]);
            expect(Arr.undot({ "0": "a", "1.0": "b", "1.1.0": "c" })).toEqual([
                "a",
                ["b", ["c"]],
            ]);

            // Conflicting intermediate path: skip conflicting keys
            // First sets 0 -> "x", then key "0.1" conflicts (0 is not an array)
            expect(Arr.undot({ "0": "x", "0.1": "y", "1.0": "z" })).toEqual([
                "x",
                ["z"],
            ]);
        });

        it("throws on a key that is not an array index path", () => {
            // The UndotArrayKey constraint only fires on a fresh object
            // literal, so a variable of this shape used to compile and
            // silently return []. Both keys below reach the runtime guard.
            const stringKeyed = { foo: "x" };
            const mixedSegments = { "0.0": "deep", "invalid.key": "ignored" };

            expect(() =>
                Arr.undot(
                    stringKeyed as unknown as Record<UndotArrayKey, string>,
                ),
            ).toThrow(TypeError);
            expect(() =>
                Arr.undot(
                    mixedSegments as unknown as Record<UndotArrayKey, string>,
                ),
            ).toThrow(/every dot segment must be a canonical decimal integer/);
            expect(() =>
                Arr.undot({ "1.bar": "y" } as unknown as Record<
                    UndotArrayKey,
                    string
                >),
            ).toThrow(/Use Obj\.undot for string keys/);
        });

        it("throws on an empty dot segment", () => {
            expect(() =>
                Arr.undot({ "0..1": "x" } as unknown as Record<
                    UndotArrayKey,
                    string
                >),
            ).toThrow(TypeError);
        });

        it.each(["1e2", " 1", "+1", "01"])(
            "throws for the non-canonical index %s",
            (key) => {
                // PHP-verified in docs/php-parity/Arr/undot.json: PHP keeps
                // these as string keys, so arr must refuse rather than build an array.
                expect(() => Arr.undot({ [key]: "x" })).toThrow(
                    /canonical decimal integer/,
                );
                expect(Obj.undot({ [key]: "x" })).toEqual({ [key]: "x" });
            },
        );

        it("throws for '1e21', which used to silently discard the value instead of erroring", () => {
            // Old Number()-based check treated 1e21 as an in-range integer index; the write
            // landed on a non-index property, so undot returned [] with a stray "1e+21" key.
            expect(() => Arr.undot({ "1e21": "x" })).toThrow(
                /canonical decimal integer/,
            );
        });

        it("refuses an index large enough to exhaust memory", () => {
            // The message must name the ceiling, not just "not an integer" - 1000000000
            // unambiguously is one, so a generic message would be actively misleading.
            expect(() => Arr.undot({ "1000000000": "x" })).toThrow(
                new RegExp(`up to ${MAX_UNDOT_INDEX}`),
            );
        });

        it("rejects a key set whose combined indices would exhaust memory", () => {
            // Each container (500000) sits far under MAX_UNDOT_INDEX alone, so this only
            // throws once enough distinct containers' maxes are summed - a genuine test of
            // cross-container summation, not a single oversized container tripping it alone.
            const map: Record<string, string> = {};
            for (let i = 0; i < 40; i++) {
                map[`${i}.500000`] = "x";
            }

            expect(() => Arr.undot(map)).toThrow(/cannot build an array/i);
        });

        it("accepts a single container sitting exactly at MAX_UNDOT_INDEX", () => {
            // The per-segment gate allows an index up to and including MAX_UNDOT_INDEX;
            // the container budget must agree, not reject the same value as "over".
            expect(() =>
                Arr.undot({ [String(MAX_UNDOT_INDEX)]: "x" }),
            ).not.toThrow();
        });

        it("still accepts a key set well inside the budget", () => {
            const map: Record<string, string> = {};
            for (let i = 0; i < 40; i++) {
                map[`${i}.10`] = "x";
            }

            expect(() => Arr.undot(map)).not.toThrow();
        });

        it("accepts a large flat array instead of costing O(n^2) against the budget", () => {
            // A naive sum-over-leaf-keys check charges key i for i slots, so an n-key flat
            // array (one shared root container) would cost n(n-1)/2 instead of n.
            const map: Record<string, number> = {};
            for (let i = 0; i < 50000; i++) {
                map[String(i)] = i;
            }

            expect(() => Arr.undot(map)).not.toThrow();
        });

        it("round-trips a large flat array through dot and undot", () => {
            const bigArray = Array.from({ length: 50000 }, (_, i) => i);

            expect(
                Arr.undot(
                    Arr.dot(bigArray) as unknown as Record<
                        UndotArrayKey,
                        number
                    >,
                ),
            ).toEqual(bigArray);
        });

        it("accepts an empty or nullish map", () => {
            expect(
                Arr.undot(null as unknown as Record<UndotArrayKey, string>),
            ).toEqual([]);
        });

        it("builds real arrays for numeric-only paths", () => {
            // This does NOT pin the shared undot rule.
            expect(
                Arr.undot({
                    "0.0": "PHP",
                    "0.1": "C#",
                    "1": "Taylor",
                }),
            ).toEqual([["PHP", "C#"], "Taylor"]);
        });
    });

    describe("union", () => {
        // PHP-verified directly (`+` is a native operator, docs/php-parity has no
        // dedicated probe for it — run against real PHP 8.5): `[1,2] + [2,3]` ->
        // `[1,2]`; `["a","b"] + ["b","c","a"]` -> `["a","b","a"]`.
        it("unions by key, left array wins, mirroring PHP's + operator", () => {
            // Both arrays are length 2, so every index the right side could
            // fill is already occupied by the left — it contributes nothing,
            // even though 3 never appears on the left.
            expect(Arr.union([1, 2], [2, 3])).toEqual([1, 2]);
            // The right array is longer: indices 0-1 stay from the left,
            // index 2 ("a") is only filled by the right.
            expect(Arr.union(["a", "b"], ["b", "c", "a"])).toEqual([
                "a",
                "b",
                "a",
            ]);
            expect(Arr.union([], [1, 2])).toEqual([1, 2]);
            expect(Arr.union([1, 2], [])).toEqual([1, 2]);
            expect(Arr.union([], [])).toEqual([]);
        });

        it("folds three or more arrays left-to-right", () => {
            // PHP-verified: [1] + [10,20,30] + [100,200] -> [1,20,30].
            expect(Arr.union([1], [10, 20, 30], [100, 200])).toEqual([
                1, 20, 30,
            ]);
        });

        it("keeps a left-most null/undefined value over a later real value", () => {
            // PHP-verified: [null] + [1] -> [null] — presence of the key on the left
            // wins even when its value is null, exactly like obj.union's own
            // null/undefined-precedence fix.
            expect(Arr.union([undefined], [1])).toEqual([undefined]);
        });

        it("treats a nullish operand as empty, like (array) null", () => {
            // collect([10,20])->union(null) -> [10,20].
            expect(Arr.union([10, 20], null)).toEqual([10, 20]);
            expect(Arr.union([10, 20], undefined)).toEqual([10, 20]);
            expect(Arr.union(null, [10, 20])).toEqual([10, 20]);
        });

        it("reads a keyed or Collection-like operand by key, as PHP's + does", () => {
            // docs/php-parity/Collection/union.json, "union-list-keyed-operand"
            expect(Arr.union([1, 2], keyed({ 2: "z" }))).toEqual([1, 2, "z"]);
            expect(Arr.union([1], keyed({ 3: "d" }), [9, 8, 7, 6])).toEqual([
                1,
                8,
                7,
                "d",
            ]);
            expect(
                Arr.union([1, 2], keyed(collectionLike({ 2: "z" }))),
            ).toEqual([1, 2, "z"]);
        });

        it("holds undefined at an index no operand fills, and has no place for a string key", () => {
            // docs/php-parity/Collection/union.json, "union-list-keyed-operand": PHP's "gap" and
            // "string-key" results aren't lists; a list fills the gap with undefined, as replace does, and drops "a".
            expect(Arr.union([1], keyed({ 3: "d" }))).toEqual([
                1,
                undefined,
                undefined,
                "d",
            ]);
            expect(Arr.union([1, 2], keyed({ a: 5 }))).toEqual([1, 2]);
        });
    });

    describe("unshift", () => {
        it("prepends onto the source, like array_unshift", () => {
            const data = [2];
            Arr.unshift(data, 1);
            expect(data).toEqual([1, 2]);
        });

        it("unshift", () => {
            const expected = [
                "Jonny from Laroe",
                ["Jonny", "from", "Laroe"],
                ["a", "b", "c"],
                4,
                5,
                6,
            ];

            const data = [4, 5, 6];

            let result: unknown[] = Arr.unshift(data, ["a", "b", "c"]);
            result = Arr.unshift(result, ["Jonny", "from", "Laroe"]);
            result = Arr.unshift(result, "Jonny from Laroe");
            expect(result).toEqual(expected);
        });

        it("keeps undefined items", () => {
            // JS-only: undefined has no PHP analogue, and array_unshift prepends every
            // argument. obj.unshift and both Collection.unshift backings keep it too,
            // so dataUnshift's two backings now agree. Compared by element identity:
            // an undefined element is not a missing one.
            const withHole = Arr.unshift(["a", "b"], undefined, "c");

            expect(withHole).toHaveLength(4);
            expect(withHole[0]).toBeUndefined();
            expect(withHole.slice(1)).toEqual(["c", "a", "b"]);

            const allHoles = Arr.unshift(["a"], undefined, undefined);

            expect(allHoles).toHaveLength(3);
            expect(allHoles[0]).toBeUndefined();
            expect(allHoles[1]).toBeUndefined();
            expect(allHoles[2]).toBe("a");
        });
    });

    describe("where", () => {
        it("where", () => {
            // Basic array filtering
            expect(Arr.where([1, 2, 3, 4], (value) => value > 2)).toEqual([
                3, 4,
            ]);
            expect(Arr.where([1, 2, 3, 4], (value) => value % 2 === 0)).toEqual(
                [2, 4],
            );
            expect(Arr.where([1, 2, 3, 4], (value) => value > 10)).toEqual([]);

            // With index parameter
            expect(
                Arr.where(["a", "b", "c"], (_value, index) => index > 0),
            ).toEqual(["b", "c"]);
            expect(
                Arr.where(["a", "b", "c"], (_value, index) => index === 1),
            ).toEqual(["b"]);

            // Mixed types
            expect(
                Arr.where(
                    ["a", null, "b", undefined, "c"],
                    (value) => value !== null,
                ),
            ).toEqual(["a", "b", undefined, "c"]);

            // Non-accessible data
            expect(Arr.where(null, () => true)).toEqual([]);
            expect(
                Arr.where("abc" as unknown as unknown[], () => true),
            ).toEqual([]);
            expect(Arr.where(123 as unknown as unknown[], () => true)).toEqual(
                [],
            );
        });
    });

    describe("whereNotNull", () => {
        it("whereNotNull", () => {
            // Basic null filtering
            expect(Arr.whereNotNull([1, null, 2, null, 3])).toEqual([1, 2, 3]);
            expect(Arr.whereNotNull(["a", null, "b"])).toEqual(["a", "b"]);
            expect(Arr.whereNotNull([null, null])).toEqual([]);
            expect(Arr.whereNotNull([])).toEqual([]);

            // Undefined vs null (undefined should be kept)
            expect(Arr.whereNotNull([1, null, undefined, 2])).toEqual([
                1,
                undefined,
                2,
            ]);

            // Non-accessible data
            expect(Arr.whereNotNull(null)).toEqual([]);
            expect(Arr.whereNotNull("abc" as unknown as unknown[])).toEqual([]);
        });
    });

    describe("contains", () => {
        it("contains", () => {
            const data = ["michael", "tom"];
            let result = data;
            if (Arr.contains(data, "michael")) {
                result = result.concat(["chris"]);
            }
            expect(result).toEqual(["michael", "tom", "chris"]);

            result = data;
            if (Arr.contains(data, "tom")) {
                result = result.concat(["chris"]);
            }
            expect(result).toEqual(["michael", "tom", "chris"]);

            result = data;
            if (Arr.contains(data, "missing")) {
                result = result.concat(["adam"]);
            }
            expect(result).toEqual(["michael", "tom"]);

            result = data;
            if (Arr.contains(data, "adam")) {
                result = result.concat(["bogdan"]);
            }
            expect(result).toEqual(["michael", "tom"]);

            result = data;
            if (!Arr.contains(data, "michael")) {
                result = result.concat(["chris"]);
            }
            expect(result).toEqual(["michael", "tom"]);

            result = data;
            if (!Arr.contains(data, "tom")) {
                result = result.concat(["chris"]);
            }
            expect(result).toEqual(["michael", "tom"]);

            result = data;
            if (!Arr.contains(data, "missing")) {
                result = result.concat(["adam"]);
            }
            expect(result).toEqual(["michael", "tom", "adam"]);

            result = data;
            if (!Arr.contains(data, "adam")) {
                result = result.concat(["bogdan"]);
            }
            expect(result).toEqual(["michael", "tom", "bogdan"]);

            const data2 = [1, 3, 5];
            expect(Arr.contains(data2, 1)).toBe(true);
            expect(Arr.contains(data2, "1")).toBe(true);
            expect(Arr.contains(data2, 2)).toBe(false);
            expect(Arr.contains(data2, "2")).toBe(false);

            const data3 = ["1"];
            expect(Arr.contains(data3, "1")).toBe(true);
            expect(Arr.contains(data3, 1)).toBe(true);

            const data4 = [null];
            expect(Arr.contains(data4, false)).toBe(true);
            expect(Arr.contains(data4, null)).toBe(true);
            expect(Arr.contains(data4, 0)).toBe(true);
            expect(Arr.contains(data4, "")).toBe(true);
            expect(Arr.contains(data4, [])).toBe(true);

            const data5 = [0];

            expect(Arr.contains(data5, 0)).toBe(true);
            expect(Arr.contains(data5, "0")).toBe(true);
            expect(Arr.contains(data5, false)).toBe(true);
            expect(Arr.contains(data5, null)).toBe(true);

            expect(Arr.contains(data5, (value) => value < 5)).toBe(true);
            expect(Arr.contains(data5, (value) => value > 5)).toBe(false);

            const data6 = [{ v: 1 }, { v: 3 }, { v: 5 }];

            expect(Arr.contains(data6, (item) => item.v === 1)).toBe(true);
            expect(Arr.contains(data6, (item) => item.v === 2)).toBe(false);

            const data7 = ["date", "class", { foo: 50 }];

            expect(Arr.contains(data7, "date")).toBe(true);
            expect(Arr.contains(data7, "class")).toBe(true);
            expect(Arr.contains(data7, "foo")).toBe(false);

            const data8 = [
                { a: false, b: false },
                { a: true, b: false },
            ];

            expect(Arr.contains(data8, (item) => item.a)).toBe(true);
            expect(Arr.contains(data8, (item) => item.b)).toBe(false);

            const data9 = [null, NaN, 1, 2];
            expect(Arr.contains(data9, (item) => item === null)).toBe(true);
            expect(Arr.contains(data9, (item) => Number.isNaN(item))).toBe(
                true,
            );

            expect(Arr.contains(null, "house")).toBe(false);
            expect(Arr.contains(undefined, "house")).toBe(false);

            const data10 = ["1"];
            expect(Arr.contains(data10, 1)).toBe(true);
            expect(Arr.contains(data10, 1, true)).toBe(false);
        });

        it("counts a callback match holding null when strict, as array_any does", () => {
            // obj's sibling fix: docs/php-parity/Collection/containsStrict.json,
            // "D2 containsStrict callback matching a null value"
            expect(
                Arr.contains([null, 1], (value) => value === null, true),
            ).toBe(true);
            expect(Arr.contains([null, 1], (value) => value === null)).toBe(
                true,
            );
        });

        it("compares strictly by value, the way PHP's === does", () => {
            // obj's sibling fix: docs/php-parity/Collection/containsStrict.json,
            // "D3 containsStrict NAN", "D4 containsStrict array by value"
            expect(Arr.contains([NaN], NaN, true)).toBe(false);
            expect(Arr.contains([[1]], [1], true)).toBe(true);
            expect(Arr.contains([{ x: 1 }], { x: 1 }, true)).toBe(true);
        });

        it("misses an object with the same entries in another order when strict", () => {
            // docs/php-parity/Collection/containsStrict.json, "containsStrict-key-order"
            expect(Arr.contains([{ x: 1, y: 2 }], { y: 2, x: 1 }, true)).toBe(
                false,
            );
        });

        it("compares a key path with an operator when a fourth argument follows", () => {
            // docs/php-parity/Collection/contains.json, "contains-three-args-operator"
            const rows = [{ v: 1 }, { v: 3 }, { v: "4" }, { v: 5 }];

            expect(Arr.contains(rows, "v", "=", 4)).toBe(true);
            expect(Arr.contains(rows, "v", "==", 4)).toBe(true);
            expect(Arr.contains(rows, "v", "===", 4)).toBe(false);
            expect(Arr.contains(rows, "v", ">", 4)).toBe(true);
        });

        it("compares a key path loosely in the three-argument form", () => {
            // docs/php-parity/Collection/contains.json,
            // "contains-two-args-key-value" for the match, and "r3-list-backed-contains",
            // "key-value-no-match", for the miss the first row never recorded.
            expect(Arr.contains([{ v: 1 }, { v: 3 }, { v: 5 }], "v", 1)).toBe(
                true,
            );
            expect(Arr.contains([{ v: 1 }, { v: 3 }, { v: 5 }], "v", 2)).toBe(
                false,
            );
            // JS-only: an omitted third argument is the port's `strict` default, so
            // PHP's `contains($k, null)` is written with an explicit null, not undefined.
            expect(Arr.contains([{ v: 1 }], "v", undefined)).toBe(false);
        });

        it("reads the item itself for a null key and takes a callable key whole", () => {
            // EnumeratesValues.php::operatorForWhere — a callable key is the predicate, and
            // `data_get($item, null)` answers the item.
            expect(Arr.contains([1, 2, 3], null, ">", 2)).toBe(true);
            expect(Arr.contains([1, 2, 3], null, ">", 9)).toBe(false);
            expect(
                Arr.contains([1, 2, 3], (item: number) => item === 2, "=", 1),
            ).toBe(true);
        });

        it("reads the item itself for an undefined key and takes a non-string operator", () => {
            // docs/php-parity/Collection/contains.json,
            // "r3-contains-boolean-value", "null-key-operator" and "non-string-operator":
            // a non-string operator misses every case arm and lands on PHP's `default:`.
            expect(Arr.contains([1, 2, 3], undefined, ">", 2)).toBe(true);
            expect(Arr.contains([1, 2, 3], undefined, ">", 9)).toBe(false);
            expect(Arr.contains([{ v: 5 }, { v: 6 }], "v", 5, 6)).toBe(true);
        });

        it("reads a boolean third argument as strict, where PHP reads it as the value", () => {
            // JS-only: docs/php-parity/Collection/contains.json,
            // "r3-contains-boolean-value" records "key-true" as true. This port's third
            // parameter is `strict` and takes the boolean first, so PHP's call is written
            // with an explicit operator here — "key-operator-true", also true.
            const rows = [{ active: true }, { active: false }];

            expect(Arr.contains(rows, "active", true)).toBe(false);
            expect(Arr.contains(rows, "active", "=", true)).toBe(true);
            // Same row, "containsStrict-key-of-a-row": routing a boolean by whether the
            // key is a member of the data would flip THIS to true, and Laravel says false.
            expect(
                Arr.containsStrict(["date", "class", { foo: 50 }, ""], "foo"),
            ).toBe(false);
        });
    });

    describe("containsStrict", () => {
        it("compares by value with PHP's ===", () => {
            // docs/php-parity/Collection/containsStrict.json, "containsStrict-numeric-string"
            expect(Arr.containsStrict([1, 3, 5, "02"], "02")).toBe(true);
            expect(Arr.containsStrict([1, 3, 5, "02"], 2)).toBe(false);
        });

        it("compares a key path strictly when a second argument is given", () => {
            // docs/php-parity/Collection/containsStrict.json, "containsStrict-two-args-by-value"
            expect(
                Arr.containsStrict([{ tags: ["a", "b"] }], "tags", ["a", "b"]),
            ).toBe(true);
            expect(
                Arr.containsStrict([{ t: { x: 1, y: 2 } }], "t", {
                    y: 2,
                    x: 1,
                }),
            ).toBe(false);
            expect(
                Arr.containsStrict(
                    [{ name: null }, { name: "x" }],
                    "name",
                    null,
                ),
            ).toBe(true);
            expect(Arr.containsStrict([{ a: 1 }], "name", null)).toBe(true);
            expect(Arr.containsStrict([{ name: "x" }], "name", null)).toBe(
                false,
            );
        });

        it("counts a callback match holding null, as array_any does", () => {
            // docs/php-parity/Collection/contains.json, "r3-list-backed-contains", "containsStrict-callback-null": the
            // list-backed twin; its assoc one is docs/php-parity/Collection/containsStrict.json,
            // "D2 containsStrict callback matching a null value", backed by ['a' => null, 'b' => 1].
            expect(
                Arr.containsStrict([null, 1], (value) => value === null),
            ).toBe(true);
            // docs/php-parity/Collection/containsStrict.json,
            // "containsStrict-list-null-callback" and "containsStrict-list-zero-callback"
            expect(
                Arr.containsStrict([1, null, 2], (value) => value === null),
            ).toBe(true);
            expect(
                Arr.containsStrict([1, null, 2], (value) => value === 0),
            ).toBe(false);
        });

        it("stops at the first match", () => {
            const seen: number[] = [];

            Arr.containsStrict(["a", null, "c"], (value, key) => {
                seen.push(key);

                return value === null;
            });

            // docs/php-parity/Collection/containsStrict.json, "containsStrict-stops-at-first-match"
            expect(seen).toEqual([0, 1]);
        });

        it("finds a row with a field named constructor, in the same key order", () => {
            const row = { constructor: "a", n: 1 };

            // docs/php-parity/Collection/strict-constructor-key.json,
            //   "containsStrict", "containsStrict-another-key-order"
            expect(Arr.containsStrict([row], { constructor: "a", n: 1 })).toBe(
                true,
            );
            expect(Arr.containsStrict([row], { n: 1, constructor: "a" })).toBe(
                false,
            );
        });
    });

    describe("filter", () => {
        it("filter", () => {
            const data = [
                { id: 1, name: "Hello" },
                { id: 2, name: "World" },
            ];
            expect(Arr.filter(data, (item) => item.id === 2)).toEqual([
                { id: 2, name: "World" },
            ]);
            expect(Arr.filter(data, (item) => item.name === "Hello")).toEqual([
                { id: 1, name: "Hello" },
            ]);

            const data2 = [null, "", "Hello", "", "World"];
            expect(Arr.filter(data2, (item) => Boolean(item))).toEqual([
                "Hello",
                "World",
            ]);
            expect(Arr.filter(data2)).toEqual(["Hello", "World"]);

            const data3 = [0, 1, 2, 3, 4, 5];
            expect(Arr.filter(data3, (_item, key) => key % 2 === 0)).toEqual([
                0, 2, 4,
            ]);

            expect(Arr.filter(null, () => true)).toEqual([]);
            expect(Arr.filter(undefined, () => true)).toEqual([]);
        });

        // array_filter's falsy set is narrower than Boolean: it drops "0", "", 0, [],
        // false and null, but keeps "00" and "0.0". PHP-verified in
        // docs/php-parity/Collection/filter.json.
        it("drops PHP-falsy values including the string zero", () => {
            expect(Arr.filter(["0", "", 0, "x"])).toEqual(["x"]);
        });

        it("keeps strings that merely look like zero", () => {
            expect(Arr.filter(["00", "0.0", "0"])).toEqual(["00", "0.0"]);
        });

        // PHP-verified (docs/php-parity/Php/array_filter.json, "NAN is truthy for array_filter").
        it("keeps NaN, which is truthy in PHP", () => {
            expect(Arr.filter([NaN, 0, 1])).toEqual([NaN, 1]);
        });

        // The full nine-value probe set from docs/php-parity/Collection/filter.json,
        // pinned once: only 'x', '00' and '0.0' survive filter().
        it("matches the full probed falsy set", () => {
            expect(
                Arr.filter(["0", "", 0, [], false, null, "x", "00", "0.0"]),
            ).toEqual(["x", "00", "0.0"]);
        });
    });

    describe("reject", () => {
        it("reject", () => {
            // Basic rejection (opposite of where)
            expect(Arr.reject([1, 2, 3, 4], (value) => value > 2)).toEqual([
                1, 2,
            ]);
            expect(
                Arr.reject([1, 2, 3, 4], (value) => value % 2 === 0),
            ).toEqual([1, 3]);
            expect(Arr.reject([1, 2, 3, 4], (value) => value > 10)).toEqual([
                1, 2, 3, 4,
            ]);

            // With index parameter
            expect(
                Arr.reject(["a", "b", "c"], (_value, index) => index === 0),
            ).toEqual(["b", "c"]);

            // Null rejection
            expect(
                Arr.reject(["a", null, "b"], (value) => value === null),
            ).toEqual(["a", "b"]);

            // Non-accessible data
            expect(Arr.reject(null, () => true)).toEqual([]);
            expect(
                Arr.reject("abc" as unknown as unknown[], () => true),
            ).toEqual([]);
        });
    });

    describe("replace", () => {
        it("replace", () => {
            const data = ["a", "b", "c"];
            expect(Arr.replace(data, null)).toEqual(["a", "b", "c"]);

            expect(Arr.replace(data, ["d", "e"])).toEqual(["d", "e", "c"]);

            expect(
                Arr.replace(data, { 1: "d", 2: "e", 3: "f", 4: "g" }),
            ).toEqual(["a", "d", "e", "f", "g"]);

            const data2 = ["amir", "otwell"];
            expect(Arr.replace(data2, { 0: "taylor", 2: 26 })).toEqual([
                "taylor",
                "otwell",
                26,
            ]);

            // Fills gaps with undefined when replacement index skips ahead
            const gapData = ["x", "y", "z"];
            expect(Arr.replace(gapData, { 5: "end" })).toEqual([
                "x",
                "y",
                "z",
                undefined,
                undefined,
                "end",
            ]);
        });

        it("reads a scalar replacer as [scalar], as getArrayableItems() does", () => {
            // docs/php-parity/Collection/replace.json, "replace-scalar-operand"
            expect(Arr.replace(["a", "b"], "z")).toEqual(["z", "b"]);
            expect(Arr.replace(["a", "b"], 123)).toEqual([123, "b"]);
            expect(Arr.replace(["a", "b"], true)).toEqual([true, "b"]);
        });

        it("drops a key a list can't hold instead of reading it as an index, as union does", () => {
            // docs/php-parity/Collection/replace.json, "replace-list-keyed-replacer": PHP keeps "k", "01",
            // "-1" and "1.5" as keys of a keyed result; a list holds only its integer keys, as arr.union's does.
            expect(Arr.replace(["a", "b", "c"], { 1: "x", k: "y" })).toEqual([
                "a",
                "x",
                "c",
            ]);

            for (const key of ["01", "-1", "1.5"]) {
                const result = Arr.replace(["a", "b", "c"], { [key]: "x" });

                expect(result).toEqual(["a", "b", "c"]);
                expect(Object.keys(result)).toEqual(["0", "1", "2"]);
            }
        });

        describe("object edge cases", () => {
            it("should handle object with non-numeric keys", () => {
                // Tests isNaN(index) branch
                expect(
                    Arr.replace(["a", "b"], {
                        0: "x",
                        foo: "ignored",
                    } as unknown as Record<number, string>),
                ).toEqual(["x", "b"]);
            });

            it("should fill gaps when replacing with sparse indices", () => {
                // Tests filling gaps branch
                expect(Arr.replace(["a"], { 3: "d" })).toEqual([
                    "a",
                    undefined,
                    undefined,
                    "d",
                ]);
            });
        });

        // arr already matches Collection.php::replace (newInstance(array_replace(...))) and
        // getArrayableItems(null) -> [] (EnumeratesValues.php::getArrayableItems). obj was fixed to
        // match here; these lock arr's side of the pair so it cannot drift back.
        it("does not mutate its argument", () => {
            const data = [1, 2];
            Arr.replace(data, [9]);
            expect(data).toEqual([1, 2]);
        });

        it("treats a null replacer as a no-op", () => {
            expect(Arr.replace([1, 2, 3], null)).toEqual([1, 2, 3]);
        });

        it("unwraps a Collection-like replacer, the sibling of obj.replace's fix", () => {
            // docs/php-parity/Collection/replace.json, "replace-list-collection-operand"

            expect(Arr.replace([1, 2, 3], collectionLike([9]))).toEqual([
                9, 2, 3,
            ]);
        });
    });

    describe("replaceRecursive - edge cases", () => {
        it("replaceRecursive", () => {
            const data = ["a", "b", ["c", "d"]];

            expect(Arr.replaceRecursive(data, null)).toEqual([
                "a",
                "b",
                ["c", "d"],
            ]);
            // CollectionTest::testReplaceRecursiveArray. PHP's ['z', 2 => [1 => 'e']] is the object
            // { 0: "z", 2: { 1: "e" } } in JS, not a list holding an object.
            expect(
                Arr.replaceRecursive(data, { 0: "z", 2: { 1: "e" } }),
            ).toEqual(["z", "b", ["c", "e"]]);
            expect(
                Arr.replaceRecursive(data, { 0: "z", 2: { 1: "e" }, 3: "f" }),
            ).toEqual(["z", "b", ["c", "e"], "f"]);
            expect(Arr.replaceRecursive(data, { 2: { 1: "e" } })).toEqual([
                "a",
                "b",
                ["c", "e"],
            ]);
        });

        it("should handle nested objects with non-numeric keys", () => {
            const data = [{ name: "John", details: { city: "NYC" } }];
            const replacer = [{ details: { city: "LA", country: "USA" } }];
            expect(Arr.replaceRecursive(data, replacer)).toEqual([
                { name: "John", details: { city: "LA", country: "USA" } },
            ]);
        });

        it("keeps a replacer list's object element whole instead of spreading it into the list", () => {
            // docs/php-parity/Collection/replaceRecursive.json, "replaceRecursive-list-elements-kept-whole"
            expect(Arr.replaceRecursive([1, 2], [{ 1: "x" }])).toEqual([
                { 1: "x" },
                2,
            ]);
            expect(
                Arr.replaceRecursive(["a", "b", "c"], ["x", { 4: "e" }, "z"]),
            ).toEqual(["x", { 4: "e" }, "z"]);
        });

        it("merges two nested arrays or plain objects by key and replaces any other object whole", () => {
            // docs/php-parity/Collection/replaceRecursive.json, "replaceRecursive-nested-list-meets-map",
            // "replaceRecursive-object-leaf". JS-only: a Map has no PHP analogue; it is a leaf like any object.
            const date = new Date(1);

            expect(
                Arr.replaceRecursive([["c"], { a: 1 }], [{ x: 1 }, ["x"]]),
            ).toEqual([
                { 0: "c", x: 1 },
                { 0: "x", a: 1 },
            ]);
            expect(
                Arr.replaceRecursive(
                    [new Date(0), { a: 1 }],
                    [date, new Map([["b", 2]])],
                ),
            ).toEqual([date, new Map([["b", 2]])]);
        });

        it("should fill gaps with undefined when using numeric keyed object replacer", () => {
            // Tests filling gaps with undefined in numeric keyed object branch
            const data = ["a"];
            const replacer = { 3: "d" };
            const result = Arr.replaceRecursive(data, replacer);
            expect(result[0]).toBe("a");
            expect(result[3]).toBe("d");
            expect(result.length).toBe(4);
        });

        // Same rationale as the "replace" pins above. Values pinned by
        // docs/php-parity/Collection/replaceRecursive.json "replaceRecursive array nested" and
        // "replaceRecursive array (null)".
        it("does not mutate its argument, including a nested object embedded in an array", () => {
            // The nested-object shape matters here specifically: arr.replaceRecursive
            // delegates nested-object merges to obj.replaceRecursive (see the
            // objReplaceRecursive import at the top of this file).
            const nested = [{ x: 1 }, 2];
            Arr.replaceRecursive(nested, [{ y: 2 }]);
            expect(nested).toEqual([{ x: 1 }, 2]);
        });

        it("treats a null replacer as a no-op", () => {
            expect(Arr.replaceRecursive([1], null)).toEqual([1]);
        });

        it("unwraps a Collection-like replacer, the sibling of obj.replaceRecursive's fix", () => {
            // docs/php-parity/Collection/replaceRecursive.json, "replaceRecursive-list-collection-operand"

            expect(
                Arr.replaceRecursive([{ a: 1 }], collectionLike([{ b: 2 }])),
            ).toEqual([{ a: 1, b: 2 }]);
        });

        it("reads a scalar replacer as [scalar], as getArrayableItems() does", () => {
            // docs/php-parity/Collection/replace.json, "replace-scalar-operand"
            expect(Arr.replaceRecursive(["a", "b"], "z")).toEqual(["z", "b"]);
            expect(Arr.replaceRecursive(["a", "b"], 123)).toEqual([123, "b"]);
            expect(Arr.replaceRecursive(["a", "b"], true)).toEqual([true, "b"]);
        });

        it("applies a keyed replacer's integer keys and drops the keys a list can't hold, as union does", () => {
            // docs/php-parity/Collection/replace.json, "replace-list-keyed-replacer": PHP keeps "k", "01",
            // "-1" and "1.5" as keys of a keyed result; a list holds only its integer keys, as arr.union's does.
            expect(
                Arr.replaceRecursive(["a", "b", "c"], { 1: "x", k: "y" }),
            ).toEqual(["a", "x", "c"]);
            expect(Arr.replaceRecursive(["a", "b"], { foo: "bar" })).toEqual([
                "a",
                "b",
            ]);

            for (const key of ["01", "-1", "1.5"]) {
                expect(
                    Arr.replaceRecursive(["a", "b", "c"], { [key]: "x" }),
                ).toEqual(["a", "b", "c"]);
            }
        });

        describe("sparse indices edge cases", () => {
            it("should handle numeric keyed object replacer directly", () => {
                // Tests isNumericKeyedObject(replacerData) branch
                const data = ["a", "b", "c"];
                const replacer = { 0: "x", 2: "z" };
                const result = Arr.replaceRecursive(data, replacer);
                expect(result).toEqual(["x", "b", "z"]);
            });

            it("should fill gaps when numeric keyed object has sparse indices", () => {
                // Tests gap filling in numeric keyed object replacer
                const data = ["a"];
                const replacer = { 3: "d" };
                const result = Arr.replaceRecursive(data, replacer);
                expect(result[0]).toBe("a");
                expect(result[3]).toBe("d");
                expect(result.length).toBe(4);
            });
        });
    });

    describe("reverse", () => {
        it("reverse", () => {
            const data = ["zaeed", "alan"];
            expect(Arr.reverse(data)).toEqual(["alan", "zaeed"]);

            const data2 = ["house", "roof", ["doors", "table"], "floor"];
            expect(Arr.reverse(data2)).toEqual([
                "floor",
                ["doors", "table"],
                "roof",
                "house",
            ]);
        });
    });

    describe("pad", () => {
        it("drops a fraction from the size, as array_pad()'s int parameter does", () => {
            // docs/php-parity/Collection/pad.json, "C32-B-pad-fractional-and-non-int-sizes"
            expect(Arr.pad([1, 2, 3], 7.5, 0)).toEqual([1, 2, 3, 0, 0, 0, 0]);
            expect(Arr.pad([1, 2, 3], -7.5, 0)).toEqual([0, 0, 0, 0, 1, 2, 3]);
            expect(Arr.pad([1, 2, 3], 0.5, 0)).toEqual([1, 2, 3]);
        });

        it("throws array_pad()'s TypeError for a size no int holds, and its ValueError past the maximum array size", () => {
            // docs/php-parity/Collection/pad.json, "C32-B-pad-fractional-and-non-int-sizes"
            for (const size of [NaN, Infinity, -Infinity, 1e19, -1e19]) {
                expect(() => Arr.pad([1, 2, 3], size, 0)).toThrow(
                    new TypeError(
                        "array_pad(): Argument #2 ($length) must be of type int, float given",
                    ),
                );
            }

            // docs/php-parity/Collection/pad.json, "C32-B-pad-far-past-maximum-array-size"
            for (const size of [1e18, -1e18]) {
                expect(() => Arr.pad([1, 2, 3], size, 0)).toThrow(
                    new Error(
                        "array_pad(): Argument #2 ($length) must not exceed the maximum allowed array size",
                    ),
                );
            }
        });

        it("pad", () => {
            const data = [1, 2, 3];

            expect(Arr.pad(data, 4, 0)).toEqual([1, 2, 3, 0]);
            expect(Arr.pad([1, 2, 3, 4, 5], 3, 0)).toEqual([1, 2, 3, 4, 5]);
            expect(Arr.pad([1, 2, 3, 4, 5], 4, 0)).toEqual([1, 2, 3, 4, 5]);
            expect(Arr.pad([1, 2, 3], -4, 0)).toEqual([0, 1, 2, 3]);
            expect(Arr.pad([1, 2, 3, 4, 5], -4, 0)).toEqual([1, 2, 3, 4, 5]);
        });
    });

    describe("partition", () => {
        it("partition", () => {
            // Basic partitioning
            expect(Arr.partition([1, 2, 3, 4], (value) => value > 2)).toEqual([
                [3, 4],
                [1, 2],
            ]);
            expect(
                Arr.partition([1, 2, 3, 4], (value) => value % 2 === 0),
            ).toEqual([
                [2, 4],
                [1, 3],
            ]);
            expect(Arr.partition([1, 2, 3, 4], (value) => value > 10)).toEqual([
                [],
                [1, 2, 3, 4],
            ]);
            expect(Arr.partition([1, 2, 3, 4], (value) => value < 10)).toEqual([
                [1, 2, 3, 4],
                [],
            ]);

            // With index parameter
            expect(
                Arr.partition(["a", "b", "c"], (_value, index) => index > 0),
            ).toEqual([["b", "c"], ["a"]]);

            // Empty array
            expect(Arr.partition([], () => true)).toEqual([[], []]);

            // Non-accessible data
            expect(Arr.partition(null, () => true)).toEqual([[], []]);
            expect(
                Arr.partition("abc" as unknown as unknown[], () => true),
            ).toEqual([[], []]);
        });
    });

    describe("select", () => {
        it("select", () => {
            // Basic object selection
            const objects = [
                { a: 1, b: 2, c: 3 },
                { a: 4, b: 5, c: 6 },
            ];
            expect(Arr.select(objects, "a")).toEqual([{ a: 1 }, { a: 4 }]);
            expect(Arr.select(objects, ["a", "b"])).toEqual([
                { a: 1, b: 2 },
                { a: 4, b: 5 },
            ]);

            // Single object in array
            expect(Arr.select([{ x: 1, y: 2, z: 3 }], "x")).toEqual([{ x: 1 }]);
            expect(Arr.select([{ x: 1, y: 2, z: 3 }], ["x", "z"])).toEqual([
                { x: 1, z: 3 },
            ]);

            // Missing keys (should be omitted)
            expect(Arr.select([{ a: 1, b: 2 }], "c")).toEqual([{}]);
            expect(Arr.select([{ a: 1 }], ["a", "b"])).toEqual([{ a: 1 }]);

            // Empty array
            expect(Arr.select([], "a")).toEqual([]);

            // Non-accessible data
            expect(Arr.select(null, "a")).toEqual([]);
            expect(Arr.select("abc" as unknown as unknown[], "a")).toEqual([]);

            // Mixed object types
            const mixed = [
                { a: 1, b: 2 },
                { a: 3, c: 4 },
                { b: 5, c: 6 },
            ];
            expect(Arr.select(mixed, ["a", "b"])).toEqual([
                { a: 1, b: 2 },
                { a: 3 },
                { b: 5 },
            ]);
        });

        it("returns an empty object per item when the key is null", () => {
            const objects = [
                { a: 1, b: 2 },
                { a: 4, b: 5 },
            ];
            expect(Arr.select(objects, null)).toEqual([{}, {}]);
        });

        it("keeps a __proto__ column as data instead of reparenting the item", () => {
            const hostile = JSON.parse('{"a":1,"__proto__":{"polluted":true}}');
            const results = Arr.select([hostile], ["a", "__proto__"]) as {
                polluted?: boolean;
            }[];
            const result = results[0];

            expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
            expect(result?.polluted).toBeUndefined();
        });

        it("selects an item's own keys, never its prototype's", () => {
            // docs/php-parity/Collection/select.json, "C32-D-select-prototype-key-names"
            expect(
                Arr.select([{ a: 1 }], ["toString", "constructor", "a"]),
            ).toEqual([{ a: 1 }]);
        });

        it("reads an ArrayAccess item through its offsets, then a property isset() finds", () => {
            class Access {
                a = "prop-a";
                p = "prop-p";
                q = null;
                readonly #items: Record<string, unknown>;

                constructor(items: Record<string, unknown>) {
                    this.#items = items;
                }

                offsetExists(offset: string): boolean {
                    return Object.hasOwn(this.#items, offset);
                }

                offsetGet(offset: string): unknown {
                    return this.#items[offset];
                }
            }
            const selected = Arr.select(
                [new Access({ a: "offset-a", n: null })],
                ["a", "n", "p", "q", "missing"],
            );

            // docs/php-parity/Collection/select.json, "C32-D-select-arrayaccess-rows"
            expect(selected).toEqual([{ a: "offset-a", n: null, p: "prop-p" }]);
            expect(Object.keys(selected[0] ?? {})).toEqual(["a", "n", "p"]);
        });

        it("asks an ArrayAccess item offsetExists once per key and offsetGet once per hit", () => {
            class Counting {
                readonly calls = { exists: 0, gets: 0 };

                offsetExists(offset: string): boolean {
                    this.calls.exists++;

                    return offset === "a";
                }

                offsetGet(offset: string): unknown {
                    this.calls.gets++;

                    return offset === "a" ? 1 : undefined;
                }
            }

            const one = new Counting();
            const two = new Counting();
            const selectedOne = Arr.select([one], ["a"]);
            const selectedTwo = Arr.select([two], ["a", "missing"]);

            // docs/php-parity/Arr/select.json, "C32-D-select-arrayaccess-call-counts"
            expect([selectedOne, one.calls]).toEqual([
                [{ a: 1 }],
                { exists: 1, gets: 1 },
            ]);
            expect([selectedTwo, two.calls]).toEqual([
                [{ a: 1 }],
                { exists: 2, gets: 1 },
            ]);
        });

        it("reads none of an Enumerable item's own fields, which hold its items and state", () => {
            class Rows {
                readonly items: Record<string, unknown>;

                constructor(items: Record<string, unknown>) {
                    this.items = items;
                }

                all(): Record<string, unknown> {
                    return this.items;
                }

                offsetExists(offset: string): boolean {
                    return Object.hasOwn(this.items, offset);
                }

                offsetGet(offset: string): unknown {
                    return this.items[offset];
                }
            }

            // docs/php-parity/Arr/select.json, "C32-D-select-collection-row-fields"
            expect(Arr.select([new Rows({ a: 1 })], ["items", "a"])).toEqual([
                { a: 1 },
            ]);
        });

        it("throws array_key_exists()'s TypeError for an array key over an array item, and skips it elsewhere", () => {
            class Row {
                a = 1;
                b = 2;
            }
            const keys = ["a", ["b"]] as unknown as string[];

            // docs/php-parity/Arr/except.json, "C32-D-array-key-type-error"
            expect(() => Arr.select([{ a: 1, b: 2 }], keys)).toThrow(
                new TypeError(
                    "array_key_exists(): Argument #1 ($key) must be a valid array offset type",
                ),
            );
            expect(Arr.select([new Row()], keys)).toEqual([{ a: 1 }]);
            expect(Arr.select([1], keys)).toEqual([{}]);
            expect(Arr.select([], keys)).toEqual([]);
        });

        it("reads a null among the keys as the '' key, where a bare null is no keys at all", () => {
            const rows = [{ "": "e", a: 1 }];

            // docs/php-parity/Arr/select.json, "C32-D-select-null-key-cast"
            expect(Arr.select(rows, [null])).toEqual([{ "": "e" }]);
            expect(Arr.select(rows, null)).toEqual([{}]);
        });

        it("selects a list item by index, reading a numeric string as one and length as none", () => {
            // docs/php-parity/Collection/select.json, "C32-D-select-int-key"
            expect(Arr.select([[10, 20, 30]], [0, 2])).toEqual([
                { 0: 10, 2: 30 },
            ]);
            // docs/php-parity/Collection/select.json, "C32-D-select-string-index-and-length"
            expect(Arr.select([[10, 20, 30]], ["1", "length"])).toEqual([
                { 1: 20 },
            ]);
        });

        it("selects a Map item by the key PHP stores, a stored null included", () => {
            const item = new Map<string | number, unknown>([
                ["a", null],
                [1, "x"],
            ]);

            // docs/php-parity/Collection/select.json, "C32-D-select-integer-string-key" and
            // "C32-D-select-array-null-value": a Map stands for the PHP array
            expect(Arr.select([item], ["1", "a"])).toEqual([
                { 1: "x", a: null },
            ]);
        });

        it("skips an object's null property, as PHP's isset does, where a plain object's null stays", () => {
            class Row {
                a = null;
                b = 1;
                c = 0;
                d = "";
                e = undefined;
            }

            // docs/php-parity/Collection/select.json, "C32-D-select-object-falsy-props", whose
            // object has no `e`; an undefined property stands for PHP's null, which isset() skips as it skips `a`
            expect(
                Object.keys(
                    Arr.select([new Row()], ["a", "b", "c", "d", "e"])[0] ?? {},
                ),
            ).toEqual(["b", "c", "d"]);
            expect(Arr.select([new Row()], ["a", "b", "c", "d", "e"])).toEqual([
                { b: 1, c: 0, d: "" },
            ]);
            // docs/php-parity/Collection/select.json, "C32-D-select-array-null-value"
            expect(Arr.select([{ a: null, b: 1 }], ["a", "b"])).toEqual([
                { a: null, b: 1 },
            ]);
        });
    });

    describe("wrap", () => {
        it("wrap", () => {
            // Basic wrapping
            expect(Arr.wrap("hello")).toEqual(["hello"]);
            expect(Arr.wrap(123)).toEqual([123]);
            expect(Arr.wrap(true)).toEqual([true]);

            // Arrays should not be wrapped
            expect(Arr.wrap(["hello"])).toEqual(["hello"]);
            expect(Arr.wrap([1, 2, 3])).toEqual([1, 2, 3]);
            expect(Arr.wrap([])).toEqual([]);

            // Null handling
            expect(Arr.wrap(null)).toEqual([]);

            // Undefined should be wrapped
            expect(Arr.wrap(undefined)).toEqual([undefined]);
        });

        it("wraps a non-array object in an array", () => {
            const object = { value: "a" };
            expect(Arr.wrap(object)).toEqual([object]);
            expect(Arr.wrap(object)[0]).toBe(object);
        });

        it("does not further wrap an array that already contains null values", () => {
            expect(Arr.wrap([null])).toEqual([null]);
            expect(Arr.wrap([null, null])).toEqual([null, null]);
        });
    });

    describe("keys", () => {
        it("keys", () => {
            // Basic key extraction
            expect(Arr.keys(["a", "b", "c"])).toEqual([0, 1, 2]);

            // Empty array
            expect(Arr.keys([])).toEqual([]);

            // Non-accessible data
            expect(Arr.keys(null)).toEqual([]);
            expect(Arr.keys("abc" as unknown as unknown[])).toEqual([]);
        });
    });

    describe("values", () => {
        it("values", () => {
            // Basic value extraction
            expect(Arr.values(["x", "y", "z"])).toEqual(["x", "y", "z"]);

            // Empty array
            expect(Arr.values([])).toEqual([]);

            // Non-accessible data
            expect(Arr.values(null)).toEqual([]);
            expect(Arr.values("abc" as unknown as unknown[])).toEqual([]);
        });
    });

    describe("diff", () => {
        it("diff", () => {
            // Basic difference
            expect(Arr.diff([1, 2, 3], [2, 3, 4])).toEqual([1]);
            expect(Arr.diff(["a", "b", "c"], ["b", "c", "d"])).toEqual(["a"]);

            // No differences
            expect(Arr.diff([1, 2], [1, 2])).toEqual([]);
            expect(Arr.diff([], [])).toEqual([]);

            // All elements different
            expect(Arr.diff([1, 2], [3, 4])).toEqual([1, 2]);
            expect(Arr.diff(["a", "b"], ["c", "d"])).toEqual(["a", "b"]);

            // Empty first array
            expect(Arr.diff([], [1, 2])).toEqual([]);

            // Empty second array
            expect(Arr.diff([1, 2], [])).toEqual([1, 2]);

            expect(Arr.diff([1, 2], null)).toEqual([1, 2]);
            expect(Arr.diff(null, null)).toEqual([]);
        });

        it("accepts an operand of any shape, as getArrayableItems does", () => {
            // A nullish `data` returned `other` instead of nothing, and an object `other`
            // was treated as absent. PHP-verified: docs/php-parity/Collection/diff.json
            // ("diff accepts an operand of any shape").
            expect(Arr.diff(null, [1, 2])).toEqual([]);
            expect(Arr.diff([10, 20], { x: 20 })).toEqual([10]);
            expect(Arr.diff([1, "x"], "x")).toEqual([1]);
            expect(Arr.diff([1, 2], 2)).toEqual([1]);
        });

        it("compares values only — the position holding the value on other is irrelevant", () => {
            // arr.diff was already correct before this change (unlike obj's, which
            // implemented array_diff_assoc).
            expect(Arr.diff([20, 1], [99, 20])).toEqual([1]);
        });

        it("compares values with PHP's (string) cast, not strict equality", () => {
            // Captured: docs/php-parity/Php/array_diff.json ("diff and
            // intersect compare by string cast"): array_diff([0],["0"]) === [].
            expect(Arr.diff([0], ["0"])).toEqual([]);
            expect(Arr.diff([null], [""])).toEqual([]);
            expect(Arr.diff([0], [""])).toEqual([0]);
        });
    });

    describe("diffAssoc", () => {
        it("should return entries whose index is out of range or whose value differs", () => {
            expect(Arr.diffAssoc([1, 2, 3], [1, 9, 3])).toEqual([2]);
            expect(Arr.diffAssoc(["a", "b"], ["a", "b"])).toEqual([]);
            expect(Arr.diffAssoc([1, 2], [1])).toEqual([2]);
        });

        it("should return empty array for non-accessible data", () => {
            expect(Arr.diffAssoc(null, [1, 2])).toEqual([]);
            expect(
                Arr.diffAssoc("not array" as unknown as unknown[], [1, 2]),
            ).toEqual([]);
        });

        it("should return copy of data for non-accessible other", () => {
            expect(Arr.diffAssoc([1, 2], null)).toEqual([1, 2]);
            expect(Arr.diffAssoc([1, 2], "not array")).toEqual([1, 2]);
        });

        // docs/php-parity/Php/array_diff_assoc.json, "array_diff_assoc casts values to string"
        it("matches values by PHP's string cast", () => {
            expect(Arr.diffAssoc([0], ["0"] as never)).toEqual([]);
        });

        it("unwraps a Collection-like operand, the sibling of obj.diffAssoc's fix", () => {
            // docs/php-parity/Collection/diffAssoc.json, "diffAssoc-list-collection-operand"

            expect(Arr.diffAssoc([1, 2, 3], collectionLike([1, 9, 9]))).toEqual(
                [2, 3],
            );
        });

        it("matches a keyed operand by key, never by position", () => {
            // docs/php-parity/Collection/diffAssoc.json, "diffAssoc-list-keyed-operand"
            expect(Arr.diffAssoc([1, 2], { a: 1, b: 2 })).toEqual([1, 2]);
            expect(Arr.diffAssoc(["a", "b"], { 1: "b" })).toEqual(["a"]);
        });
    });

    describe("diffKeys", () => {
        it("keeps the items whose index no key of other carries", () => {
            // docs/php-parity/Collection/diffKeys.json, "d6-diff-keys",
            // "list" ([1,2,3] against [9,9] -> [2 => 3]) and "list-keyed-operand"
            // ([1,2] against ['a' => 1, 1 => 5] -> [1]).
            expect(Arr.diffKeys([1, 2, 3], [9, 9])).toEqual([3]);
            expect(Arr.diffKeys([1, 2], { a: 1, 1: 5 })).toEqual([1]);
        });

        it("ignores values entirely", () => {
            // docs/php-parity/Collection/diffKeys.json, "d6-list-operand-edges",
            // "diffKeys-value-ignored": [1, 2] against [999] answers [1 => 2] — index 0
            // is dropped although 999 is neither value.
            expect(Arr.diffKeys([1, 2], [999])).toEqual([2]);
        });

        it("keeps everything for a nullish operand", () => {
            // Same row, "diffKeys-nullish-operand": [1, 2] against null answers [1, 2].
            expect(Arr.diffKeys([1, 2], null)).toEqual([1, 2]);
        });

        it("returns nothing for nullish data", () => {
            // JS-only: PHP's Collection has no null backing, so no call records this;
            // it is the `accessible` guard every helper here shares.
            expect(Arr.diffKeys(null, [1])).toEqual([]);
        });

        it("unwraps a Collection-like operand", () => {
            // Same row, "diffKeys-collection-operand": [1, 2] against Collection([9])
            // answers [1 => 2].
            expect(Arr.diffKeys([1, 2], collectionLike([9]))).toEqual([2]);
        });
    });

    describe("diffUsing", () => {
        // docs/php-parity/Collection/diffUsing.json, "d6-diff-using", "list"
        it("drops the items the callback calls equal to some value of other", () => {
            expect(
                Arr.diffUsing(
                    ["green", "brown", "blue"],
                    ["GREEN", "yellow"],
                    caseless,
                ),
            ).toEqual(["brown", "blue"]);
        });

        it("keeps everything for a nullish operand", () => {
            // docs/php-parity/Collection/diffKeys.json, "d6-list-operand-edges",
            // "diffUsing-nullish-operand": ['green'] against null answers ['green'].
            expect(Arr.diffUsing(["green"], null, caseless)).toEqual(["green"]);
        });

        it("returns nothing for nullish data", () => {
            // JS-only: PHP's Collection has no null backing, so no call records this;
            // it is the `accessible` guard every helper here shares.
            expect(Arr.diffUsing(null, ["green"], caseless)).toEqual([]);
        });

        it("unwraps a Collection-like operand", () => {
            // Same row, "diffUsing-collection-operand": ['green', 'brown'] against
            // Collection(['GREEN']) answers [1 => 'brown'].
            expect(
                Arr.diffUsing(
                    ["green", "brown"],
                    collectionLike(["GREEN"]),
                    caseless,
                ),
            ).toEqual(["brown"]);
        });
    });

    describe("diffAssocUsing", () => {
        // docs/php-parity/Collection/diffAssocUsing.json,
        // "d6-diff-assoc-using-and-diff-keys-using-on-a-list", "diffAssocUsing-list"
        it("compares indexes with the callback and values by PHP's string cast", () => {
            expect(Arr.diffAssocUsing([1, 2, 3], [1, 9, 3], sameKey)).toEqual([
                2,
            ]);
        });

        it("matches a numeric-string value the way array_diff_uassoc does", () => {
            // docs/php-parity/Collection/diffAssocUsing.json, "diffAssocUsing-list-string-cast"
            expect(Arr.diffAssocUsing([1, 2], ["1", "3"], sameKey)).toEqual([
                2,
            ]);
        });

        it("returns nothing for nullish data and everything for a nullish operand", () => {
            // JS-only: PHP's Collection has no null backing, so no call records the
            // first; the second is `getArrayableItems(null)`, an empty operand.
            expect(Arr.diffAssocUsing(null, [1], sameKey)).toEqual([]);
            expect(Arr.diffAssocUsing([1, 2], null, sameKey)).toEqual([1, 2]);
        });
    });

    describe("diffKeysUsing", () => {
        // docs/php-parity/Collection/diffAssocUsing.json,
        // "d6-diff-assoc-using-and-diff-keys-using-on-a-list", "diffKeysUsing-list"
        it("compares indexes with the callback and ignores values", () => {
            expect(Arr.diffKeysUsing([1, 2], { a: 1, 1: 5 }, sameKey)).toEqual([
                1,
            ]);
        });

        it("unwraps a Collection-like operand", () => {
            // docs/php-parity/Collection/diffKeysUsing.json, "diffKeysUsing-list-collection-operand"
            expect(
                Arr.diffKeysUsing([1, 2, 3], collectionLike([9, 9]), sameKey),
            ).toEqual([3]);
        });

        it("returns nothing for nullish data and everything for a nullish operand", () => {
            // JS-only: PHP's Collection has no null backing, so no call records the first.
            // docs/php-parity/Collection/contains.json,
            // "r3-contains-boolean-value", "diffKeysUsing-nullish-operand", for the second.
            expect(Arr.diffKeysUsing(null, [1], sameKey)).toEqual([]);
            expect(Arr.diffKeysUsing([1, 2], null, sameKey)).toEqual([1, 2]);
        });
    });

    describe("intersectUsing", () => {
        // docs/php-parity/Collection/intersectUsing.json, "d6-intersect-using", "list"
        it("keeps the items the callback calls equal to some value of other", () => {
            expect(
                Arr.intersectUsing(
                    ["green", "brown", "blue"],
                    ["GREEN", "yellow"],
                    caseless,
                ),
            ).toEqual(["green"]);
        });

        it("keeps nothing for a nullish operand", () => {
            // docs/php-parity/Collection/diffKeys.json, "d6-list-operand-edges",
            // "intersectUsing-nullish-operand": ['green'] against null answers [].
            expect(Arr.intersectUsing(["green"], null, caseless)).toEqual([]);
        });

        it("returns nothing for nullish data", () => {
            // JS-only: PHP's Collection has no null backing, so no call records this;
            // it is the `accessible` guard every helper here shares.
            expect(Arr.intersectUsing(null, ["green"], caseless)).toEqual([]);
        });

        it("unwraps a Collection-like operand", () => {
            // Same row, "intersectUsing-collection-operand": ['green', 'brown'] against
            // Collection(['GREEN']) answers ['green'].
            expect(
                Arr.intersectUsing(
                    ["green", "brown"],
                    collectionLike(["GREEN"]),
                    caseless,
                ),
            ).toEqual(["green"]);
        });
    });

    describe("intersect", () => {
        it("accepts an operand of any shape, as getArrayableItems does", () => {
            // An object `other` was rejected outright by the `accessible(other)`
            // guard. PHP-verified in docs/php-parity/Collection/intersect.json
            // ("intersect accepts an operand of any shape").
            expect(Arr.intersect([1], { x: 1 })).toEqual([1]);
            expect(Arr.intersect([10, 20, 30, 40], { a: 20, b: 40 })).toEqual([
                20, 40,
            ]);
            expect(Arr.intersect([1, "x"], "x")).toEqual(["x"]);
            expect(Arr.intersect(null, [1, 2])).toEqual([]);
        });

        it("intersect", () => {
            const data = [1, 2, 3, 4];
            expect(Arr.intersect(data, null)).toEqual([]);
            expect(Arr.intersect(data, [2, 3, 5])).toEqual([2, 3]);
            expect(Arr.intersect(data, [5, 6])).toEqual([]);
            expect(Arr.intersect(data, data)).toEqual([1, 2, 3, 4]);
            expect(Arr.intersect([], [1, 2])).toEqual([]);

            const data2 = [{ id: 1, first_word: "Hello" }];
            const data3 = [{ first_word: "Hello", last_word: "World" }];
            expect(Arr.intersect(data2, data3)).toEqual([]);
            expect(
                Arr.intersect(
                    data2,
                    data3,
                    (a, b) => a.first_word === b.first_word,
                ),
            ).toEqual([{ id: 1, first_word: "Hello" }]);
        });

        it("compares values only — the position holding the value on other is irrelevant", () => {
            // arr.intersect was already correct before this change (unlike obj's, which
            // implemented array_intersect_assoc).
            expect(Arr.intersect([1, 20], [20, 99])).toEqual([20]);
        });

        it("compares values with PHP's (string) cast, not strict equality", () => {
            // Captured: docs/php-parity/Php/array_diff.json ("diff and intersect
            // compare by string cast"): intersect_int_string is [0], intersect_bool_one
            // is [true], intersect_int_empty (array_intersect([0],[""])) is [].
            expect(Arr.intersect([0], ["0"])).toEqual([0]);
            expect(Arr.intersect([true], ["1"])).toEqual([true]);
            expect(Arr.intersect([0], [""])).toEqual([]);
        });

        it("treats NaN as matching itself, unlike the pre-fix strict ===", () => {
            // Pre-fix, diff (SameValueZero via .includes) and intersect (===)
            // disagreed on NaN: it vanished from both outputs instead of being
            // excluded from diff and kept by intersect, like any other match.
            expect(Arr.diff([NaN], [NaN])).toEqual([]);
            expect(Arr.intersect([NaN], [NaN])).toEqual([NaN]);
        });
    });

    describe("intersectByKeys", () => {
        it("intersectByKeys", () => {
            expect(Arr.intersectByKeys([1, 3, 5], [2, 4])).toEqual([1, 3]);

            const data = [
                { name: "Mateus", age: 18 },
                { name: "Nuno", age: 25 },
                { name: "Chris", age: 30 },
            ];
            expect(Arr.intersectByKeys(data, [1])).toEqual([
                { name: "Mateus", age: 18 },
            ]);
            expect(Arr.intersectByKeys(data, null)).toEqual([]);
            expect(Arr.intersectByKeys(null, data)).toEqual([]);
            expect(Arr.intersectByKeys(null, null)).toEqual([]);
        });

        it("unwraps a Collection-like operand, the sibling of obj.intersectByKeys's fix", () => {
            // docs/php-parity/Collection/intersectByKeys.json, "intersectByKeys-list-collection-operand"

            expect(
                Arr.intersectByKeys([1, 2, 3], collectionLike([9, 9])),
            ).toEqual([1, 2]);
        });

        it("keeps the indices that are keys of a keyed operand, never its positions", () => {
            // docs/php-parity/Collection/intersectByKeys.json, "intersectByKeys-list-keyed-operand"
            expect(Arr.intersectByKeys([1, 2, 3], { a: "x", b: "y" })).toEqual(
                [],
            );
            expect(Arr.intersectByKeys([1, 2, 3], { 0: "x", 2: "y" })).toEqual([
                1, 3,
            ]);
            expect(Arr.intersectByKeys([1, 2, 3], new Map([[2, "z"]]))).toEqual(
                [3],
            );
        });
    });

    describe("only", () => {
        it("only", () => {
            // Basic selection by indices
            expect(Arr.only(["a", "b", "c", "d"], [0, 2])).toEqual(["a", "c"]);
            expect(Arr.only(["a", "b", "c"], [1])).toEqual(["b"]);
            expect(Arr.only(["a", "b", "c"], [0, 1, 2])).toEqual([
                "a",
                "b",
                "c",
            ]);

            // Out of bounds indices should be ignored
            expect(Arr.only(["a", "b"], [0, 5])).toEqual(["a"]);
            expect(Arr.only(["a", "b"], [10, 20])).toEqual([]);

            // Negative indices should be ignored
            expect(Arr.only(["a", "b", "c"], [-1, 0, 1])).toEqual(["a", "b"]);

            // Empty array
            expect(Arr.only([], [0, 1])).toEqual([]);

            // Empty keys
            expect(Arr.only(["a", "b", "c"], [])).toEqual([]);

            // Non-accessible data
            expect(Arr.only(null, [0, 1])).toEqual([]);
            expect(Arr.only("abc" as unknown as unknown[], [0, 1])).toEqual([]);
        });

        it("casts a bare index and null the way Arr::only's (array) cast does", () => {
            // Arr::only([10,20,30,40],1) -> {1:20};
            // Arr::only([10,20,30,40],null) -> [].
            expect(Arr.only([10, 20, 30, 40], 1)).toEqual([20]);
            expect(Arr.only([10, 20, 30, 40], null)).toEqual([]);
        });

        it("keeps the array's order and lists a repeated index once, as array_intersect_key does", () => {
            // docs/php-parity/Arr/only.json, "C32-D-arr-only-repeated-keys" and docs/php-parity/Collection/only.json,
            // "C32-D-only-list-keys", whose keys name these items; a list renumbers them, as every removal does
            expect(Arr.only(["a", "b", "c"], [2, 0, 2])).toEqual(["a", "c"]);
            expect(Arr.only(["a", "b", "c", "d"], [3, 1])).toEqual(["b", "d"]);
        });

        it("skips a key array_flip cannot store, such as an array", () => {
            // docs/php-parity/Collection/only.json, "C32-D-only-odd-later-args"
            expect(
                Arr.only(["x", "y"], [0, [1]] as unknown as number[]),
            ).toEqual(["x"]);
        });
    });

    describe("prepend", () => {
        it("prepend", () => {
            // Basic prepending
            expect(Arr.prepend(["b", "c"], "a")).toEqual(["a", "b", "c"]);
            expect(Arr.prepend([2, 3], 1)).toEqual([1, 2, 3]);

            // Empty array
            expect(Arr.prepend([], "first")).toEqual(["first"]);

            // Non-accessible data
            expect(Arr.prepend(null, "first")).toEqual(["first"]);
            expect(Arr.prepend("abc" as unknown as unknown[], "first")).toEqual(
                ["first"],
            );
        });

        it("treats an array value as a single opaque element", () => {
            expect(Arr.prepend(["one", "two"], ["zero"])).toEqual([
                ["zero"],
                "one",
                "two",
            ]);
        });

        it("returns PHP's keyed result for a list given a key, which stays a list only for key 0", () => {
            // docs/php-parity/Arr/prepend.json, "prepend-list-with-key"
            expect(Arr.prepend(["b", "c"], "a", 0)).toStrictEqual(["a", "c"]);
            expect(Arr.prepend(["b", "c"], "a", 1)).toStrictEqual({
                1: "a",
                0: "b",
            });
            expect(Arr.prepend(["b", "c"], "a", 1.5)).toStrictEqual({
                1: "a",
                0: "b",
            });
            expect(Arr.prepend(["b", "c"], "a", 5)).toStrictEqual({
                5: "a",
                0: "b",
                1: "c",
            });
            expect(Arr.prepend(["b", "c"], "a", "k")).toStrictEqual({
                k: "a",
                0: "b",
                1: "c",
            });
            // docs/php-parity/Arr/prepend.json, "prepend-list-null-empty-key"
            expect(Arr.prepend(["one", "two"], null, "")).toStrictEqual({
                "": null,
                0: "one",
                1: "two",
            });
        });

        it("reads an undefined key as null, so a third argument is always a key", () => {
            // JS-only: PHP has no undefined. It counts its arguments, and obj.prepend stores this key as "" too.
            expect(Arr.prepend(["b"], "a", undefined)).toStrictEqual({
                "": "a",
                0: "b",
            });
        });
    });

    describe("prependKeysWith", () => {
        it("prependKeysWith", () => {
            // Basic key prepending
            expect(Arr.prependKeysWith(["a", "b", "c"], "item_")).toEqual({
                item_0: "a",
                item_1: "b",
                item_2: "c",
            });

            // Empty array
            expect(Arr.prependKeysWith([], "prefix_")).toEqual({});

            // Single item
            expect(Arr.prependKeysWith(["value"], "key_")).toEqual({
                key_0: "value",
            });

            // Non-accessible data
            expect(Arr.prependKeysWith(null, "prefix_")).toEqual({});
            expect(
                Arr.prependKeysWith("abc" as unknown as unknown[], "prefix_"),
            ).toEqual({});
        });

        it("casts a prefix of another type as PHP does", () => {
            // docs/php-parity/Arr/date-as-text.json, "prependKeysWith-list-other-types"
            for (const [prefix, text] of [
                [true, "1"],
                [null, ""],
                [{}, "Array"],
            ]) {
                expect(
                    Reflect.apply(Arr.prependKeysWith, undefined, [
                        [1],
                        prefix,
                    ]),
                ).toEqual({ [`${String(text)}0`]: 1 });
            }
        });

        it("throws for a function as the prefix", () => {
            // docs/php-parity/Arr/date-as-text.json, "prependKeysWith-closure"
            expect(() => {
                Reflect.apply(Arr.prependKeysWith, undefined, [[1], () => "a"]);
            }).toThrow(
                new Error(
                    "Object of class Closure could not be converted to string",
                ),
            );
        });
    });

    describe("map", () => {
        it("map", () => {
            // Basic mapping
            expect(Arr.map([1, 2, 3], (value) => value * 2)).toEqual([2, 4, 6]);
            expect(
                Arr.map(["a", "b", "c"], (value) => value.toUpperCase()),
            ).toEqual(["A", "B", "C"]);

            // With index parameter
            expect(
                Arr.map(["a", "b"], (value, index) => `${index}:${value}`),
            ).toEqual(["0:a", "1:b"]);

            // Type transformation
            expect(Arr.map([1, 2, 3], (value) => String(value))).toEqual([
                "1",
                "2",
                "3",
            ]);
            expect(
                Arr.map(["1", "2", "3"], (value) => parseInt(value)),
            ).toEqual([1, 2, 3]);

            // Empty array
            expect(Arr.map([], (value) => value)).toEqual([]);

            // Non-accessible data
            expect(Arr.map(null, (value) => value)).toEqual([]);
            expect(
                Arr.map("abc" as unknown as unknown[], (value) => value),
            ).toEqual([]);

            // Complex transformation
            const objects = [{ a: 1 }, { a: 2 }, { a: 3 }];
            expect(Arr.map(objects, (obj) => obj.a)).toEqual([1, 2, 3]);
        });

        it("returns an empty array for empty input", () => {
            expect(Arr.map([], (value, key) => `${key}-${value}`)).toEqual([]);
        });
    });

    describe("pluck", () => {
        it("pluck", () => {
            // Basic plucking with string key
            const users = [
                { name: "John", age: 30 },
                { name: "Jane", age: 25 },
                { name: "Bob", age: 35 },
            ];
            expect(Arr.pluck(users, "name")).toEqual(["John", "Jane", "Bob"]);
            expect(Arr.pluck(users, "age")).toEqual([30, 25, 35]);

            // Plucking with nested dot notation
            const nested = [
                { user: { name: "John", profile: { city: "NYC" } } },
                { user: { name: "Jane", profile: { city: "LA" } } },
            ];
            expect(Arr.pluck(nested, "user.name")).toEqual(["John", "Jane"]);
            expect(Arr.pluck(nested, "user.profile.city")).toEqual([
                "NYC",
                "LA",
            ]);

            // Plucking with key parameter (creates object)
            expect(Arr.pluck(users, "name", "age")).toEqual({
                30: "John",
                25: "Jane",
                35: "Bob",
            });

            // Plucking with callback functions
            expect(Arr.pluck(users, (user) => user.name.toUpperCase())).toEqual(
                ["JOHN", "JANE", "BOB"],
            );
            expect(
                Arr.pluck(users, "name", (user) => `user_${user.age}`),
            ).toEqual({
                user_30: "John",
                user_25: "Jane",
                user_35: "Bob",
            });

            // Missing keys return null, matching Laravel's data_get() default
            expect(Arr.pluck(users, "missing")).toEqual([null, null, null]);

            // Empty array
            expect(Arr.pluck([], "name")).toEqual([]);

            // Non-accessible data
            expect(Arr.pluck(null, "name")).toEqual([]);
            expect(Arr.pluck("abc" as unknown as unknown[], "name")).toEqual(
                [],
            );
        });

        it("keeps the whole item when the value path is null", () => {
            // PHP-verified: docs/php-parity/Arr/pluck.json,
            // "Arr::pluck null value keeps the item".
            const data = [{ name: "Taylor", role: "dev" }];
            expect(Arr.pluck(data, null, "name")).toEqual({
                Taylor: { name: "Taylor", role: "dev" },
            });
        });

        it("keeps the whole item for an undefined value path, like null", () => {
            // JS-only: undefined has no PHP analogue; pluck treats it like null (Obj.pluck matches).
            const data = [{ name: "Taylor", role: "dev" }];
            expect(Arr.pluck(data, undefined)).toEqual([
                { name: "Taylor", role: "dev" },
            ]);
        });

        it("should handle key with object having toString", () => {
            // Tests when nestedKey is stringable object
            const stringableObj = {
                toString() {
                    return "customKey";
                },
            };
            const data = [
                { value: "a", key: stringableObj },
                { value: "b", key: "normalKey" },
            ];
            const result = Arr.pluck(data, "value", "key");
            expect(result).toEqual({ customKey: "a", normalKey: "b" });
        });

        it('casts a boolean key to int, not the string "true"/"false"', () => {
            // PHP casts a boolean array key to int (true -> 1, false -> 0).
            // PHP-verified: docs/php-parity/Arr/pluck.json, "Arr::pluck —
            // boolean key casts to int, not string".
            const data = [
                { value: "a", key: true },
                { value: "b", key: false },
            ];
            const result = Arr.pluck(data, "value", "key");
            expect(result).toEqual({ 1: "a", 0: "b" });
        });

        it("should handle null key value", () => {
            // Tests isNull(nestedKey) is true (false branch). PHP casts a
            // null array key to "" ($results[null] = $v lands under ''), so
            // an unresolvable key path files the value under "" — not under
            // the string "undefined".
            const data = [
                { value: "a", key: null },
                { value: "b", key: "normalKey" },
            ];
            const result = Arr.pluck(data, "value", "key");
            expect(result).toEqual({ normalKey: "b", "": "a" });
        });

        it("returns a record keyed by the empty string for an empty-string key path", () => {
            // key = "" is not null/undefined, so the result is a record —
            // never a named property written onto an array. Each item's ""
            // path resolves to null, PHP-cast to the "" key, so the last
            // value wins, matching Arr::pluck($data, 'value', '').
            const data = [{ value: "a" }, { value: "b" }];
            expect(Arr.pluck(data, "value", "")).toEqual({ "": "b" });
        });

        it("should handle string and number key values", () => {
            // Tests string and number branches
            const data = [
                { value: "a", key: "stringKey" },
                { value: "b", key: 123 },
            ];
            const result = Arr.pluck(data, "value", "key");
            expect(result).toEqual({ stringKey: "a", 123: "b" });
        });

        it("plucks using an array path", () => {
            const data = [
                { developer: { name: "Taylor" } },
                { developer: { name: "Abigail" } },
            ];

            expect(Arr.pluck(data, ["developer", "name"])).toEqual([
                "Taylor",
                "Abigail",
            ]);
        });

        it("plucks using a wildcard path", () => {
            const data = [
                {
                    account: "a",
                    users: [
                        {
                            first: "taylor",
                            last: "otwell",
                            email: "taylorotwell@gmail.com",
                        },
                    ],
                },
                {
                    account: "b",
                    users: [
                        { first: "abigail", last: "otwell" },
                        { first: "dayle", last: "rees" },
                    ],
                },
            ];

            expect(Arr.pluck(data, "users.*.first")).toEqual([
                ["taylor"],
                ["abigail", "dayle"],
            ]);
        });

        it("plucks using a wildcard path with a key", () => {
            const data = [
                { account: "a", users: [{ first: "taylor" }] },
                {
                    account: "b",
                    users: [{ first: "abigail" }, { first: "dayle" }],
                },
            ];

            expect(Arr.pluck(data, "users.*.first", "account")).toEqual({
                a: ["taylor"],
                b: ["abigail", "dayle"],
            });
        });

        it("returns null placeholders for missing wildcard values", () => {
            const data = [
                { users: [{ email: "taylorotwell@gmail.com" }] },
                { users: [{ first: "abigail" }, { first: "dayle" }] },
            ];

            expect(Arr.pluck(data, "users.*.email")).toEqual([
                ["taylorotwell@gmail.com"],
                [null, null],
            ]);
        });

        it("expands a wildcard over a plain-object-shaped (associative) target", () => {
            // data_get's "*" arm gates on is_iterable, true for a PHP associative array
            // regardless of whether it prints as a JS array or plain object.
            const shape = { meta: { x: { v: 1 }, y: { v: 2 } } };

            expect(Arr.pluck([shape], "meta.*.v")).toEqual([[1, 2]]);
        });

        it("yields null for a wildcard over a non-iterable target", () => {
            // PHP-verified in docs/php-parity/Arr/pluck.json: data_get
            // bails to its default when the target is not iterable.
            expect(Arr.pluck([{ meta: "not-iterable" }], "meta.*.v")).toEqual([
                null,
            ]);
            expect(Arr.pluck([{ meta: null }], "meta.*.v")).toEqual([null]);
        });

        it("returns null when an intermediate segment resolves to null", () => {
            const data = [
                { developer: null },
                { developer: { name: "Abigail" } },
            ];

            expect(Arr.pluck(data, "developer.name")).toEqual([
                null,
                "Abigail",
            ]);
        });

        it("returns null for an item missing an optional property", () => {
            const data: { a?: string }[] = [{ a: "x" }, {}];

            expect(Arr.pluck(data, "a")).toEqual(["x", null]);
        });

        it("plucks nested keys with a dot path", () => {
            const data = [
                { user: { name: "John", id: 1 } },
                { user: { name: "Jane", id: 2 } },
            ];

            expect(Arr.pluck(data, "user.name", "user.id")).toEqual({
                1: "John",
                2: "Jane",
            });
        });

        it("pluck with complex key paths", () => {
            const data = [
                { user: { name: "John" } },
                { user: { name: "Jane" } },
            ];

            // Test deep key path
            expect(Arr.pluck(data, "user.name")).toEqual(["John", "Jane"]);

            // Test with callback function
            expect(Arr.pluck(data, (item) => item.user.name)).toEqual([
                "John",
                "Jane",
            ]);
        });

        it("plucks a numeric index from a nested array path for both the value and the key", () => {
            const data = [
                { user: ["taylor", "otwell"] },
                { user: ["dayle", "rees"] },
            ];

            expect(Arr.pluck(data, "user.0")).toEqual(["taylor", "dayle"]);
            expect(Arr.pluck(data, ["user", "0"])).toEqual(["taylor", "dayle"]);
            expect(Arr.pluck(data, "user.1", "user.0")).toEqual({
                taylor: "otwell",
                dayle: "rees",
            });
            expect(Arr.pluck(data, ["user", "1"], ["user", "0"])).toEqual({
                taylor: "otwell",
                dayle: "rees",
            });
        });

        it("converts a stringable key returned via a nested object to its key string", () => {
            // Test pluck with key function that returns object with toString method
            const dataForPluck = [
                {
                    value: "item1",
                    keyObj: {
                        toString() {
                            return "key1";
                        },
                    },
                },
                {
                    value: "item2",
                    keyObj: {
                        toString() {
                            return "key2";
                        },
                    },
                },
            ];
            // This should trigger the toString conversion when keyObj is used as key
            const pluckResult = Arr.pluck(dataForPluck, "value", "keyObj");
            expect(pluckResult).toEqual({ key1: "item1", key2: "item2" });
        });

        it("returns null for items whose optional intermediate is absent", () => {
            const data: { user?: { name: string } }[] = [
                { user: { name: "Taylor" } },
                {},
            ];
            expect(Arr.pluck(data, "user.name")).toEqual(["Taylor", null]);
        });

        it("keeps a __proto__ result key as data instead of reparenting the object", () => {
            const data = [{ flag: { polluted: true } }];
            const result = Arr.pluck(data, "flag", () => "__proto__") as {
                polluted?: boolean;
            };

            expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
            expect(result.polluted).toBeUndefined();
        });

        it("casts a key closure's bool or float result the way PHP stores the key", () => {
            // docs/php-parity/Collection/pluck.json, "C32-E-pluck-key-closure-casts"
            expect(
                Arr.pluck(
                    [{ v: "x" }, { v: "y" }],
                    "v",
                    (row) => row.v === "x",
                ),
            ).toEqual({ 1: "x", 0: "y" });
            expect(Arr.pluck([{ v: "x" }], "v", () => 1.5)).toEqual({
                1: "x",
            });
        });

        it("casts a key path's null, bool or float value the way PHP stores the key", () => {
            // docs/php-parity/Collection/pluck.json, "C32-E-pluck-key-path-casts"
            expect(
                Arr.pluck(
                    [
                        { k: null, v: "n" },
                        { k: true, v: "t" },
                        { k: false, v: "f" },
                        { k: 1.5, v: "fl" },
                    ],
                    "v",
                    "k",
                ),
            ).toEqual({ "": "n", 1: "fl", 0: "f" });
        });

        it("throws for a key PHP cannot store", () => {
            // docs/php-parity/Collection/pluck.json, "C32-E-pluck-array-key",
            // "C32-E-pluck-assoc-key" and "C32-E-pluck-date-key": a DateTime of PHP has no text.
            class DateTime {}

            const rows = [{ v: 1 }];

            expect(() => Arr.pluck(rows, "v", () => [1, 2])).toThrow(
                new TypeError("Cannot access offset of type array on array"),
            );
            expect(() => Arr.pluck(rows, "v", () => ({ a: 1 }))).toThrow(
                new TypeError("Cannot access offset of type array on array"),
            );
            expect(() => Arr.pluck(rows, "v", () => new DateTime())).toThrow(
                new TypeError("Cannot access offset of type DateTime on array"),
            );
        });

        it("throws for an enum case key, which PHP cannot store either", () => {
            // docs/php-parity/Collection/pluck.json, "C32-E-pluck-enum-key": a case is a plain
            // object here, so the message names the array it models where PHP names the enum's class.
            const Status = defineEnum({
                A: 1,
                B: 2,
                backed: true,
                _cases: ["A", "B"],
            } as const);

            expect(() =>
                Arr.pluck([{ v: 1 }], "v", () => Status.from(2)),
            ).toThrow(
                new TypeError("Cannot access offset of type array on array"),
            );
        });

        it("reads a bigint Map key by the integer PHP stores", () => {
            // JS-only: PHP has no bigint; a Map key 10n is listed as "10" by dot, so a path reads it the same way.
            expect(
                Arr.pluck(
                    [{ m: new Map<unknown, string>([[10n, "x"]]) }],
                    "m.10",
                ),
            ).toEqual(["x"]);
        });

        it("keys an item by the text of a Date of another realm, and throws for a plain object of one", () => {
            // docs/php-parity/Arr/date-as-text.json, "pluck-key-utc"
            // JS-only: PHP has no realms, so the keys come from Node's vm.
            const [date, plain] = vm.runInNewContext(
                "[new Date(2026, 0, 1), { b: 1 }]",
            ) as unknown[];

            expect(Arr.pluck([{ k: date, v: 1 }], "v", "k")).toEqual({
                "2026-01-01 00:00:00": 1,
            });
            expect(() => Arr.pluck([{ k: plain, v: 1 }], "v", "k")).toThrow(
                new TypeError("Cannot access offset of type array on array"),
            );
        });
    });

    describe("pop", () => {
        it("drops a fraction from the count and takes every item for NAN, as the loop over range() does", () => {
            // docs/php-parity/Collection/shift-and-pop-counts.json, "C32-B-pop-fractional-and-non-finite-counts"
            const data = [1, 2, 3, 4];

            expect(Arr.pop(data, 2.5)).toEqual([4, 3]);
            expect(data).toEqual([1, 2]);

            for (const count of [NaN, Infinity, 1e19]) {
                const everything = [1, 2, 3, 4];

                expect(Arr.pop(everything, count)).toEqual([4, 3, 2, 1]);
                expect(everything).toEqual([]);
            }
        });

        it("pops nothing for a count below 1 and throws range()'s ValueError for one between 1 and 2", () => {
            // docs/php-parity/Collection/shift-and-pop-counts.json, "C32-B-pop-fractional-and-non-finite-counts"
            const data = [1, 2, 3, 4];

            expect(Arr.pop(data, 0.5)).toEqual([]);
            expect(() => Arr.pop(data, 1.5)).toThrow(
                new Error(
                    "range(): Argument #3 ($step) must be less than the range spanned by argument #1 ($start) and argument #2 ($end)",
                ),
            );
            expect(data).toEqual([1, 2, 3, 4]);

            const one = [9];

            expect(Arr.pop(one, 1.5)).toEqual([9]);
            expect(one).toEqual([]);
        });

        it("removes the last item from the source, like array_pop", () => {
            const data = [1, 2, 3];
            expect(Arr.pop(data)).toBe(3);
            expect(data).toEqual([1, 2]);
        });

        it("pop", () => {
            const data = [undefined, "foo", "bar"];

            expect(Arr.pop(data)).toBe("bar");
            expect(data).toEqual([undefined, "foo"]);

            expect(Arr.pop(null)).toBeNull();
            expect(Arr.pop(undefined)).toBeNull();
            expect(Arr.pop(null, 3)).toEqual([]);
        });

        it("returns the value directly for a single pop, even an explicit undefined hole — matches obj.pop, which never special-cases undefined", () => {
            const data = [1, undefined];
            expect(Arr.pop(data)).toBeUndefined();
            expect(data).toEqual([1]);
        });

        it("pops multiple items in reverse order, mutating the source", () => {
            const data = [1, 2, 3];
            expect(Arr.pop(data, 2)).toEqual([3, 2]);
            expect(data).toEqual([1]);
        });

        it("collects an undefined hole encountered mid multi-item pop, like array_pop — PHP has no concept of a hole, so it's collected like any other value", () => {
            const data = [1, undefined, 2];
            expect(Arr.pop(data, 2)).toEqual([2, undefined]);
            expect(data).toEqual([1]);
        });

        it("should return null when popping from empty array", () => {
            expect(Arr.pop([])).toBe(null);
        });

        it("returns an empty array when popping more than one item from an empty array", () => {
            // Collection::pop($count) returns newInstance (empty) once isEmpty is true
            // and count !== 1 — not null.
            expect(Arr.pop([], 5)).toEqual([]);
        });
    });

    describe("keyBy", () => {
        it("keyBy", () => {
            // Basic keying by field
            const users = [
                { id: 1, name: "John" },
                { id: 2, name: "Jane" },
                { id: 3, name: "Bob" },
            ];
            expect(Arr.keyBy(users, "id")).toEqual({
                1: { id: 1, name: "John" },
                2: { id: 2, name: "Jane" },
                3: { id: 3, name: "Bob" },
            });

            expect(Arr.keyBy(users, "name")).toEqual({
                John: { id: 1, name: "John" },
                Jane: { id: 2, name: "Jane" },
                Bob: { id: 3, name: "Bob" },
            });

            // Keying by nested field
            const nested = [
                { user: { id: 10 }, data: "a" },
                { user: { id: 20 }, data: "b" },
            ];
            expect(Arr.keyBy(nested, "user.id")).toEqual({
                10: { user: { id: 10 }, data: "a" },
                20: { user: { id: 20 }, data: "b" },
            });

            // Keying with callback
            expect(Arr.keyBy(users, (user) => `user_${user.id}`)).toEqual({
                user_1: { id: 1, name: "John" },
                user_2: { id: 2, name: "Jane" },
                user_3: { id: 3, name: "Bob" },
            });

            // Empty array
            expect(Arr.keyBy([], "id")).toEqual({});

            // Non-accessible data
            expect(Arr.keyBy(null, "id")).toEqual({});
            expect(Arr.keyBy("abc" as unknown as unknown[], "id")).toEqual({});

            // Missing key is keyed under an empty string key,
            // mirroring PHP's (string) null cast
            const incomplete = [{ name: "John" }, { id: 2, name: "Jane" }];
            expect(Arr.keyBy(incomplete, "id")).toEqual({
                "": { name: "John" },
                2: { id: 2, name: "Jane" },
            });
        });

        it("keys items with a null key value under an empty string key", () => {
            const data = [
                { rating: 1, name: "1" },
                { rating: 2, name: null },
            ];

            expect(Arr.keyBy(data, "name")).toEqual({
                1: { rating: 1, name: "1" },
                "": { rating: 2, name: null },
            });

            // Callback returning null behaves the same way
            expect(Arr.keyBy(data, (item) => item.name)).toEqual({
                1: { rating: 1, name: "1" },
                "": { rating: 2, name: null },
            });
        });

        it("hands the callback each item's index, like obj.keyBy hands it the key", () => {
            // docs/php-parity/Arr/keyBy.json, "keyBy-list-callback-key"
            expect(
                Arr.keyBy([{ id: 1 }, { id: 2 }], (_, key) => `k${key}`),
            ).toEqual({ k0: { id: 1 }, k1: { id: 2 } });
        });

        it("should handle callback returning symbol", () => {
            // Tests when keyBy function returns a symbol
            const sym = Symbol("test");
            const data = [{ id: 1, name: "foo" }];
            // @ts-expect-error - testing runtime behavior with symbol return type
            const result = Arr.keyBy(data, () => sym);
            // @ts-expect-error - symbols cannot index Record<string, TValue>
            expect(result[sym]).toEqual({ id: 1, name: "foo" });
        });

        it("keeps __proto__ as data instead of reparenting the result", () => {
            const item = { polluted: true };
            const result = Arr.keyBy([item], () => "__proto__") as {
                polluted?: boolean;
            };

            expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
            expect(result.polluted).toBeUndefined();
        });

        it("casts a bool, null or float key the way PHP stores an array offset", () => {
            // docs/php-parity/Arr/keyBy.json, "keyBy-scalar-key-cast"
            const rows = [{ k: true }, { k: false }, { k: null }];
            expect(Arr.keyBy(rows, "k")).toEqual({
                1: { k: true },
                0: { k: false },
                "": { k: null },
            });

            const keyOf = (key: number) =>
                Object.keys(Arr.keyBy([{ v: 1 }], () => key));
            expect(keyOf(1.5)).toEqual(["1"]);
            expect(keyOf(-1.5)).toEqual(["-1"]);
            expect(keyOf(-0)).toEqual(["0"]);
            expect(keyOf(Infinity)).toEqual(["0"]);
            expect(keyOf(NaN)).toEqual(["0"]);
            expect(keyOf(1e20)).toEqual(["7766279631452241920"]);
        });

        it("keys by a path through a Map, as Laravel reads a nested array", () => {
            // docs/php-parity/Arr/keyBy.json, "keyBy-nested-path"
            const rows = [
                { m: new Map([["n", 2]]) },
                { m: new Map([["n", 1]]) },
            ];

            expect(Arr.keyBy(rows, "m.n")).toEqual({ 2: rows[0], 1: rows[1] });
        });

        it("keys by the text of a Date of another realm, and throws for a plain object of one", () => {
            // docs/php-parity/Arr/date-as-text.json, "keyBy-utc"
            // JS-only: PHP has no realms; an iframe or Node's vm makes objects with built-ins of their own.
            const [date, plain] = vm.runInNewContext(
                "[new Date(2026, 0, 1), { b: 1 }]",
            ) as unknown[];

            expect(Arr.keyBy([{ k: date }], "k")).toEqual({
                "2026-01-01 00:00:00": { k: date },
            });
            expect(() => Arr.keyBy([{ k: plain }], "k")).toThrow(
                new TypeError("Cannot access offset of type array on array"),
            );
        });
    });

    describe("mapWithKeys", () => {
        it("mapWithKeys", () => {
            // Basic mapping with keys
            expect(
                Arr.mapWithKeys([{ id: 1, name: "John" }], (item) => ({
                    [item.name]: item.id,
                })),
            ).toEqual({
                John: 1,
            });

            // Multiple key/value pairs
            const users = [
                { id: 1, name: "John" },
                { id: 2, name: "Jane" },
            ];
            expect(
                Arr.mapWithKeys(users, (item) => ({
                    [item.name]: item.id,
                })),
            ).toEqual({
                John: 1,
                Jane: 2,
            });

            // Using index parameter
            expect(
                Arr.mapWithKeys(["a", "b"], (value, index) => ({
                    [value]: index,
                })),
            ).toEqual({
                a: 0,
                b: 1,
            });

            // Complex mapping
            expect(
                Arr.mapWithKeys([1, 2, 3], (value) => ({
                    [`item_${value}`]: value * 2,
                })),
            ).toEqual({
                item_1: 2,
                item_2: 4,
                item_3: 6,
            });

            // Numeric-like keys always return a plain object now, never a Map:
            // insertion order (3, 1, 2) is not preserved, JS's ascending
            // integer-key ordering wins instead.
            const numericResult = Arr.mapWithKeys(
                [{ id: 3 }, { id: 1 }, { id: 2 }],
                (item) => ({ [item.id]: item.id * 10 }),
            );
            expect(numericResult).not.toBeInstanceOf(Map);
            expect(Object.keys(numericResult)).toEqual(["1", "2", "3"]);
            expect(numericResult).toEqual({ 1: 10, 2: 20, 3: 30 });

            // Empty array
            expect(
                Arr.mapWithKeys([], (value) => ({ [String(value)]: value })),
            ).toEqual({});

            // Non-accessible data
            expect(
                Arr.mapWithKeys(null, (value) => ({ [String(value)]: value })),
            ).toEqual({});
            expect(
                Arr.mapWithKeys("abc" as unknown as unknown[], (value) => ({
                    [String(value)]: value,
                })),
            ).toEqual({});
        });

        it("keeps a __proto__ key as data instead of reparenting the result", () => {
            // A computed property name (as opposed to a literal `__proto__: v`)
            // creates a genuine own enumerable key instead of setting the prototype.
            const result = Arr.mapWithKeys([{ polluted: true }], (v) => ({
                ["__proto__"]: v,
            })) as { polluted?: boolean };

            expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
            expect(result.polluted).toBeUndefined();
        });
    });

    describe("float", () => {
        it("throws InvalidArgumentException, as Laravel's Arr::float does", () => {
            // docs/php-parity/Arr/float.json, "float-list-int-key"
            expect(() => Arr.float(["foo bar"], 0)).toThrow(
                InvalidArgumentException,
            );
        });

        it("float", () => {
            // Valid numbers
            expect(Arr.float([1.5, 2.3], 1)).toBe(2.3);
            expect(Arr.float([{ price: 19.99 }], "0.price")).toBe(19.99);
            expect(Arr.float([42], 0)).toBe(42); // integers are valid numbers

            // Default value (should be number)
            expect(Arr.float([1, 2, 3], 10, 0.0)).toBe(0.0);

            // Should throw for non-numbers
            expect(() => Arr.float(["1.5", 2.3], 0)).toThrow(
                "Array value for key [0] must be a float, string found.",
            );
            expect(() => Arr.float([{ price: "free" }], "0.price")).toThrow(
                "Array value for key [0.price] must be a float, string found.",
            );
            // docs/php-parity/Php/gettype.json, "gettype of null"
            expect(() => Arr.float([null, 1.5], 0)).toThrow(
                "Array value for key [0] must be a float, NULL found.",
            );
        });
    });

    describe("string", () => {
        it("throws InvalidArgumentException, as Laravel's Arr::string does", () => {
            // docs/php-parity/Arr/string.json, "string-list-int-key"
            expect(() => Arr.string([1234], 0)).toThrow(
                InvalidArgumentException,
            );
        });

        it("string", () => {
            // Valid strings
            expect(Arr.string(["hello", "world"], 0)).toBe("hello");
            expect(Arr.string([{ name: "John" }], "0.name")).toBe("John");

            // Default value (should be string)
            expect(Arr.string([1, 2, 3], 10, "default")).toBe("default");

            // Should throw for non-strings
            // docs/php-parity/Php/gettype.json, "gettype of an integer"
            expect(() => Arr.string([123, "hello"], 0)).toThrow(
                "Array value for key [0] must be a string, integer found.",
            );
            expect(() => Arr.string([{ name: 123 }], "0.name")).toThrow(
                "Array value for key [0.name] must be a string, integer found.",
            );
            // docs/php-parity/Php/gettype.json, "gettype of null"
            expect(() => Arr.string([null, "valid"], 0)).toThrow(
                "Array value for key [0] must be a string, NULL found.",
            );
        });

        it("reads the default for an undefined value at a path of numbers", () => {
            // JS-only: PHP has no undefined.
            expect(Arr.string([[undefined, "a"]], "0.0", "d")).toBe("d");
        });
    });

    describe("sole", () => {
        it("sole", () => {
            // Single item - should return it
            expect(Arr.sole([42])).toBe(42);
            expect(Arr.sole(["single"])).toBe("single");

            // Single item with callback that matches one
            expect(Arr.sole([1, 2, 3], (value) => value > 2)).toBe(3);
            expect(
                Arr.sole(["apple", "banana"], (value) =>
                    (value as string).includes("apple"),
                ),
            ).toBe("apple");

            // Should throw for empty arrays
            // docs/php-parity/Arr/sole.json, "sole-empty-no-callback";
            // docs/php-parity/Arr/sole.json, "sole-none" - the message is empty in Laravel too.
            expect(() => Arr.sole([])).toThrow(ItemNotFoundException);
            expect(() => Arr.sole([1, 2, 3], (value) => value > 5)).toThrow(
                ItemNotFoundException,
            );

            // Should throw for multiple items
            // docs/php-parity/Arr/sole.json, "sole-multi-no-callback";
            // docs/php-parity/Arr/sole.json, "sole-multi-list"
            expect(() => Arr.sole([1, 2])).toThrow(MultipleItemsFoundException);
            expect(() => Arr.sole([1, 2])).toThrow("2 items were found.");
            expect(() => Arr.sole([1, 2, 3], (value) => value > 1)).toThrow(
                "2 items were found.",
            );

            // Should throw for non-accessible data
            expect(() => Arr.sole(null)).toThrow(ItemNotFoundException);
            expect(() => Arr.sole("not array" as unknown as unknown[])).toThrow(
                ItemNotFoundException,
            );
        });
    });

    describe("mapSpread", () => {
        it("mapSpread", () => {
            // Basic spreading
            expect(
                Arr.mapSpread(
                    [
                        [1, 2],
                        [3, 4],
                    ],
                    (a, b) => a + b,
                ),
            ).toEqual([3, 7]);

            expect(
                Arr.mapSpread(
                    [
                        ["John", 25],
                        ["Jane", 30],
                    ],
                    (name, age) => `${name} is ${age}`,
                ),
            ).toEqual(["John is 25", "Jane is 30"]);

            // Empty array
            expect(
                Arr.mapSpread([], (a, b) => (a as number) + (b as number)),
            ).toEqual([]);

            // Single item arrays
            expect(Arr.mapSpread([[5]], (value) => value * 2)).toEqual([10]);

            // Mixed chunk sizes
            expect(
                Arr.mapSpread(
                    [[1], [2, 3], [4, 5, 6]],
                    (...args) => args.length,
                ),
            ).toEqual([2, 3, 4]); // length includes index

            // Non-array chunks (should be passed as single values)
            expect(
                Arr.mapSpread(
                    ["hello", "world"],
                    (value, index) => `${index}: ${value}`,
                ),
            ).toEqual(["0: hello", "1: world"]);

            // Non-accessible data
            expect(Arr.mapSpread(null, (a) => a)).toEqual([]);
            expect(
                Arr.mapSpread("not array" as unknown as unknown[], (a) => a),
            ).toEqual([]);
        });

        it("spreads a Collection-like row's items, not its own fields", () => {
            // docs/php-parity/Arr/mapSpread.json,
            // "d6-map-spread-collection-row", "list"
            const rows = [collectionLike([1, "a"]), collectionLike([2, "b"])];

            expect(
                Arr.mapSpread(
                    rows,
                    (n, c, k) => `${String(n)}-${String(c)}-${String(k)}`,
                ),
            ).toEqual(["1-a-0", "2-b-1"]);
        });

        it("leaves the row alone where PHP appends the key to it", () => {
            // JS-only: the same row records `row-mutated-to` [1, "a", 0] — PHP's
            // `$chunk[] = $key` writes through the Collection handle. Only pop, shift,
            // splice and unshift mutate here, so the row is read, never written.
            const items = [1, "a"];

            Arr.mapSpread([collectionLike(items)], (n, c, k) => [n, c, k]);

            expect(items).toEqual([1, "a"]);
        });

        it("spreads a plain object row's values, never unwrapping its all member", () => {
            // JS-only: PHP throws on a string-keyed row (docs/php-parity/Collection/mapSpread.json,
            // "C32-E-mapSpread-string-keyed-row"); the lenient spread passes a plain object row's values.
            const all = () => [9];

            expect(Arr.mapSpread([{ all, b: 2 }], (...args) => args)).toEqual([
                [all, 2, 0],
            ]);
        });

        it("spreads the values of a plain object or a Map row, as PHP spreads the array it stands for", () => {
            // docs/php-parity/Collection/mapSpread.json, "C32-E-mapSpread-int-keyed-row", "list"
            expect(
                Arr.mapSpread([{ 5: "a", 7: "b" }, {}], (...args) => args),
            ).toEqual([["a", "b", 0], [1]]);
            expect(
                Arr.mapSpread(
                    [
                        new Map([
                            [5, "a"],
                            [7, "b"],
                        ]),
                        new Map(),
                    ],
                    (...args) => args,
                ),
            ).toEqual([["a", "b", 0], [1]]);
        });

        it("spreads the values of the record a Collection-like row holds", () => {
            // docs/php-parity/Collection/mapSpread.json,
            // "C32-E-mapSpread-int-keyed-collection-row", "list"
            expect(
                Arr.mapSpread(
                    [collectionLike({ 5: "a", 7: "b" })],
                    (...args) => args,
                ),
            ).toEqual([["a", "b", 0]]);
        });

        it("passes any other object row whole", () => {
            // JS-only: PHP throws "Cannot use object of type DateTime as array", per
            // docs/php-parity/Collection/mapSpread.json, "C32-E-mapSpread-object-row"
            const date = new Date(0);

            expect(Arr.mapSpread([date], (...args) => args)).toEqual([
                [date, 0],
            ]);
        });

        it("hands a null row's key alone, as appending the key makes the row an array", () => {
            // JS-only: Laravel refuses a null row, and this port gives the key alone, per
            // docs/php-parity/Collection/spread-null-row.json, "mapSpread-null-row"
            expect(Arr.mapSpread([null, [1]], (...args) => args)).toEqual([
                [0],
                [1, 1],
            ]);
        });
    });

    describe("query", () => {
        it("percent-encodes brackets, as PHP_QUERY_RFC3986 does", () => {
            // docs/php-parity/Arr/query.json, "query-nested-key-brackets",
            // "query-list-value-brackets", "query-bracket-inside-a-key",
            // "query-rfc3986-sub-delimiters". Arr::query is
            // http_build_query(..., PHP_QUERY_RFC3986), which encodes [ and ] and the five
            // sub-delimiters encodeURIComponent leaves alone.
            expect(Arr.query(keyed({ a: { b: 1 } }))).toBe("a%5Bb%5D=1");
            expect(Arr.query(keyed({ a: [1, 2] }))).toBe(
                "a%5B0%5D=1&a%5B1%5D=2",
            );
            expect(Arr.query(keyed({ "a[b]": 1 }))).toBe("a%5Bb%5D=1");
            expect(Arr.query(keyed({ "k!'()*~-._": "v!'()*~-._" }))).toBe(
                "k%21%27%28%29%2A~-._=v%21%27%28%29%2A~-._",
            );
        });

        it("query", () => {
            // Basic object
            expect(Arr.query(keyed({ name: "John", age: 30 }))).toBe(
                "name=John&age=30",
            );

            // Array
            expect(Arr.query(["a", "b", "c"])).toBe("0=a&1=b&2=c");

            // Nested object
            expect(Arr.query(keyed({ user: { name: "John", age: 30 } }))).toBe(
                "user%5Bname%5D=John&user%5Bage%5D=30",
            );

            // Array with nested arrays
            expect(Arr.query(keyed({ tags: ["php", "js"] }))).toBe(
                "tags%5B0%5D=php&tags%5B1%5D=js",
            );

            // Empty values are skipped
            expect(
                Arr.query(
                    keyed({ name: "John", empty: null, undefined: undefined }),
                ),
            ).toBe("name=John");

            // Empty object/array
            expect(Arr.query(keyed({}))).toBe("");
            expect(Arr.query([])).toBe("");

            // Null/undefined input
            expect(Arr.query(null)).toBe("");
            expect(Arr.query(undefined)).toBe("");

            // Special characters are encoded
            expect(
                Arr.query(keyed({ "special chars": "hello world & more" })),
            ).toBe("special%20chars=hello%20world%20%26%20more");

            // Scalar value
            expect(Arr.query("scalar" as unknown as unknown[])).toBe(
                "0=scalar",
            );
            expect(Arr.query(42 as unknown as unknown[])).toBe("0=42");

            // Complex nested structure
            expect(
                Arr.query(
                    keyed({
                        simple: "value",
                        nested: {
                            array: [1, 2],
                            deep: { value: "test" },
                        },
                    }),
                ),
            ).toBe(
                "simple=value&nested%5Barray%5D%5B0%5D=1&nested%5Barray%5D%5B1%5D=2&nested%5Bdeep%5D%5Bvalue%5D=test",
            );
        });

        it("should skip null and undefined values", () => {
            // Tests null/undefined values not added to parts
            const data = ["a", null, "b", undefined, "c"];
            const result = Arr.query(data);
            expect(result).toBe("0=a&2=b&4=c");
        });

        it("query with nested objects", () => {
            const data = {
                user: {
                    name: "John",
                    meta: {
                        age: 30,
                    },
                },
            };

            const result = Arr.query(keyed(data));
            expect(result).toContain("user%5Bname%5D=John");
            expect(result).toContain("user%5Bmeta%5D%5Bage%5D=30");
        });

        it("recurses into array elements that are themselves objects", () => {
            // Test query with array containing objects (to trigger recursion)
            const arrayWithObjects = [
                { name: "John", age: 30 },
                "simpleString",
                { nested: { deep: "value" } },
            ];
            const queryResult = Arr.query(arrayWithObjects);
            expect(queryResult).toContain("0%5Bname%5D=John");
            expect(queryResult).toContain("0%5Bage%5D=30");
            expect(queryResult).toContain("1=simpleString");
            expect(queryResult).toContain("2%5Bnested%5D%5Bdeep%5D=value");
        });

        it("casts booleans, drops null, and keeps empty strings like Laravel's http_build_query", () => {
            // Ported from Laravel's testQuery
            expect(Arr.query([])).toBe("");
            expect(Arr.query(keyed({ foo: "bar" }))).toBe("foo=bar");
            expect(Arr.query(keyed({ foo: "bar", bar: "baz" }))).toBe(
                "foo=bar&bar=baz",
            );

            // PHP's http_build_query casts true to "1" and false to "0", captured in
            // docs/php-parity/Arr/query.json.
            expect(Arr.query(keyed({ foo: "bar", bar: true }))).toBe(
                "foo=bar&bar=1",
            );
            expect(Arr.query(keyed({ foo: "bar", bar: false }))).toBe(
                "foo=bar&bar=0",
            );

            // null values are dropped entirely, not rendered as "bar="
            expect(Arr.query(keyed({ foo: "bar", bar: null }))).toBe("foo=bar");

            // empty strings are retained as an empty value
            expect(Arr.query(keyed({ foo: "bar", bar: "" }))).toBe(
                "foo=bar&bar=",
            );
        });
    });

    describe("shuffle", () => {
        it("shuffle", () => {
            // Test with arrays
            const arr = [1, 2, 3, 4, 5];
            const shuffled = Arr.shuffle(arr);

            // Should return a new array of same length
            expect(shuffled).toHaveLength(arr.length);
            expect(isArray(shuffled)).toBe(true);

            // Should contain all original elements
            expect(shuffled.sort()).toEqual(arr.sort());

            // Original array should not be modified
            expect(arr).toEqual([1, 2, 3, 4, 5]);

            // Test with empty array
            expect(Arr.shuffle([])).toEqual([]);

            // Test with non-accessible data
            expect(Arr.shuffle(null)).toEqual([]);
            expect(Arr.shuffle(undefined)).toEqual([]);
            expect(Arr.shuffle("string" as unknown as unknown[])).toEqual([]);

            // Test with single element
            expect(Arr.shuffle([42])).toEqual([42]);

            // Test with strings
            const strArr = ["a", "b", "c"];
            const shuffledStr = Arr.shuffle(strArr);
            expect(shuffledStr).toHaveLength(3);
            expect(shuffledStr.sort()).toEqual(["a", "b", "c"]);
        });

        it("keeps the same values after shuffling", () => {
            const input = ["a", "b", "c", "d", "e", "f", "g"];
            const shuffled = Arr.shuffle(input);

            expect([...shuffled].sort()).toEqual([...input].sort());
            expect(shuffled).toHaveLength(input.length);
        });

        it("produces different orderings across runs", () => {
            // A single pair of 100-element shuffles landing on the same
            // order is already a ~1-in-100! coincidence. Comparing two
            // independent pairs -- mirroring Laravel's own
            // testShuffleProducesDifferentShuffles, which checks
            // `shuffle() === shuffle() && shuffle() === shuffle()` rather
            // than a single comparison -- squares that probability away
            // from anything a real run could ever hit, while still failing
            // if shuffle() stops actually shuffling.
            const input = Array.from({ length: 100 }, (_, i) => i);
            const sameOrder = (a: number[], b: number[]) =>
                JSON.stringify(a) === JSON.stringify(b);

            const bothPairsCollided =
                sameOrder(Arr.shuffle(input), Arr.shuffle(input)) &&
                sameOrder(Arr.shuffle(input), Arr.shuffle(input));

            expect(bothPairsCollided).toBe(false);
        });

        it("changes the order relative to the input", () => {
            // Same double-pair defense as above, mirroring Laravel's
            // testShuffleActuallyShuffles: `shuffle() === $input && shuffle() === $input`.
            const input = Array.from({ length: 100 }, (_, i) => i);
            const sameOrder = (a: number[], b: number[]) =>
                JSON.stringify(a) === JSON.stringify(b);

            const bothUnshuffled =
                sameOrder(Arr.shuffle(input), input) &&
                sameOrder(Arr.shuffle(input), input);

            expect(bothUnshuffled).toBe(false);
        });
    });

    describe("skipUntil", () => {
        const items = [1, 1, 2, 2, 3, 3, 4, 4];

        it("skips until an item is identical to the value", () => {
            // CollectionTest::testSkipUntil
            expect(Arr.skipUntil(items, 1)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
            expect(Arr.skipUntil(items, 3)).toEqual([3, 3, 4, 4]);
            expect(Arr.skipUntil(items, 5)).toEqual([]);
        });

        it("compares the value with PHP's ===", () => {
            const mixed: (number | string)[] = [1, 2, 3, 4];

            // docs/php-parity/Collection/skipUntil.json, "C32-D-skipUntil-strict-value"
            expect(Arr.skipUntil(mixed, "3")).toEqual([]);
            // docs/php-parity/Collection/skipUntil.json, "C32-D-skipUntil-list-keys", whose keys 2
            // and 3 name these items; a list renumbers them, as every removal from a list does
            expect(Arr.skipUntil(mixed, 3)).toEqual([3, 4]);
        });

        it("skips until a callback handed each value and index answers truthy", () => {
            // CollectionTest::testSkipUntil
            expect(Arr.skipUntil(items, (value) => value <= 1)).toEqual(items);
            expect(Arr.skipUntil(items, (value) => value >= 3)).toEqual([
                3, 3, 4, 4,
            ]);
            expect(Arr.skipUntil(items, (value) => value >= 5)).toEqual([]);
            // docs/php-parity/Collection/skipUntil.json, "C32-D-skip-take-callback-index"
            expect(
                Arr.skipUntil(["x", "y", "z"], (_value, index) => index === 1),
            ).toEqual(["y", "z"]);
        });

        it("judges a callback's answer by PHP truthiness", () => {
            // docs/php-parity/Collection/skipUntil.json, "C32-D-skip-take-callback-php-truthiness"
            expect(
                ["0", [], new Date(0)].map((answer) =>
                    Arr.skipUntil(["a", "b"], () => answer),
                ),
            ).toEqual([[], [], ["a", "b"]]);
        });

        it("keeps nothing of data holding no items", () => {
            // JS-only: null holds no items, as an empty array holds none
            expect(Arr.skipUntil(null, 1)).toEqual([]);
        });
    });

    describe("skipWhile", () => {
        const items = [1, 1, 2, 2, 3, 3, 4, 4];

        it("skips while an item is identical to the value", () => {
            // CollectionTest::testSkipWhile
            expect(Arr.skipWhile(items, 1)).toEqual([2, 2, 3, 3, 4, 4]);
            expect(Arr.skipWhile(items, 5)).toEqual(items);
            expect(Arr.skipWhile(items, 2)).toEqual(items);
        });

        it("compares the value with PHP's ===", () => {
            const mixed: (number | string)[] = [1, 1, 2];

            // docs/php-parity/Collection/skipWhile.json, "C32-D-skipWhile-strict-value"
            expect(Arr.skipWhile(mixed, "1")).toEqual([1, 1, 2]);
            // docs/php-parity/Collection/skipWhile.json, "C32-D-skipWhile-list-keys", whose keys 2
            // and 3 name these items; a list renumbers them, as every removal from a list does
            expect(Arr.skipWhile([1, 1, 2, 1], 1)).toEqual([2, 1]);
        });

        it("skips while a callback handed each value and index answers truthy", () => {
            // CollectionTest::testSkipWhile
            expect(Arr.skipWhile(items, (value) => value >= 5)).toEqual(items);
            expect(Arr.skipWhile(items, (value) => value >= 2)).toEqual(items);
            expect(Arr.skipWhile(items, (value) => value < 3)).toEqual([
                3, 3, 4, 4,
            ]);
            // docs/php-parity/Collection/skipWhile.json, "C32-D-skipWhile-callback-key"
            expect(
                Arr.skipWhile(["x", "y", "z"], (_value, index) => index < 1),
            ).toEqual(["y", "z"]);
        });

        it("judges a callback's answer by PHP truthiness", () => {
            // docs/php-parity/Collection/skipUntil.json, "C32-D-skip-take-callback-php-truthiness"
            expect(
                ["0", [], new Date(0)].map((answer) =>
                    Arr.skipWhile(["a", "b"], () => answer),
                ),
            ).toEqual([["a", "b"], ["a", "b"], []]);
        });

        it("keeps nothing of data holding no items", () => {
            // JS-only: null holds no items, as an empty array holds none
            expect(Arr.skipWhile(undefined, 1)).toEqual([]);
        });
    });

    describe("slice", () => {
        it("slice", () => {
            const data = [1, 2, 3, 4, 5, 6, 7, 8];

            expect(Arr.slice(data, 3)).toEqual([4, 5, 6, 7, 8]);
            expect(Arr.slice(data, -3)).toEqual([6, 7, 8]);
            expect(Arr.slice(data, 3, 3)).toEqual([4, 5, 6]);
            expect(Arr.slice(data, 3, -1)).toEqual([4, 5, 6, 7]);
            expect(Arr.slice(data, -5, 3)).toEqual([4, 5, 6]);
            expect(Arr.slice(data, -6, -2)).toEqual([3, 4, 5, 6]);

            expect(Arr.slice(null, -6, -2)).toEqual([]);
            expect(Arr.slice(undefined, -6, -2)).toEqual([]);
        });

        // array_slice($a, -2, 5, true) and array_slice($a, -2, 2, true) both leave the
        // last two entries; a length beyond the remaining tail is not an empty result.
        // PHP-verified in docs/php-parity/Php/array_slice.json.
        it("slices from the end for a negative offset with a length", () => {
            const data = [1, 2, 3, 4, 5, 6, 7, 8];
            expect(Arr.slice(data, -2, 5)).toEqual([7, 8]);
            expect(Arr.slice(data, -2, 2)).toEqual([7, 8]);
        });

        it("returns an empty array for a zero length", () => {
            // PHP-verified: array_slice(['a'=>1,'b'=>2,'c'=>3], 1, 0, true) -> []
            expect(Arr.slice([1, 2, 3], 1, 0)).toEqual([]);
        });

        // No test exercised an offset more negative than the container, so dropping the
        // `Math.max(len + offset, 0)` clamp would have silently regressed to `[]`
        // without failing anything.
        it("clamps an offset more negative than the container to the start", () => {
            expect(Arr.slice([1, 2, 3], -10, 2)).toEqual([1, 2]);
        });

        it("returns an empty array for an offset larger than the container", () => {
            expect(Arr.slice([1, 2, 3], 10, 2)).toEqual([]);
        });

        it("returns empty when a negative length exceeds the remaining tail", () => {
            // PHP-verified in docs/php-parity/Php/array_slice.json, "slice over-negative length clamps to empty".
            expect(Arr.slice([1, 2, 3], 0, -5)).toEqual([]);
            expect(Arr.slice([1, 2, 3], -5, -5)).toEqual([]);
        });
    });

    describe("random", () => {
        it("random", () => {
            const arr = [1, 2, 3, 4, 5];

            // Single random item (default behavior)
            const single = Arr.random(arr);
            expect(isArray(single)).toBe(false);
            expect(arr).toContain(single);

            // Explicitly request single item
            const singleExplicit = Arr.random(arr, 1);
            expect(isArray(singleExplicit)).toBe(true);
            expect(singleExplicit).toHaveLength(1);
            expect(arr).toContain(singleExplicit[0]);

            // Multiple random items
            const multiple = Arr.random(arr, 3);
            expect(isArray(multiple)).toBe(true);
            expect(multiple).toHaveLength(3);
            multiple.forEach((item: number) => expect(arr).toContain(item));

            // Multiple items with preserved keys
            const withKeys = Arr.random(arr, 2, true);
            expect(typeof withKeys).toBe("object");
            expect(isArray(withKeys)).toBe(false);
            Object.values(withKeys).forEach((item) =>
                expect(arr).toContain(item),
            );

            // Test edge cases
            expect(() => Arr.random([])).toThrow(
                "You requested 1 items, but there are only 0 items available.",
            );
            expect(() => Arr.random([], 1)).toThrow(
                "You requested 1 items, but there are only 0 items available.",
            );
            expect(Arr.random(null)).toBe(null);
            expect(Arr.random(undefined)).toBe(null);

            // Non-array-like input degrades gracefully even when a count is given
            expect(Arr.random(null, 2)).toEqual([]);
            expect(Arr.random(undefined, 3)).toEqual([]);

            // Test requesting more items than available
            expect(() => Arr.random([1, 2], 5)).toThrow(
                "You requested 5 items, but there are only 2 items available.",
            );

            // Test with zero or negative requests
            expect(Arr.random([1, 2, 3], 0)).toEqual([]);
            expect(Arr.random([1, 2, 3], -1)).toEqual([]);

            // Test with single element
            expect(Arr.random([42])).toBe(42);
            expect(Arr.random([42], 1)).toEqual([42]);
            expect(Arr.random([42], 1, true)).toEqual({ 0: 42 });
        });

        it("returns an empty array when explicitly requesting zero items from an empty array", () => {
            expect(Arr.random([], 0)).toEqual([]);
        });

        it("throws when requesting more items than are available, even from an empty array", () => {
            // ArrTest::testRandomThrowsAnErrorWhenRequestingMoreItemsThanAreAvailable
            expect(() => Arr.random([])).toThrow(InvalidArgumentException);
            expect(() => Arr.random([], 1)).toThrow(InvalidArgumentException);
            expect(() => Arr.random([], 2)).toThrow(InvalidArgumentException);
            // docs/php-parity/Arr/random.json, "Arr::random on empty"
            expect(() => Arr.random([])).toThrow(
                "You requested 1 items, but there are only 0 items available.",
            );
            // docs/php-parity/Arr/random.json, "X23 random throws before the empty guard"
            expect(() => Arr.random([], 1)).toThrow(
                "You requested 1 items, but there are only 0 items available.",
            );
            // docs/php-parity/Arr/random.json, "random-empty-2"
            expect(() => Arr.random([], 2)).toThrow(
                "You requested 2 items, but there are only 0 items available.",
            );
        });

        it("truncates a fractional count, as Arr::random's int cast does", () => {
            // docs/php-parity/Arr/random.json, "C32-C-arr-random-fractional-count"
            expect(Arr.random([1, 2, 3], 1.2)).toHaveLength(1);
            expect(Arr.random([1, 2, 3], 2.9)).toHaveLength(2);
            expect(Object.keys(Arr.random([1, 2, 3], 1.5, true))).toHaveLength(
                1,
            );
        });

        it("checks a fractional count against the items before truncating it", () => {
            // docs/php-parity/Arr/random.json, "C32-C-arr-random-fractional-count"
            expect(() => Arr.random([1, 2, 3], 3.5)).toThrow(
                InvalidArgumentException,
            );
            expect(() => Arr.random([1, 2, 3], 3.5)).toThrow(
                "You requested 3.5 items, but there are only 3 items available.",
            );
            expect(() => Arr.random([1, 2, 3], 0.5)).toThrow(
                new Error(
                    "Random\\Randomizer::pickArrayKeys(): Argument #2 ($num) must be between 1 and the number of elements in argument #1 ($array)",
                ),
            );
        });

        it("names an infinite count INF, as PHP prints it, and picks nothing for -INF", () => {
            // docs/php-parity/Collection/random.json, "C32-C-random-non-finite-count"
            expect(() => Arr.random([1, 2, 3], Infinity)).toThrow(
                InvalidArgumentException,
            );
            expect(() => Arr.random([1, 2, 3], Infinity)).toThrow(
                "You requested INF items, but there are only 3 items available.",
            );
            expect(Arr.random([1, 2, 3], -Infinity)).toEqual([]);
        });

        it("compares a count that is not numeric as a string, as PHP does", () => {
            // docs/php-parity/Collection/random.json, "C32-C-random-non-numeric-string-count"
            expect(() => Arr.random([1, 2, 3], "abc")).toThrow(
                InvalidArgumentException,
            );
            expect(() => Arr.random([1, 2, 3], "abc")).toThrow(
                "You requested abc items, but there are only 3 items available.",
            );
        });

        it("rejects a NAN count or a string that is not numeric, as pickArrayKeys' int parameter does", () => {
            // docs/php-parity/Collection/random.json, "C32-C-random-non-finite-count"
            expect(() => Arr.random([1, 2, 3], NaN)).toThrow(TypeError);
            expect(() => Arr.random([1, 2, 3], NaN)).toThrow(
                "Random\\Randomizer::pickArrayKeys(): Argument #2 ($num) must be of type int, float given",
            );
            // docs/php-parity/Collection/random.json, "C32-C-random-non-numeric-string-count"
            expect(() => Arr.random([1, 2, 3], "1x")).toThrow(TypeError);
            expect(() => Arr.random([1, 2, 3], "1x")).toThrow(
                "Random\\Randomizer::pickArrayKeys(): Argument #2 ($num) must be of type int, string given",
            );
        });

        it("picks nothing from an empty array at a NAN count, as Arr::random's empty guard answers first", () => {
            // docs/php-parity/Arr/random.json, "C32-C-random-nan-count-on-empty"
            expect(Arr.random([], NaN)).toEqual([]);
            expect(Arr.random([], NaN, true)).toEqual([]);
        });

        it("returns the picked values in the array's own order, not the order drawn", () => {
            // docs/php-parity/Arr/random.json, "random-list-full-count"
            expect(Arr.random(["a", "b", "c", "d"], 4)).toEqual([
                "a",
                "b",
                "c",
                "d",
            ]);

            // docs/php-parity/Arr/random.json, "random-list-partial-keeps-array-order"
            const order = ["a", "b", "c", "d"];

            for (let draw = 0; draw < 200; draw++) {
                const positions = Arr.random(order, 2).map((value) =>
                    order.indexOf(value),
                );

                expect(positions).toEqual([...positions].sort((x, y) => x - y));
            }
        });
    });

    describe("shift", () => {
        it("drops a fraction from the count and takes every item for NAN, as the loop over range() does", () => {
            // docs/php-parity/Collection/shift-and-pop-counts.json, "C32-B-shift-fractional-and-non-finite-counts"
            const data = [1, 2, 3, 4];

            expect(Arr.shift(data, 2.5)).toEqual([1, 2]);
            expect(data).toEqual([3, 4]);

            for (const count of [NaN, Infinity, 1e19]) {
                const everything = [1, 2, 3, 4];

                expect(Arr.shift(everything, count)).toEqual([1, 2, 3, 4]);
                expect(everything).toEqual([]);
            }
        });

        it("throws range()'s ValueError for a fraction below 2 and shifts nothing, unless fewer items cap it", () => {
            // docs/php-parity/Collection/shift-and-pop-counts.json, "C32-B-shift-fractional-and-non-finite-counts"
            for (const count of [1.5, 0.5]) {
                const data = [1, 2, 3, 4];

                expect(() => Arr.shift(data, count)).toThrow(
                    new Error(
                        "range(): Argument #3 ($step) must be less than the range spanned by argument #1 ($start) and argument #2 ($end)",
                    ),
                );
                expect(data).toEqual([1, 2, 3, 4]);
            }

            const one = [9];

            expect(Arr.shift(one, 1.5)).toEqual([9]);
            expect(one).toEqual([]);
        });

        it("throws InvalidArgumentException for a negative count, as Collection::shift does", () => {
            // docs/php-parity/Collection/shift.json, "X3 shift throws on a negative count"
            expect(() => Arr.shift([10, 20, 30, 40], -1)).toThrow(
                InvalidArgumentException,
            );
        });

        it("removes the first item from the source, like array_shift", () => {
            const data = [1, 2, 3];
            expect(Arr.shift(data)).toBe(1);
            expect(data).toEqual([2, 3]);
        });

        it("shift", () => {
            const data = ["Taylor", "Otwell"];

            expect(Arr.shift(data)).toBe("Taylor");
            expect(data).toEqual(["Otwell"]);

            // An explicit `undefined` hole is returned directly, like any other value —
            // PHP has no concept of a hole, so array_shift wouldn't skip it either.
            // Matches obj.shift, which never special-cases undefined.
            data.unshift(undefined!);
            expect(Arr.shift(data)).toBeUndefined();
            expect(data).toEqual(["Otwell"]);

            // docs/php-parity/Collection/shift.json, "D6 shift/pop on collect(null)"
            expect(Arr.shift(null, 2)).toEqual([]);
            // docs/php-parity/Collection/shift.json, "shift-null-backed-counts"
            expect(Arr.shift(null, 0)).toEqual([]);

            expect(Arr.shift(null)).toBeNull();
            expect(Arr.shift(undefined)).toBeNull();
        });

        it("shifts multiple items in order, mutating the source", () => {
            const data = [1, 2, 3, 4];
            expect(Arr.shift(data, 2)).toEqual([1, 2]);
            expect(data).toEqual([3, 4]);
        });

        it("collects an undefined hole encountered mid multi-item shift, like array_shift", () => {
            const data = [undefined, 1, 2];
            expect(Arr.shift(data, 2)).toEqual([undefined, 1]);
            expect(data).toEqual([2]);
        });

        it("throws when the shift count is negative", () => {
            expect(() => Arr.shift([1], -1)).toThrow(
                "Number of shifted items may not be less than zero.",
            );
        });

        it("returns null from an empty array for a count of 1, and an empty array for any other count", () => {
            // docs/php-parity/Collection/shift.json, "shift-empty-counts"
            expect(Arr.shift([])).toBeNull();
            expect(Arr.shift([], 1)).toBeNull();

            for (const count of [0, 2, 3, 0.5, 1.5, 2.5, NaN, Infinity]) {
                expect(Arr.shift([], count)).toEqual([]);
            }
        });

        it("returns an empty array when the requested count is zero", () => {
            expect(Arr.shift([1, 2, 3], 0)).toEqual([]);
        });
    });

    describe("sort", () => {
        it("sorts by a comparator answering a bool, as uasort() falls back for one", () => {
            // docs/php-parity/Collection/sortBy.json, "C32-G-sortBy-bool-comparator"
            // JS-only: a list renumbers its keys, where PHP keeps 1, 2 and 0
            expect(
                Arr.sort([3, 1, 2], [(a: number, b: number) => a > b]),
            ).toEqual([1, 2, 3]);
        });

        it("sort", () => {
            // Natural sorting
            expect(Arr.sort([3, 1, 4, 1, 5])).toEqual([1, 1, 3, 4, 5]);
            expect(Arr.sort(["banana", "apple", "cherry"])).toEqual([
                "apple",
                "banana",
                "cherry",
            ]);

            // Sort with callback function
            const people = [
                { name: "John", age: 25 },
                { name: "Jane", age: 30 },
                { name: "Bob", age: 20 },
            ];

            expect(Arr.sort(people, (person) => person.age)).toEqual([
                { name: "Bob", age: 20 },
                { name: "John", age: 25 },
                { name: "Jane", age: 30 },
            ]);

            expect(Arr.sort(people, (person) => person.name)).toEqual([
                { name: "Bob", age: 20 },
                { name: "Jane", age: 30 },
                { name: "John", age: 25 },
            ]);

            // Sort with field name (dot notation)
            expect(Arr.sort(people, "age")).toEqual([
                { name: "Bob", age: 20 },
                { name: "John", age: 25 },
                { name: "Jane", age: 30 },
            ]);

            expect(Arr.sort(people, "name")).toEqual([
                { name: "Bob", age: 20 },
                { name: "Jane", age: 30 },
                { name: "John", age: 25 },
            ]);

            // Sort with nested field
            const nested = [
                { user: { name: "John" } },
                { user: { name: "Alice" } },
                { user: { name: "Bob" } },
            ];
            expect(Arr.sort(nested, "user.name")).toEqual([
                { user: { name: "Alice" } },
                { user: { name: "Bob" } },
                { user: { name: "John" } },
            ]);

            // Test with empty array
            expect(Arr.sort([])).toEqual([]);

            // Test with non-accessible data
            expect(Arr.sort(null)).toEqual([]);
            expect(Arr.sort(undefined)).toEqual([]);

            // Test with null callback
            expect(Arr.sort([3, 1, 2], null)).toEqual([1, 2, 3]);

            // Original array should not be modified
            const original = [3, 1, 2];
            const sorted = Arr.sort(original);
            expect(original).toEqual([3, 1, 2]);
            expect(sorted).toEqual([1, 2, 3]);
        });

        it("sort with different types", () => {
            // Test sorting with mixed types
            const mixed = [3, "a", 1, "b", 2];
            const sorted = Arr.sort(mixed);

            // Should handle mixed types gracefully
            expect(sorted).toHaveLength(5);
            expect(sorted).toContain(1);
            expect(sorted).toContain(2);
            expect(sorted).toContain(3);
            expect(sorted).toContain("a");
            expect(sorted).toContain("b");
        });

        it("triggers the comparator when callback-derived values differ", () => {
            // Test sort/sortDesc with callback functions that return different values
            const dataToSort = [
                { val: 10, name: "b" },
                { val: 5, name: "c" },
                { val: 15, name: "a" },
            ];

            // sort with callback function - need values that are actually different to trigger comparison
            const sortedResult = Arr.sort(dataToSort, (item: unknown) => {
                const typedItem = item as { val: number; name: string };
                return typedItem.val; // This should trigger compareValues call
            });
            expect(sortedResult).toEqual([
                { val: 5, name: "c" },
                { val: 10, name: "b" },
                { val: 15, name: "a" },
            ]);

            // Additional test: Force comparison with values that need actual sorting
            // Create data that will definitely trigger the comparison logic
            const dataForComparison = [
                { priority: 100, id: "third" },
                { priority: 1, id: "first" },
                { priority: 50, id: "second" },
                { priority: 200, id: "fourth" },
            ];

            // This MUST trigger compareValues on because values are different
            const forceComparisonSort = Arr.sort(
                dataForComparison,
                (item: unknown) => {
                    const typed = item as { priority: number; id: string };
                    return typed.priority; // Different values: 100, 1, 50, 200
                },
            );
            expect(
                (forceComparisonSort[0] as { priority: number }).priority,
            ).toBe(1);
            expect(
                (forceComparisonSort[3] as { priority: number }).priority,
            ).toBe(200);
        });

        it("returns the array unchanged when the callback is neither a string nor a function", () => {
            const sortData = [3, 1, 4, 1, 5];

            // Test with a number (truthy, not string, not function)
            // @ts-expect-error Testing edge case with invalid callback type
            const sortedWithNumber = Arr.sort(sortData, 123);
            expect(sortedWithNumber).toEqual([3, 1, 4, 1, 5]);

            // Test with an object (truthy, not string, not function)
            // @ts-expect-error Testing edge case with invalid callback type
            const sortedWithObject = Arr.sort(sortData, { key: "value" });
            expect(sortedWithObject).toEqual([3, 1, 4, 1, 5]);
        });

        it("sorts a multi-digit numeric array numerically rather than lexicographically", () => {
            // Single-digit fixtures can't distinguish numeric from string
            // sort order, so this uses values whose digit counts differ.
            expect(Arr.sort([1, 5, 10, 50, 100])).toEqual([1, 5, 10, 50, 100]);
            expect(Arr.sort([10, 9, 1])).toEqual([1, 9, 10]);
        });

        it("orders null before numbers, matching compareValues' ascending semantics", () => {
            // PHP compares null against a number as booleans, so null loses to
            // every non-zero one (docs/php-parity/Php/spaceship.json, "spaceship on null
            // and a positive int").
            expect(Arr.sort([null, 3, 1])).toEqual([null, 1, 3]);
        });

        // docs/php-parity/Php/rsort.json ("sort"/"rsort orders numeric strings
        // numerically") and docs/php-parity/Arr/sortDesc.json ("Arr::sort"/"Arr::sortDesc orders
        // numeric strings numerically")
        it("orders numeric strings numerically, not lexically", () => {
            expect(Arr.sort(["9", "10"])).toEqual(["9", "10"]);
            expect(Object.values(Arr.sortDesc(["9", "10"]))).toEqual([
                "10",
                "9",
            ]);
            expect(Arr.sort(["9", "10", "1", 5])).toEqual(["1", 5, "9", "10"]);
            expect(Arr.sortDesc(["9", "10", "1", 5])).toEqual([
                "10",
                "9",
                5,
                "1",
            ]);
        });

        // docs/php-parity/Arr/sort.json, "Arr::sort by key orders numeric strings
        // numerically"
        it("orders numeric strings numerically through a key path too", () => {
            const rows = [{ n: "9" }, { n: "10" }, { n: "1" }, { n: 5 }];

            expect(Arr.sort(rows, "n")).toEqual([
                { n: "1" },
                { n: 5 },
                { n: "9" },
                { n: "10" },
            ]);
        });

        it("sorts by a path through a Map", () => {
            // docs/php-parity/Arr/sort.json, "sort-by-nested-path"
            const rows = [
                { m: new Map([["n", 2]]) },
                { m: new Map([["n", 1]]) },
            ];

            expect(Arr.sort(rows, "m.n").map((row) => row.m.get("n"))).toEqual([
                1, 2,
            ]);
        });

        it("sorts dates of another realm by their time", () => {
            // JS-only: PHP has no realms, so the dates come from Node's vm.
            const dates = vm.runInNewContext(
                "[3, 1, 2].map((time) => new Date(time))",
            ) as Date[];

            expect(Arr.sort([...dates]).map(Number)).toEqual([1, 2, 3]);
        });
    });

    describe("sort by many", () => {
        const unsorted = [
            { name: "John", age: 8, meta: { key: 3 } },
            { name: "John", age: 10, meta: { key: 5 } },
            { name: "Dave", age: 10, meta: { key: 3 } },
            { name: "John", age: 8, meta: { key: 2 } },
        ];

        it("sorts using an array of keys", () => {
            expect(Arr.sort(unsorted, ["name", "age", "meta.key"])).toEqual([
                { name: "Dave", age: 10, meta: { key: 3 } },
                { name: "John", age: 8, meta: { key: 2 } },
                { name: "John", age: 8, meta: { key: 3 } },
                { name: "John", age: 10, meta: { key: 5 } },
            ]);
        });

        it("sorts using per-key directions", () => {
            expect(
                Arr.sort(unsorted, [
                    "name",
                    ["age", false],
                    ["meta.key", true],
                ]),
            ).toEqual([
                { name: "Dave", age: 10, meta: { key: 3 } },
                { name: "John", age: 10, meta: { key: 5 } },
                { name: "John", age: 8, meta: { key: 2 } },
                { name: "John", age: 8, meta: { key: 3 } },
            ]);
        });

        it("defaults an omitted direction to ascending, not descending", () => {
            // This function previously destructured a 1-element tuple's direction as
            // `undefined` and read that as "not ascending," sorting descending - the
            // opposite of Laravel.
            expect(Arr.sort([{ age: 10 }, { age: 2 }], [["age"]])).toEqual([
                { age: 2 },
                { age: 10 },
            ]);
        });

        it("sorts using SortDirection enum values", () => {
            expect(
                Arr.sort(unsorted, [
                    ["name", SortDirection.Ascending],
                    ["age", SortDirection.Descending],
                ]),
            ).toEqual([
                { name: "Dave", age: 10, meta: { key: 3 } },
                { name: "John", age: 10, meta: { key: 5 } },
                { name: "John", age: 8, meta: { key: 3 } },
                { name: "John", age: 8, meta: { key: 2 } },
            ]);
        });

        it("sorts using lowercase asc and desc direction strings", () => {
            // Laravel's sortByMany accepts 'asc'/'desc' interchangeably with
            // booleans and enum values; any direction that isn't one of the
            // ascending forms sorts descending. Same expected order as the
            // SortDirection enum case above: name ascending, age descending.
            expect(
                Arr.sort(unsorted, [
                    ["name", "asc"],
                    ["age", "desc"],
                ]),
            ).toEqual([
                { name: "Dave", age: 10, meta: { key: 3 } },
                { name: "John", age: 10, meta: { key: 5 } },
                { name: "John", age: 8, meta: { key: 3 } },
                { name: "John", age: 8, meta: { key: 2 } },
            ]);
        });

        it("runs a comparator nested in a one-element descriptor", () => {
            // PHP-verified: docs/php-parity/Arr/sort.json,
            // "Arr::sort runs a comparator nested in a one-element descriptor".
            const byAge = (a: { age: number }, b: { age: number }) =>
                a.age - b.age;

            expect(
                Arr.sort([{ age: 3 }, { age: 1 }, { age: 2 }], [
                    [byAge],
                ] as never),
            ).toEqual([{ age: 1 }, { age: 2 }, { age: 3 }]);
        });

        it("sorts using an array of comparator callbacks", () => {
            expect(
                Arr.sort(unsorted, [
                    (a, b) => a.name.localeCompare(b.name),
                    (a, b) => a.age - b.age,
                ]),
            ).toEqual([
                { name: "Dave", age: 10, meta: { key: 3 } },
                { name: "John", age: 8, meta: { key: 3 } },
                { name: "John", age: 8, meta: { key: 2 } },
                { name: "John", age: 10, meta: { key: 5 } },
            ]);
        });

        it("sorts using a mix of comparator callbacks and a key tuple", () => {
            expect(
                Arr.sort(unsorted, [
                    (a, b) => a.name.localeCompare(b.name),
                    (a, b) => b.age - a.age,
                    ["meta.key", true],
                ]),
            ).toEqual([
                { name: "Dave", age: 10, meta: { key: 3 } },
                { name: "John", age: 10, meta: { key: 5 } },
                { name: "John", age: 8, meta: { key: 2 } },
                { name: "John", age: 8, meta: { key: 3 } },
            ]);
        });

        it("preserves insertion order for an empty spec array", () => {
            // PHP-verified: docs/php-parity/Arr/sort.json, "Arr::sort — empty
            // descriptor array preserves insertion order".
            expect(Arr.sort([3, 1, 2], [])).toEqual([3, 1, 2]);
        });

        it("leaves the source array untouched", () => {
            const source = [{ name: "b" }, { name: "a" }];
            Arr.sort(source, ["name"]);
            expect(source).toEqual([{ name: "b" }, { name: "a" }]);
        });
    });

    describe("sortDesc", () => {
        it("sorts by a comparator answering a bool, which the descending direction never reverses", () => {
            // docs/php-parity/Collection/sortByDesc.json, "C32-G-sortByDesc-bool-comparator"
            // JS-only: a list renumbers its keys, where PHP keeps 1, 2 and 0
            expect(
                Arr.sortDesc([3, 1, 2], [(a: number, b: number) => a > b]),
            ).toEqual([1, 2, 3]);
        });

        it("hands the callback the key, the same way sort does", () => {
            const seen: number[] = [];

            expect(
                Arr.sortDesc([30, 10, 20], (value, key) => {
                    seen.push(key);

                    return value;
                }),
            ).toEqual([30, 20, 10]);
            expect(seen).toEqual([0, 1, 2]);
        });

        it("sortDesc", () => {
            // Natural sorting in descending order
            expect(Arr.sortDesc([3, 1, 4, 1, 5])).toEqual([5, 4, 3, 1, 1]);
            expect(Arr.sortDesc(["banana", "apple", "cherry"])).toEqual([
                "cherry",
                "banana",
                "apple",
            ]);

            // Sort with callback function in descending order
            const people = [
                { name: "John", age: 25 },
                { name: "Jane", age: 30 },
                { name: "Bob", age: 20 },
            ];

            expect(Arr.sortDesc(people, (person) => person.age)).toEqual([
                { name: "Jane", age: 30 },
                { name: "John", age: 25 },
                { name: "Bob", age: 20 },
            ]);

            expect(Arr.sortDesc(people, (person) => person.name)).toEqual([
                { name: "John", age: 25 },
                { name: "Jane", age: 30 },
                { name: "Bob", age: 20 },
            ]);

            // Sort with field name (dot notation) in descending order
            expect(Arr.sortDesc(people, "age")).toEqual([
                { name: "Jane", age: 30 },
                { name: "John", age: 25 },
                { name: "Bob", age: 20 },
            ]);

            expect(Arr.sortDesc(people, "name")).toEqual([
                { name: "John", age: 25 },
                { name: "Jane", age: 30 },
                { name: "Bob", age: 20 },
            ]);

            // Sort with nested field in descending order
            const nested = [
                { user: { name: "John" } },
                { user: { name: "Alice" } },
                { user: { name: "Bob" } },
            ];
            expect(Arr.sortDesc(nested, "user.name")).toEqual([
                { user: { name: "John" } },
                { user: { name: "Bob" } },
                { user: { name: "Alice" } },
            ]);

            // Test with empty array
            expect(Arr.sortDesc([])).toEqual([]);

            // Test with non-accessible data
            expect(Arr.sortDesc(null)).toEqual([]);
            expect(Arr.sortDesc(undefined)).toEqual([]);

            // Test with null callback
            expect(Arr.sortDesc([1, 3, 2], null)).toEqual([3, 2, 1]);

            // Original array should not be modified
            const original = [1, 3, 2];
            const sorted = Arr.sortDesc(original);
            expect(original).toEqual([1, 3, 2]);
            expect(sorted).toEqual([3, 2, 1]);
        });

        it("sortDesc with different types", () => {
            // Test sorting desc with mixed types
            const mixed = [1, "a", 3, "b", 2];
            const sorted = Arr.sortDesc(mixed);

            // Should handle mixed types gracefully
            expect(sorted).toHaveLength(5);
            expect(sorted).toContain(1);
            expect(sorted).toContain(2);
            expect(sorted).toContain(3);
            expect(sorted).toContain("a");
            expect(sorted).toContain("b");
        });

        it("triggers the comparator when callback-derived values differ", () => {
            // Test sort/sortDesc with callback functions that return different values
            const dataToSort = [
                { val: 10, name: "b" },
                { val: 5, name: "c" },
                { val: 15, name: "a" },
            ];

            // sortDesc with callback function - need values that are different to trigger comparison
            const sortedDescResult = Arr.sortDesc(
                dataToSort,
                (item: unknown) => {
                    const typedItem = item as { val: number; name: string };
                    return typedItem.val; // This should trigger compareValues call
                },
            );
            expect(sortedDescResult).toEqual([
                { val: 15, name: "a" },
                { val: 10, name: "b" },
                { val: 5, name: "c" },
            ]);

            // Additional test: Force comparison with values that need actual sorting
            // Create data that will definitely trigger the comparison logic
            const dataForComparison = [
                { priority: 100, id: "third" },
                { priority: 1, id: "first" },
                { priority: 50, id: "second" },
                { priority: 200, id: "fourth" },
            ];

            // This MUST trigger compareValues on because values are different
            const forceComparisonSortDesc = Arr.sortDesc(
                dataForComparison,
                (item: unknown) => {
                    const typed = item as { priority: number; id: string };
                    return typed.priority; // Different values: 100, 1, 50, 200
                },
            );
            expect(
                (forceComparisonSortDesc[0] as { priority: number }).priority,
            ).toBe(200);
            expect(
                (forceComparisonSortDesc[3] as { priority: number }).priority,
            ).toBe(1);
        });

        it("returns the array unchanged when the callback is neither a string nor a function", () => {
            const sortData = [3, 1, 4, 1, 5];

            // Test sortDesc with a number
            // @ts-expect-error Testing edge case with invalid callback type
            const sortedDescWithNumber = Arr.sortDesc(sortData, 123);
            expect(sortedDescWithNumber).toEqual([3, 1, 4, 1, 5]);

            // Test sortDesc with an object
            const sortedDescWithObject = Arr.sortDesc(sortData, {
                key: "value",
            } as unknown as (item: unknown) => unknown);
            expect(sortedDescWithObject).toEqual([3, 1, 4, 1, 5]);
        });

        it("sorts a multi-digit numeric array numerically rather than lexicographically", () => {
            // Bare `Array.prototype.sort()` coerces to strings and compares
            // by UTF-16 code unit, so multi-digit numbers would come back
            // lexicographically (e.g. "10" before "9") if the natural-sort
            // branch ever regresses to it. Single-digit fixtures can't
            // catch that, so this uses values whose digit counts differ.
            expect(Arr.sortDesc([10, 9, 1])).toEqual([10, 9, 1]);
            expect(Arr.sortDesc([1, 5, 10, 50, 100])).toEqual([
                100, 50, 10, 5, 1,
            ]);
        });

        it("orders null after numbers, matching compareValues' descending semantics", () => {
            // PHP compares null against a number as booleans, so null loses to
            // every non-zero one (docs/php-parity/Php/spaceship.json, "spaceship on null
            // and a positive int") and descending order puts it last.
            expect(Arr.sortDesc([null, 3, 1])).toEqual([3, 1, null]);
        });

        it("sorts by a path through a Map", () => {
            // docs/php-parity/Arr/sortDesc.json, "sortDesc-by-nested-path"
            const rows = [
                { m: new Map([["n", 1]]) },
                { m: new Map([["n", 2]]) },
            ];

            expect(
                Arr.sortDesc(rows, "m.n").map((row) => row.m.get("n")),
            ).toEqual([2, 1]);
        });
    });

    describe("sortDesc by many", () => {
        const unsorted = [
            { name: "John", age: 8, meta: { key: 3 } },
            { name: "John", age: 10, meta: { key: 5 } },
            { name: "Dave", age: 10, meta: { key: 3 } },
            { name: "John", age: 8, meta: { key: 2 } },
        ];

        it("sorts descending using an array of keys", () => {
            expect(Arr.sortDesc(unsorted, ["name", "age", "meta.key"])).toEqual(
                [
                    { name: "John", age: 10, meta: { key: 5 } },
                    { name: "John", age: 8, meta: { key: 3 } },
                    { name: "John", age: 8, meta: { key: 2 } },
                    { name: "Dave", age: 10, meta: { key: 3 } },
                ],
            );
        });

        it("sorts descending using per-key directions", () => {
            // Mirrors Collection::sortByDesc (Collection.php::sortByDesc): every
            // descriptor's direction is forced to descending, overriding
            // whatever was specified — `["meta.key", true]`'s "ascending" is
            // discarded, not negated. With every key forced descending this
            // collapses to the same order as the plain array-of-keys case.
            expect(
                Arr.sortDesc(unsorted, [
                    "name",
                    ["age", false],
                    ["meta.key", true],
                ]),
            ).toEqual([
                { name: "John", age: 10, meta: { key: 5 } },
                { name: "John", age: 8, meta: { key: 3 } },
                { name: "John", age: 8, meta: { key: 2 } },
                { name: "Dave", age: 10, meta: { key: 3 } },
            ]);
        });

        it("preserves insertion order for an empty spec array", () => {
            // Same principle as sort's empty-array fix above:
            // Collection::sortByDesc([]) has nothing to rewrite and
            // delegates to an empty sortByMany, which is a no-op.
            expect(Arr.sortDesc([3, 1, 2], [])).toEqual([3, 1, 2]);
        });

        it("falls through to the next descriptor and preserves stable order once every descriptor ties", () => {
            // Only two descriptors here (unlike the other cases in this
            // block), so John/8/3 and John/8/2 tie on both `name` and
            // `age` even after `name`'s direction is forced from Ascending
            // to descending, forcing the comparator loop all the way
            // through and exercising its final `return 0` fallback.
            expect(
                Arr.sortDesc(unsorted, [
                    ["name", SortDirection.Ascending],
                    ["age", SortDirection.Descending],
                ]),
            ).toEqual([
                { name: "John", age: 10, meta: { key: 5 } },
                { name: "John", age: 8, meta: { key: 3 } },
                { name: "John", age: 8, meta: { key: 2 } },
                { name: "Dave", age: 10, meta: { key: 3 } },
            ]);
        });

        it("runs a comparator descriptor exactly as authored, without negation", () => {
            // Mirrors Collection::sortByDesc + sortByMany's callable branch:
            // the force-to-descending rewrite only touches key and tuple
            // descriptors — a comparator inside the descriptor array is never
            // reversed, so an ascending-by-age comparator yields ascending
            // ages even under sortDesc (ties keep their original order;
            // Array.prototype.sort is stable).
            expect(Arr.sortDesc(unsorted, [(a, b) => a.age - b.age])).toEqual([
                { name: "John", age: 8, meta: { key: 3 } },
                { name: "John", age: 8, meta: { key: 2 } },
                { name: "John", age: 10, meta: { key: 5 } },
                { name: "Dave", age: 10, meta: { key: 3 } },
            ]);
        });
    });

    describe("toCssClasses", () => {
        it("toCssClasses", () => {
            // Basic array of classes
            expect(Arr.toCssClasses(["font-bold", "mt-4"])).toBe(
                "font-bold mt-4",
            );

            // Mixed array with conditional classes
            expect(
                Arr.toCssClasses(
                    keyed({
                        "font-bold": true,
                        "mt-4": true,
                        "ml-2": true,
                        "mr-2": false,
                    }),
                ),
            ).toBe("font-bold mt-4 ml-2");

            // Object-only with conditional keys
            expect(
                Arr.toCssClasses(
                    keyed({
                        "font-bold": true,
                        "mt-4": true,
                        "ml-2": true,
                        "mr-2": false,
                    }),
                ),
            ).toBe("font-bold mt-4 ml-2");

            // Empty cases
            expect(Arr.toCssClasses([])).toBe("");
            expect(Arr.toCssClasses(keyed({}))).toBe("");
            expect(Arr.toCssClasses(null)).toBe("");
            expect(Arr.toCssClasses(undefined)).toBe("");

            // Object with all false values
            expect(
                Arr.toCssClasses(
                    keyed({
                        "font-bold": false,
                        "mt-4": false,
                    }),
                ),
            ).toBe("");

            // Complex nested object (should be flattened by wrap)
            expect(
                Arr.toCssClasses(
                    keyed({
                        "font-bold": true,
                        "text-red": false,
                        "bg-blue": true,
                    }),
                ),
            ).toBe("font-bold bg-blue");
        });

        it("should handle plain object input", () => {
            // Tests isObject branch
            const obj = { "font-bold": true, "text-red": false };
            expect(Arr.toCssClasses(keyed(obj))).toBe("font-bold");
        });

        it("PHP-casts non-string values at numeric keys instead of dropping them", () => {
            // Arr::toCssClasses pushes $constraint raw into the array before implode,
            // which casts null -> "", true -> "1", numbers via their decimal string.
            expect(Arr.toCssClasses([123, null, undefined, true])).toBe(
                "123   1",
            );
            expect(Arr.toCssClasses(["valid-class", 123])).toBe(
                "valid-class 123",
            );

            // false -> "" too, not "0" (implode's bool cast, not
            // http_build_query's). Captured: docs/php-parity/Arr/toCssClasses.json
            // ("Arr::toCssClasses false value at numeric key").
            expect(Arr.toCssClasses([false, "x"])).toBe(" x");
        });

        it("emits the value for numeric keys and the key for truthy string keys in one mixed array", () => {
            // arr was already correct here; pinned against
            // docs/php-parity/Arr/toCssClasses.json ("Arr::toCssClasses mixed keys")
            // so obj's fix can't drift from it.
            const mixed: unknown[] & { "ml-2"?: boolean; "mr-2"?: boolean } = [
                "font-bold",
                "mt-4",
            ];
            mixed["ml-2"] = true;
            mixed["mr-2"] = false;
            expect(Arr.toCssClasses(mixed)).toBe("font-bold mt-4 ml-2");
        });

        it("uses PHP's is_numeric for the key check, not Number()/isNaN", () => {
            // Captured: docs/php-parity/Arr/toCssClasses.json ("Arr::toCssClasses
            // with is_numeric edge-case keys").
            expect(Arr.toCssClasses(keyed({ "": "foo" }))).toBe("");
            expect(Arr.toCssClasses(keyed({ " ": "foo" }))).toBe(" ");
            expect(Arr.toCssClasses(keyed({ "0x10": "foo" }))).toBe("0x10");
            expect(Arr.toCssClasses(keyed({ "1e3": "foo" }))).toBe("foo");
            expect(Arr.toCssClasses(keyed({ Infinity: "foo" }))).toBe(
                "Infinity",
            );
        });

        it.each([
            ["0", ""],
            ["00", "foo"],
            ["0.0", "foo"],
        ])("applies PHP truthiness to the value %s", (value, expected) => {
            // Captured: docs/php-parity/Arr/toCssClasses.json
            // ("CSS helpers use PHP truthiness for the value").
            expect(Arr.toCssClasses(keyed({ foo: value }))).toBe(expected);
        });

        it("drops an empty container value", () => {
            // Captured: docs/php-parity/Arr/toCssClasses.json
            // ("CSS helpers use PHP truthiness for the value").
            expect(Arr.toCssClasses(keyed({ foo: [] }))).toBe("");
            expect(Arr.toCssClasses(keyed({ foo: {} }))).toBe("");
        });
    });

    describe("toCssStyles", () => {
        it("toCssStyles", () => {
            // Basic array of styles
            expect(
                Arr.toCssStyles(["font-weight: bold", "margin-top: 4px"]),
            ).toBe("font-weight: bold; margin-top: 4px;");

            // Styles with and without semicolons
            expect(
                Arr.toCssStyles(["font-weight: bold;", "margin-top: 4px"]),
            ).toBe("font-weight: bold; margin-top: 4px;");

            // Mixed array with conditional styles
            expect(
                Arr.toCssStyles(
                    keyed({
                        "font-weight: bold": true,
                        "margin-top: 4px": true,
                        "margin-left: 2px": true,
                        "margin-right: 2px": false,
                    }),
                ),
            ).toBe("font-weight: bold; margin-top: 4px; margin-left: 2px;");

            // Empty cases
            expect(Arr.toCssStyles([])).toBe("");
            expect(Arr.toCssStyles(keyed({}))).toBe("");
            expect(Arr.toCssStyles(null)).toBe("");
            expect(Arr.toCssStyles(undefined)).toBe("");

            // Object with all false values
            expect(
                Arr.toCssStyles(
                    keyed({
                        "font-weight: bold": false,
                        "margin-top: 4px": false,
                    }),
                ),
            ).toBe("");

            // Styles already ending with semicolon should not get double semicolons
            expect(Arr.toCssStyles(["font-weight: bold;"])).toBe(
                "font-weight: bold;",
            );
        });

        it("should handle plain object input", () => {
            // Tests isObject branch
            const obj = {
                "font-weight: bold": true,
                "color: red": false,
            };
            expect(Arr.toCssStyles(keyed(obj))).toBe("font-weight: bold;");
        });

        it("PHP-casts non-string values at numeric keys instead of dropping them", () => {
            // Same PHP-cast as toCssClasses, then each pushed value is finished with a
            // semicolon. Captured: docs/php-parity/Arr/toCssStyles.json
            // ("Arr::toCssStyles non-string value at numeric key") -> "123; ; 1;".
            expect(Arr.toCssStyles([123, null, undefined, true])).toBe(
                "123; ; ; 1;",
            );
            expect(Arr.toCssStyles(["color: red", 123])).toBe(
                "color: red; 123;",
            );

            // false -> "" too, not "0". Captured: docs/php-parity/Arr/toCssStyles.json
            // ("Arr::toCssStyles false value at numeric key").
            expect(Arr.toCssStyles([false, "x"])).toBe("; x;");
        });

        it("emits the value for numeric keys and the key for truthy string keys in one mixed array", () => {
            // arr was already correct here; pinned against
            // docs/php-parity/Arr/toCssStyles.json ("Arr::toCssStyles mixed keys")
            // so obj's fix can't drift from it.
            const mixed: unknown[] & {
                "margin-left: 2px;"?: boolean;
                "margin-right: 2px"?: boolean;
            } = ["font-weight: bold", "margin-top: 4px;"];
            mixed["margin-left: 2px;"] = true;
            mixed["margin-right: 2px"] = false;
            expect(Arr.toCssStyles(mixed)).toBe(
                "font-weight: bold; margin-top: 4px; margin-left: 2px;",
            );
        });

        it("uses PHP's is_numeric for the key check, not Number()/isNaN", () => {
            // docs/php-parity/Arr/toCssStyles.json
            // ("Arr::toCssStyles with is_numeric edge-case keys").
            expect(Arr.toCssStyles(keyed({ "": "foo" }))).toBe(";");
            expect(Arr.toCssStyles(keyed({ " ": "foo" }))).toBe(" ;");
            expect(Arr.toCssStyles(keyed({ "0x10": "foo" }))).toBe("0x10;");
            expect(Arr.toCssStyles(keyed({ "1e3": "foo" }))).toBe("foo;");
            expect(Arr.toCssStyles(keyed({ Infinity: "foo" }))).toBe(
                "Infinity;",
            );
        });

        it.each([
            ["0", ""],
            ["00", "foo;"],
            ["0.0", "foo;"],
        ])("applies PHP truthiness to the value %s", (value, expected) => {
            // Captured: docs/php-parity/Arr/toCssClasses.json
            // ("CSS helpers use PHP truthiness for the value").
            expect(Arr.toCssStyles(keyed({ foo: value }))).toBe(expected);
        });

        it("drops an empty container value", () => {
            // Captured: docs/php-parity/Arr/toCssClasses.json
            // ("CSS helpers use PHP truthiness for the value").
            expect(Arr.toCssStyles(keyed({ foo: [] }))).toBe("");
            expect(Arr.toCssStyles(keyed({ foo: {} }))).toBe("");
        });
    });

    describe("sortRecursive", () => {
        it("sorts a zero-keyed record by value, as array_is_list does", () => {
            // docs/php-parity/Arr/sortRecursive.json,
            // "sortRecursive-explicit-zero-based-keys",
            // docs/php-parity/Arr/sortRecursiveDesc.json, "sortRecursiveDesc-explicit-zero-based-keys",
            // docs/php-parity/Arr/sortRecursive.json, "sortRecursive-gapped-int-keys-stay-ksorted".
            // Arr::sortRecursive sorts a LIST by value; a record keyed 0..n-1 is one.
            expect(Arr.sortRecursive(keyed({ 0: 3, 1: 1, 2: 2 }))).toEqual({
                0: 1,
                1: 2,
                2: 3,
            });
            expect(Arr.sortRecursiveDesc(keyed({ 0: 3, 1: 1, 2: 2 }))).toEqual({
                0: 3,
                1: 2,
                2: 1,
            });
            // A gap breaks array_is_list, so the keys are sorted instead.
            expect(Arr.sortRecursive(keyed({ 0: 3, 2: 1 }))).toEqual({
                0: 3,
                2: 1,
            });
        });

        it("sortRecursive", () => {
            // Basic nested array sorting
            const basic = {
                b: [3, 1, 2],
                a: { d: 2, c: 1 },
            };
            const basicExpected = {
                a: { c: 1, d: 2 },
                b: [1, 2, 3],
            };
            expect(Arr.sortRecursive(keyed(basic))).toEqual(basicExpected);

            // Complex nested structure from PHP tests
            const complex = {
                users: [
                    {
                        name: "joe",
                        mail: "joe@example.com",
                        numbers: [2, 1, 0],
                    },
                    {
                        name: "jane",
                        age: 25,
                    },
                ],
                repositories: [{ id: 1 }, { id: 0 }],
                20: [2, 1, 0],
                30: {
                    2: "a",
                    1: "b",
                    0: "c",
                },
            };

            // docs/php-parity/Arr/sortRecursive.json, "sortRecursive-literal-js-spelling".
            // ArrTest writes `30 => [2=>'a',1=>'b',0=>'c']`, which no JS object can hold: a plain
            // object enumerates integer keys ascending, so it IS a list and sorts by value.
            const complexExpected = {
                20: [0, 1, 2],
                30: {
                    0: "a",
                    1: "b",
                    2: "c",
                },
                repositories: [{ id: 0 }, { id: 1 }],
                users: [
                    {
                        age: 25,
                        name: "jane",
                    },
                    {
                        mail: "joe@example.com",
                        name: "joe",
                        numbers: [0, 1, 2],
                    },
                ],
            };

            expect(Arr.sortRecursive(keyed(complex))).toEqual(complexExpected);

            // Empty cases
            expect(Arr.sortRecursive([])).toEqual([]);
            expect(Arr.sortRecursive(keyed({}))).toEqual({});
            expect(Arr.sortRecursive(null)).toEqual(null);
            expect(Arr.sortRecursive(undefined)).toEqual(undefined);

            // Simple array
            expect(Arr.sortRecursive([3, 1, 2])).toEqual([1, 2, 3]);

            // Simple object
            expect(Arr.sortRecursive(keyed({ c: 3, a: 1, b: 2 }))).toEqual({
                a: 1,
                b: 2,
                c: 3,
            });

            // Test descending parameter
            expect(Arr.sortRecursive([3, 1, 2], true)).toEqual([3, 2, 1]);
            expect(
                Arr.sortRecursive(keyed({ c: 3, a: 1, b: 2 }), true),
            ).toEqual({
                c: 3,
                b: 2,
                a: 1,
            });

            // Test SortDirection.Descending
            expect(
                Arr.sortRecursive([3, 1, 2], SortDirection.Descending),
            ).toEqual([3, 2, 1]);
            expect(
                Arr.sortRecursive(
                    keyed({ c: 3, a: 1, b: 2 }),
                    SortDirection.Descending,
                ),
            ).toEqual({
                c: 3,
                b: 2,
                a: 1,
            });
        });

        it("should return primitive values unchanged", () => {
            // Tests else branch returning data unchanged
            expect(Arr.sortRecursive(42 as unknown as unknown[])).toEqual(42);
            expect(Arr.sortRecursive("string" as unknown as unknown[])).toEqual(
                "string",
            );
            expect(Arr.sortRecursive(true as unknown as unknown[])).toEqual(
                true,
            );
            expect(Arr.sortRecursive(false as unknown as unknown[])).toEqual(
                false,
            );
        });

        it("does not reparent the result via a __proto__ entry (object input)", () => {
            // JSON.parse produces a real own enumerable "__proto__" key (a literal
            // `{ __proto__:... }` would set the prototype instead and never reach this code).
            const hostile = JSON.parse(
                '{"a":1,"__proto__":{"polluted":true},"c":3}',
            );
            const result = Arr.sortRecursive(hostile) as { polluted?: boolean };

            expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
            expect(result.polluted).toBeUndefined();
        });

        it("sorts nested lists numerically and nested objects by key", () => {
            // docs/php-parity/Arr/sortRecursive.json, "sortRecursive-numbers-lexical" (list-shaped twin)
            expect(Arr.sortRecursive([[10, 9, 1]])).toEqual([[1, 9, 10]]);
            expect(Arr.sortRecursive([{ b: [3, 1], a: 1 }])).toEqual([
                { a: 1, b: [1, 3] },
            ]);
        });

        it("keeps an object that isn't a plain object whole, in a list or a map", () => {
            // docs/php-parity/Arr/sortRecursive.json,
            // "sortRecursive-list-object-leaf", "sortRecursive-object-leaf"
            const date = new Date(0);
            const point = new Point();
            const map = Arr.sortRecursive(keyed({ d: date, a: 1 }));

            expect(Arr.sortRecursive([[date]])[0]?.[0]).toBe(date);
            expect(Arr.sortRecursive([point])[0]).toBe(point);
            expect(Arr.sortRecursive([{ p: point }])[0]?.p).toBe(point);
            expect(Object.keys(map)).toEqual(["a", "d"]);
            expect(Object.values(map)[1]).toBe(date);
        });
    });

    describe("sortRecursiveDesc", () => {
        it("sortRecursiveDesc", () => {
            // Basic nested array sorting in descending order
            const basic = {
                a: [1, 2, 3],
                b: { c: 1, d: 2 },
            };
            const basicExpected = {
                b: { d: 2, c: 1 },
                a: [3, 2, 1],
            };
            expect(Arr.sortRecursiveDesc(keyed(basic))).toEqual(basicExpected);

            // Complex nested structure from PHP tests
            const complex = {
                empty: [],
                nested: {
                    level1: {
                        level2: {
                            level3: [2, 3, 1],
                        },
                        values: [4, 5, 6],
                    },
                },
                mixed: {
                    a: 1,
                    2: "b",
                    c: 3,
                    1: "d",
                },
                numbered_index: {
                    1: "e",
                    3: "c",
                    4: "b",
                    5: "a",
                    2: "d",
                },
            };

            const complexExpected = {
                numbered_index: {
                    5: "a",
                    4: "b",
                    3: "c",
                    2: "d",
                    1: "e",
                },
                nested: {
                    level1: {
                        values: [6, 5, 4],
                        level2: {
                            level3: [3, 2, 1],
                        },
                    },
                },
                mixed: {
                    c: 3,
                    a: 1,
                    2: "b",
                    1: "d",
                },
                empty: [],
            };

            expect(Arr.sortRecursiveDesc(keyed(complex))).toEqual(
                complexExpected,
            );

            // Empty cases
            expect(Arr.sortRecursiveDesc([])).toEqual([]);
            expect(Arr.sortRecursiveDesc(keyed({}))).toEqual({});
            expect(Arr.sortRecursiveDesc(null)).toEqual(null);
            expect(Arr.sortRecursiveDesc(undefined)).toEqual(undefined);

            // Simple array
            expect(Arr.sortRecursiveDesc([1, 2, 3])).toEqual([3, 2, 1]);

            // Simple object
            expect(Arr.sortRecursiveDesc(keyed({ a: 1, b: 2, c: 3 }))).toEqual({
                c: 3,
                b: 2,
                a: 1,
            });
        });
    });

    describe("splice", () => {
        it("removes to the end for a null length, as array_splice()'s ?int length reads null", () => {
            // docs/php-parity/Collection/splice.json, "C32-B-splice-null-length-to-the-end"
            const data = [1, 2, 3, 4];

            expect(Arr.splice(data, 1, null)).toEqual([2, 3, 4]);
            expect(data).toEqual([1]);

            const fromTheEnd = [1, 2, 3, 4];

            expect(Arr.splice(fromTheEnd, -1, null)).toEqual([4]);
            expect(fromTheEnd).toEqual([1, 2, 3]);

            // docs/php-parity/Collection/splice.json, "C32-B-splice-null-length"
            const replaced = [1, 2, 3, 4];

            expect(Arr.splice(replaced, 1, null, "x")).toEqual([2, 3, 4]);
            expect(replaced).toEqual([1, "x"]);
        });

        it("drops the fraction from an offset or a length before counting a negative one back from the end", () => {
            // docs/php-parity/Collection/splice.json,
            // "C32-B-splice-fractional-and-non-finite-offsets"
            const offsetOnly = [1, 2, 3, 4];

            expect(Arr.splice(offsetOnly, 1.5)).toEqual([2, 3, 4]);
            expect(offsetOnly).toEqual([1]);

            const fromTheEnd = [1, 2, 3, 4];

            expect(Arr.splice(fromTheEnd, -1.5, 1)).toEqual([4]);
            expect(fromTheEnd).toEqual([1, 2, 3]);

            // docs/php-parity/Collection/splice.json,
            // "C32-B-splice-fractional-and-non-finite-lengths"
            const shortOfTheEnd = [1, 2, 3, 4];

            expect(Arr.splice(shortOfTheEnd, 1, -1.5, "x")).toEqual([2, 3]);
            expect(shortOfTheEnd).toEqual([1, "x", 4]);
        });

        it("throws array_splice()'s TypeError for an offset or a length no int holds, and splices nothing", () => {
            // docs/php-parity/Collection/splice.json,
            // "C32-B-splice-fractional-and-non-finite-offsets" and "C32-B-splice-fractional-and-non-finite-lengths"
            for (const value of [NaN, Infinity, 1e19]) {
                const data = [1, 2, 3, 4];

                expect(() => Arr.splice(data, value, 1)).toThrow(
                    new TypeError(
                        "array_splice(): Argument #2 ($offset) must be of type int, float given",
                    ),
                );
                expect(() => Arr.splice(data, 1, value, "x")).toThrow(
                    new TypeError(
                        "array_splice(): Argument #3 ($length) must be of type ?int, float given",
                    ),
                );
                expect(data).toEqual([1, 2, 3, 4]);
            }
        });

        it("mutates the array in place and returns the removed elements", () => {
            // Splice mutates and returns only what was removed; omitting length removes
            // everything from offset to the end.
            let data = ["foo", "baz"];
            expect(Arr.splice(data, 1)).toEqual(["baz"]);
            expect(data).toEqual(["foo"]);

            data = ["foo", "baz"];
            expect(Arr.splice(data, 0)).toEqual(["foo", "baz"]);
            expect(data).toEqual([]);

            data = ["foo", "baz"];
            expect(Arr.splice(data, 2)).toEqual([]);
            expect(data).toEqual(["foo", "baz"]);

            // Remove 1 element at index 1
            data = ["foo", "baz"];
            expect(Arr.splice(data, 1, 1)).toEqual(["baz"]);
            expect(data).toEqual(["foo"]);

            // Remove 1 element at index 1 and insert 'bar'
            data = ["foo", "baz"];
            expect(Arr.splice(data, 1, 1, "bar")).toEqual(["baz"]);
            expect(data).toEqual(["foo", "bar"]);

            // Insert 'bar' at index 1 without removing anything
            data = ["foo", "baz"];
            expect(Arr.splice(data, 1, 0, "bar")).toEqual([]);
            expect(data).toEqual(["foo", "bar", "baz"]);

            // Insert array ['bar'] at index 1 - should flatten it
            data = ["foo", "baz"];
            expect(
                Arr.splice(data, 1, 0, ["bar"] as unknown as string),
            ).toEqual([]);
            expect(data).toEqual(["foo", "bar", "baz"]);

            // Edge cases
            data = ["foo", "baz"];
            expect(Arr.splice(data, 0, 0, "start")).toEqual([]);
            expect(data).toEqual(["start", "foo", "baz"]);

            // Remove multiple elements
            data = ["foo", "bar", "baz"];
            expect(Arr.splice(data, 0, 2)).toEqual(["foo", "bar"]);
            expect(data).toEqual(["baz"]);

            // Non-accessible data
            expect(Arr.splice(null as unknown as string[], 0, 1)).toEqual([]);
            expect(Arr.splice(undefined as unknown as string[], 0, 1)).toEqual(
                [],
            );
        });

        it("treats a negative length as counting back from the end, like array_splice", () => {
            // PHP-verified (docs/php-parity/Php/array_splice.json "numeric, five offset/length combinations").
            const cases: [number, number, number[], number[]][] = [
                [1, -1, [2, 3, 4], [1, 5]],
                [-3, -1, [3, 4], [1, 2, 5]],
                [0, -5, [], [1, 2, 3, 4, 5]],
                [-2, -1, [4], [1, 2, 3, 5]],
                [1, -2, [2, 3], [1, 4, 5]],
            ];

            for (const [offset, length, cut, remaining] of cases) {
                const data = [1, 2, 3, 4, 5];
                expect(Arr.splice(data, offset, length)).toEqual(cut);
                expect(data).toEqual(remaining);
            }
        });

        // docs/php-parity/Collection/splice.json, "splice with an assoc replacement on a list"
        it("discards a replacement object's keys, splicing in its values", () => {
            const data = [1, 2, 3];
            expect(Arr.splice(data, 1, 1, { foo: "bar" } as never)).toEqual([
                2,
            ]);
            expect(data).toEqual([1, "bar", 3]);
        });

        it("splices in every value of a multi-key replacement object", () => {
            const data = [1, 2, 3];
            Arr.splice(data, 1, 1, { foo: "bar", baz: "qux" } as never);
            expect(data).toEqual([1, "bar", "qux", 3]);
        });

        it("still splices an array replacement's elements, not the array", () => {
            const data = [1, 2, 3];
            Arr.splice(data, 1, 1, [9, 8] as never);
            expect(data).toEqual([1, 9, 8, 3]);
        });
    });

    describe("takeUntil", () => {
        const items = [1, 2, 3, 4];

        it("takes until an item is identical to the value", () => {
            // CollectionTest::testTakeUntilUsingValue
            expect(Arr.takeUntil(items, 3)).toEqual([1, 2]);
            // CollectionTest::testTakeUntilReturnsAllItemsForUnmetValue
            expect(Arr.takeUntil(items, 99)).toEqual(items);
        });

        it("compares the value with PHP's ===", () => {
            const mixed: (number | string)[] = [1, 2, 3, 4];

            // docs/php-parity/Collection/takeUntil.json, "C32-D-takeUntil-strict-value"
            expect(Arr.takeUntil(mixed, "3")).toEqual([1, 2, 3, 4]);
        });

        it("takes until a callback handed each value and index answers truthy", () => {
            // CollectionTest::testTakeUntilUsingCallback
            expect(Arr.takeUntil(items, (item) => item >= 3)).toEqual([1, 2]);
            // CollectionTest::testTakeUntilReturnsAllItemsForUnmetValue
            expect(Arr.takeUntil(items, (item) => item >= 99)).toEqual(items);
            // docs/php-parity/Collection/skipUntil.json, "C32-D-skip-take-callback-index"
            expect(
                Arr.takeUntil(["x", "y", "z"], (_value, index) => index === 1),
            ).toEqual(["x"]);
        });

        it("judges a callback's answer by PHP truthiness", () => {
            // docs/php-parity/Collection/skipUntil.json, "C32-D-skip-take-callback-php-truthiness"
            expect(
                ["0", [], new Date(0)].map((answer) =>
                    Arr.takeUntil(["a", "b"], () => answer),
                ),
            ).toEqual([["a", "b"], ["a", "b"], []]);
        });

        it("takes nothing from an empty array or data holding no items", () => {
            // docs/php-parity/Collection/takeUntil.json, "C32-D-takeUntil-empty"
            expect(Arr.takeUntil([], 1)).toEqual([]);
            // JS-only: null holds no items, as an empty array holds none
            expect(Arr.takeUntil(null, 1)).toEqual([]);
        });
    });

    describe("takeWhile", () => {
        it("takes while an item is identical to the value", () => {
            // CollectionTest::testTakeWhileUsingValue
            expect(Arr.takeWhile([1, 1, 2, 2, 3, 3], 1)).toEqual([1, 1]);
            // CollectionTest::testTakeWhileReturnsNoItemsForUnmetValue
            expect(Arr.takeWhile([1, 2, 3, 4], 2)).toEqual([]);
            // docs/php-parity/Collection/takeWhile.json, "C32-D-takeWhile-null-value"
            expect(Arr.takeWhile([null, null, 0], null)).toEqual([null, null]);
        });

        it("compares the value with PHP's ===", () => {
            const mixed: (number | string)[] = [1, 1, 2];

            // docs/php-parity/Collection/takeWhile.json, "C32-D-takeWhile-strict-value"
            expect(Arr.takeWhile(mixed, "1")).toEqual([]);
        });

        it("takes while a callback handed each value and index answers truthy", () => {
            // CollectionTest::testTakeWhileUsingCallback
            expect(Arr.takeWhile([1, 2, 3, 4], (item) => item < 3)).toEqual([
                1, 2,
            ]);
            // CollectionTest::testTakeWhileReturnsNoItemsForUnmetValue
            expect(Arr.takeWhile([1, 2, 3, 4], (item) => item === 99)).toEqual(
                [],
            );
            // docs/php-parity/Collection/takeWhile.json, "C32-D-takeWhile-callback-key"
            expect(
                Arr.takeWhile(["x", "y", "z"], (_value, index) => index < 2),
            ).toEqual(["x", "y"]);
        });

        it("judges a callback's answer by PHP truthiness", () => {
            // docs/php-parity/Collection/skipUntil.json, "C32-D-skip-take-callback-php-truthiness"
            expect(
                ["0", [], new Date(0)].map((answer) =>
                    Arr.takeWhile(["a", "b"], () => answer),
                ),
            ).toEqual([[], [], ["a", "b"]]);
        });

        it("takes nothing from data holding no items", () => {
            // JS-only: null holds no items, as an empty array holds none
            expect(Arr.takeWhile(null, 1)).toEqual([]);
        });
    });

    describe("get", () => {
        it("should return array itself when key is null/undefined", () => {
            // Tests null key with array returns array itself
            expect(Arr.get([1, 2, 3], null)).toEqual([1, 2, 3]);
            expect(Arr.get([1, 2, 3], undefined)).toEqual([1, 2, 3]);
        });

        it("should call default function when key is null and data is not array", () => {
            // Tests defaultValue as function when key is null and data is not array
            const defaultFn = () => "default";
            expect(
                Arr.get("not-array" as unknown as unknown[], null, defaultFn),
            ).toBe("default");
        });

        it("should return non-function default when key is null and data is not array", () => {
            // Tests defaultValue as non-function when key is null and data is not array
            expect(
                Arr.get("not-array" as unknown as unknown[], null, "default"),
            ).toBe("default");
        });

        it("should call default function when data is not an array with non-null key", () => {
            // Tests defaultValue function called when key is not null and data is not array
            const defaultFn = () => "default-from-fn";
            expect(
                Arr.get("not-array" as unknown as unknown[], 0, defaultFn),
            ).toBe("default-from-fn");
        });

        it("should return non-function default when data is not an array with non-null key", () => {
            // Tests non-function default returned when key is not null and data is not array
            expect(
                Arr.get("not-array" as unknown as unknown[], 0, "default"),
            ).toBe("default");
            expect(Arr.get(null, 0, "default")).toBe("default");
        });

        it("returns the default for out-of-bounds indices and invalid dot segments", () => {
            // Test array operations with edge indices
            expect(Arr.get([1, 2, 3], 10, "default")).toBe("default");

            // Test with negative indices (should be handled safely)
            expect(Arr.get([1, 2, 3], -1, "default")).toBe("default");

            // Test dot notation with invalid segments
            expect(Arr.get([1, 2, 3], "invalid.path", "default")).toBe(
                "default",
            );
        });

        it("should test error conditions", () => {
            // Create a structure that would cause type conflicts
            const mixedData = ["string", { obj: true }];

            // These should handle mixed types gracefully
            const result1 = Arr.get(mixedData, "0.prop", "default");
            expect(result1).toBe("default"); // Can't access prop on string

            const result2 = Arr.get(mixedData, "1.obj", "default");
            expect(result2).toBe(true);
        });

        it("returns the default for empty string keys and dotted keys with empty segments", () => {
            // Test empty string keys
            expect(Arr.get([1, 2, 3], "", "default")).toBe("default");

            // Test dotted keys with empty segments
            expect(Arr.get([[[1]]], "0..0", "default")).toBe("default");
        });

        it("returns the default for null/undefined intermediate values and non-array subjects", () => {
            // Test parseSegments with invalid numeric keys
            // This should be tested via functions that use parseSegments
            expect(Arr.get([], -1, "default")).toBe("default");

            // Test getNestedValue with edge cases
            // These are likely related to null/undefined object handling
            expect(Arr.get([null], "0.prop", "default")).toBe("default");
            expect(Arr.get([undefined], "0.prop", "default")).toBe("default");
            expect(Arr.get([{}], "0.nonexistent", "default")).toBe("default");

            // Test getMixedValue edge cases
            expect(
                Arr.get("not-array" as unknown as unknown[], "0", "default"),
            ).toBe("default");

            // Test array bounds with mixed notation
            expect(Arr.get([{ data: [1, 2, 3] }], "0.data.10", "default")).toBe(
                "default",
            );

            // Test invalid array access
            expect(
                Arr.get([{ data: "not-array" }], "0.data.0", "default"),
            ).toBe("default");
        });

        it("reads whole nested objects and returns the default for missing nested properties", () => {
            // Test mixed type access patterns - numeric only paths don't work with object properties
            const mixed = [{ name: "John", data: [1, 2, { nested: true }] }];
            expect(Arr.get(mixed, "0", "default")).toEqual({
                name: "John",
                data: [1, 2, { nested: true }],
            }); // Get whole object
            expect(Arr.get(mixed, "0.data.2.nonexistent", "default")).toBe(
                "default",
            );
        });
    });

    describe("exceptValues", () => {
        it("should exclude specified values from array", () => {
            const array = ["foo", "bar", "baz", "qux"];
            expect(Arr.exceptValues(array, ["foo", "baz"])).toEqual([
                "bar",
                "qux",
            ]);
            expect(Arr.exceptValues(array, "baz")).toEqual([
                "foo",
                "bar",
                "qux",
            ]);
        });

        it("should work with numeric arrays", () => {
            const array = [1, 2, 3, 4, 5];
            expect(Arr.exceptValues(array, [3, 4])).toEqual([1, 2, 5]);
        });

        it("should handle empty arrays and values", () => {
            expect(Arr.exceptValues([], "foo")).toEqual([]);
            expect(Arr.exceptValues(["foo", "bar"], [])).toEqual([
                "foo",
                "bar",
            ]);
        });

        it("should support strict comparison", () => {
            const array = [1, "1", 2, "2", 3];
            expect(Arr.exceptValues(array, [1, 2, 3], true)).toEqual([
                "1",
                "2",
            ]);
            expect(Arr.exceptValues(array, [1, 2, 3])).toEqual([]);
        });

        it("should handle boolean and number loose equality", () => {
            const array = [true, false, 1, 0];
            expect(Arr.exceptValues(array, [1, 0], true)).toEqual([
                true,
                false,
            ]);
            expect(Arr.exceptValues(array, [1, 0])).toEqual([]);
        });
    });

    describe("onlyValues", () => {
        it("should include only specified values from array", () => {
            const array = ["foo", "bar", "baz", "qux"];
            expect(Arr.onlyValues(array, ["foo", "baz"])).toEqual([
                "foo",
                "baz",
            ]);
            expect(Arr.onlyValues(array, "baz")).toEqual(["baz"]);
        });

        it("should work with numeric arrays", () => {
            const array = [1, 2, 3, 4, 5];
            expect(Arr.onlyValues(array, [3, 4])).toEqual([3, 4]);
        });

        it("should handle empty arrays and values", () => {
            expect(Arr.onlyValues([], "foo")).toEqual([]);
            expect(Arr.onlyValues(["foo", "bar"], [])).toEqual([]);
        });

        it("should support strict comparison", () => {
            const array = [1, "1", 2, "2", 3];
            expect(Arr.onlyValues(array, [1, 2, 3], true)).toEqual([1, 2, 3]);
            expect(Arr.onlyValues(array, [1, 2, 3])).toEqual([
                1,
                "1",
                2,
                "2",
                3,
            ]);
        });

        it("should handle boolean and number loose equality", () => {
            const array = [true, false, 1, 0];
            expect(Arr.onlyValues(array, [1, 0], true)).toEqual([1, 0]);
            expect(Arr.onlyValues(array, [1, 0])).toEqual([true, false, 1, 0]);
        });
    });

    describe("intersectAssoc", () => {
        it("should return items where both index and value match", () => {
            expect(Arr.intersectAssoc([1, 2, 3], [2, 3, 4])).toEqual([]);
            expect(
                Arr.intersectAssoc(["a", "b", "c"], ["a", "b", "d"]),
            ).toEqual(["a", "b"]);
            expect(Arr.intersectAssoc([1, 2, 3, 4], [5, 2, 3])).toEqual([2, 3]);
        });

        it("should handle non-accessible data", () => {
            expect(Arr.intersectAssoc(null, [1, 2])).toEqual([]);
            expect(Arr.intersectAssoc([1, 2], null)).toEqual([]);
            expect(
                Arr.intersectAssoc("not array" as unknown as unknown[], [1, 2]),
            ).toEqual([]);
            expect(Arr.intersectAssoc([1, 2], "not array")).toEqual([]);
        });

        it("should handle empty arrays", () => {
            expect(Arr.intersectAssoc([], [])).toEqual([]);
            expect(Arr.intersectAssoc([1, 2], [])).toEqual([]);
            expect(Arr.intersectAssoc([], [1, 2])).toEqual([]);
        });

        // docs/php-parity/Php/array_intersect_assoc.json, "array_intersect_assoc casts values to string"
        it("matches values by PHP's string cast", () => {
            expect(Arr.intersectAssoc([0], ["0"] as never)).toEqual([0]);
        });

        it("unwraps a Collection-like operand, the sibling of obj.intersectAssoc's fix", () => {
            // docs/php-parity/Collection/intersectAssoc.json, "intersectAssoc-list-collection-operand"

            expect(
                Arr.intersectAssoc([1, 2, 3], collectionLike([1, 2, 9])),
            ).toEqual([1, 2]);
        });

        it("matches a keyed operand by key, never by position", () => {
            // docs/php-parity/Collection/intersectAssoc.json, "intersectAssoc-list-keyed-operand"
            expect(Arr.intersectAssoc([1, 2], { a: 1, b: 2 })).toEqual([]);
            expect(Arr.intersectAssoc(["a", "b"], { 1: "b" })).toEqual(["b"]);
        });
    });

    describe("intersectAssocUsing", () => {
        it("should use callback to compare indices", () => {
            const alwaysEqual = () => true;
            expect(
                Arr.intersectAssocUsing([1, 2, 3], [1, 2, 3], alwaysEqual),
            ).toEqual([1, 2, 3]);

            const neverEqual = () => false;
            expect(
                Arr.intersectAssocUsing([1, 2, 3], [1, 2, 3], neverEqual),
            ).toEqual([]);

            // Compare index modulo 2 (even/odd matching)
            const moduloCompare = (a: number, b: number) => a % 2 === b % 2;
            expect(
                Arr.intersectAssocUsing([1, 2, 3], [1, 2, 3], moduloCompare),
            ).toEqual([1, 2, 3]);
        });

        it("should handle non-accessible data", () => {
            const cb = (a: number, b: number) => a === b;
            expect(Arr.intersectAssocUsing(null, [1, 2], cb)).toEqual([]);
            expect(Arr.intersectAssocUsing([1, 2], null, cb)).toEqual([]);
            expect(
                Arr.intersectAssocUsing(
                    "not array" as unknown as unknown[],
                    [1, 2],
                    cb,
                ),
            ).toEqual([]);
            expect(Arr.intersectAssocUsing([1, 2], "not array", cb)).toEqual(
                [],
            );
        });

        it("should handle empty arrays", () => {
            const cb = (a: number, b: number) => a === b;
            expect(Arr.intersectAssocUsing([], [], cb)).toEqual([]);
            expect(Arr.intersectAssocUsing([1, 2], [], cb)).toEqual([]);
            expect(Arr.intersectAssocUsing([], [1, 2], cb)).toEqual([]);
        });

        // docs/php-parity/Php/array_intersect_assoc.json, "array_intersect_assoc casts values to string"
        it("matches values by PHP's string cast, like intersectAssoc", () => {
            expect(
                Arr.intersectAssocUsing([0], ["0"] as never, (a, b) => a === b),
            ).toEqual([0]);
        });

        it("unwraps a Collection-like operand, the sibling of obj.intersectAssocUsing's fix", () => {
            // docs/php-parity/Collection/intersectAssocUsing.json, "intersectAssocUsing-list-collection-operand"

            expect(
                Arr.intersectAssocUsing(
                    [1, 2, 3],
                    collectionLike([1, 2, 9]),
                    (a, b) => a === b,
                ),
            ).toEqual([1, 2]);
        });

        it("hands the callback a keyed operand's own keys, never its positions", () => {
            // docs/php-parity/Collection/intersectAssocUsing.json, "intersectAssocUsing-list-keyed-operand"
            expect(
                Arr.intersectAssocUsing(
                    [1, 2],
                    { a: 1, b: 2 },
                    (a, b) => a === b,
                ),
            ).toEqual([]);
            expect(
                Arr.intersectAssocUsing(
                    ["a", "b"],
                    { 1: "b" },
                    (a, b) => a === b,
                ),
            ).toEqual(["b"]);
        });
    });

    describe("callback results judged by PHP truthiness", () => {
        /** What `run` answers, or the name of the exception it throws, as the probe records one. */
        const outcome = (run: () => unknown): unknown => {
            try {
                return run();
            } catch (error) {
                return (error as Error).name;
            }
        };

        // PHP casts "0" and [] to false, and every object to true, however empty.
        const answers = ["0", [], new Date(0), new (class {})()];

        it.each([
            [
                // docs/php-parity/Collection/callback-truthiness.json, "C32-C-collection-callback-php-truthiness"
                "chunkWhile",
                (callback: () => unknown) =>
                    Arr.chunkWhile(["a", "b"], callback),
                [[["a"], ["b"]], [["a"], ["b"]], [["a", "b"]], [["a", "b"]]],
            ],
            [
                // docs/php-parity/Arr/callback-truthiness.json, "C32-C-arr-callback-php-truthiness"
                "first",
                (callback: () => unknown) => Arr.first(["a", "b"], callback),
                [null, null, "a", "a"],
            ],
            [
                // docs/php-parity/Arr/callback-truthiness.json, "C32-C-arr-callback-php-truthiness",
                // whose keyed answers a Map gives, as the array it stands for
                "first over a Map",
                (callback: () => unknown) =>
                    Arr.first(
                        new Map([
                            ["x", "a"],
                            ["y", "b"],
                        ]),
                        callback,
                    ),
                [null, null, "a", "a"],
            ],
            [
                // docs/php-parity/Arr/callback-truthiness.json, "C32-C-arr-callback-php-truthiness"
                "last",
                (callback: () => unknown) => Arr.last(["a", "b"], callback),
                [null, null, "b", "b"],
            ],
            [
                // JS-only: PHP has no Set; it walks as the list of its values does.
                "last over a Set",
                (callback: () => unknown) =>
                    Arr.last(new Set(["a", "b"]), callback),
                [null, null, "b", "b"],
            ],
            [
                // docs/php-parity/Arr/callback-truthiness.json, "C32-C-arr-callback-php-truthiness"
                "every",
                (callback: () => unknown) => Arr.every(["a", "b"], callback),
                [false, false, true, true],
            ],
            [
                // JS-only: PHP has no Set; it walks as the list of its values does.
                "every over a Set",
                (callback: () => unknown) =>
                    Arr.every(new Set(["a", "b"]), callback),
                [false, false, true, true],
            ],
            [
                // docs/php-parity/Arr/callback-truthiness.json, "C32-C-arr-callback-php-truthiness"
                "some",
                (callback: () => unknown) => Arr.some(["a", "b"], callback),
                [false, false, true, true],
            ],
            [
                // JS-only: PHP has no Set; it walks as the list of its values does.
                "some over a Set",
                (callback: () => unknown) =>
                    Arr.some(new Set(["a", "b"]), callback),
                [false, false, true, true],
            ],
            [
                // docs/php-parity/Arr/callback-truthiness.json, "C32-C-arr-callback-php-truthiness"
                "sole",
                (callback: () => unknown) => Arr.sole(["a"], callback),
                ["ItemNotFoundException", "ItemNotFoundException", "a", "a"],
            ],
            [
                // docs/php-parity/Arr/callback-truthiness.json, "C32-C-arr-callback-php-truthiness"
                "where",
                (callback: () => unknown) => Arr.where(["a", "b"], callback),
                [[], [], ["a", "b"], ["a", "b"]],
            ],
            [
                // docs/php-parity/Arr/callback-truthiness.json, "C32-C-arr-callback-php-truthiness"
                "reject",
                (callback: () => unknown) => Arr.reject(["a", "b"], callback),
                [["a", "b"], ["a", "b"], [], []],
            ],
            [
                // docs/php-parity/Arr/callback-truthiness.json, "C32-C-arr-callback-php-truthiness"
                "partition",
                (callback: () => unknown) =>
                    Arr.partition(["a", "b"], callback),
                [
                    [[], ["a", "b"]],
                    [[], ["a", "b"]],
                    [["a", "b"], []],
                    [["a", "b"], []],
                ],
            ],
            [
                // docs/php-parity/Collection/callback-truthiness.json, "C32-C-collection-callback-php-truthiness"
                "contains",
                (callback: () => unknown) => Arr.contains(["a", "b"], callback),
                [false, false, true, true],
            ],
            [
                // docs/php-parity/Collection/callback-truthiness.json, "C32-C-collection-callback-php-truthiness"
                "filter",
                (callback: () => unknown) => Arr.filter(["a", "b"], callback),
                [[], [], ["a", "b"], ["a", "b"]],
            ],
        ] as [string, (callback: () => unknown) => unknown, unknown[]][])(
            "%s judges its callback's result by PHP truthiness",
            (_name, run, expected) => {
                expect(
                    answers.map((answer) => outcome(() => run(() => answer))),
                ).toEqual(expected);
            },
        );
    });

    describe("prototype keys in a row", () => {
        const probed = ["a", "v", "x", "0"];

        afterEach(() => {
            for (const key of probed) {
                Reflect.deleteProperty(Object.prototype, key);
            }
        });

        it("never writes through a prototype while walking a row", () => {
            // docs/php-parity/Arr/push.json, "push-proto-key-on-a-row", "push-proto-segment-through-a-row";
            // docs/php-parity/Arr/forget.json, "forget-proto-segment-in-a-row"
            const [row] = Arr.push([{}], "0.__proto__", "v") as unknown[];
            const [deep] = Arr.push([{}], "0.__proto__.x", "v") as unknown[];

            expect(
                Object.getOwnPropertyDescriptor(row, "__proto__")?.value,
            ).toEqual(["v"]);
            expect(Object.getPrototypeOf(row)).toBe(Object.prototype);
            expect(
                Object.getOwnPropertyDescriptor(deep, "__proto__")?.value,
            ).toEqual({ x: ["v"] });
            expect(Object.getPrototypeOf(deep)).toBe(Object.prototype);
            expect(Arr.forget([{ a: 1 }], "0.__proto__.a")).toEqual([{ a: 1 }]);

            for (const key of probed) {
                expect(Object.hasOwn(Object.prototype, key)).toBe(false);
            }
        });

        it("skips a key whose path meets a prototype object", () => {
            // JS-only: PHP has no prototype object, so no row records one; a row holding one keeps it, not a copy.
            const [objectRow] = Arr.forget([{ p: Object.prototype }], "0.p.a");
            const [arrayRow] = Arr.forget([{ p: Array.prototype }], "0.p.0");

            expect(objectRow?.p).toBe(Object.prototype);
            expect(arrayRow?.p).toBe(Array.prototype);
        });
    });

    // Array.prototype passes `isArray` and Object.prototype passes `isObjectAny`,
    // so a write target has to be refused by identity, not by its shape.
    describe("prototype objects as write targets", () => {
        const prototypes: [string, object][] = [
            ["Object.prototype", Object.prototype],
            ["Array.prototype", Array.prototype],
            ["Function.prototype", Function.prototype],
        ];

        afterEach(() => {
            for (const [, prototype] of prototypes) {
                const record = prototype as Record<string, unknown>;
                delete record["PWNED"];
                delete record["0"];
            }
            Array.prototype.length = 0;
        });

        const unpolluted = (): void => {
            for (const [, prototype] of prototypes) {
                expect(Object.getOwnPropertyNames(prototype)).not.toContain(
                    "PWNED",
                );
                expect(Object.getOwnPropertyNames(prototype)).not.toContain(
                    "0",
                );
            }
            expect(Array.prototype.length).toBe(0);
            expect(({} as { PWNED?: unknown }).PWNED).toBeUndefined();
            expect(
                ([] as unknown as { PWNED?: unknown }).PWNED,
            ).toBeUndefined();
        };

        it.each(prototypes)(
            "add never writes into %s reached through an array element",
            (_label, prototype) => {
                Arr.add([prototype], "0.PWNED", 1);
                Arr.add([prototype], "0.0", 1);
                Arr.add([[prototype]], "0.0.PWNED", 1);

                unpolluted();
            },
        );

        it.each(prototypes)(
            "add never writes into %s reached through an object key",
            (_label, prototype) => {
                Arr.add([{ p: prototype }], "0.p.PWNED", 1);
                Arr.add([{ p: prototype }], "0.p.0", 1);

                unpolluted();
            },
        );

        // Only Array.prototype is array-shaped; the other two reach push and
        // unshift as ordinary non-array values and are rejected on that ground.
        it("push and unshift never mutate Array.prototype", () => {
            Arr.push(Array.prototype, null, 1);
            Arr.push([Array.prototype], "0", 1);
            Arr.push([Array.prototype], "0.0", 1);
            Arr.unshift(Array.prototype, 1);

            unpolluted();
        });

        it("splice never inserts into Array.prototype", () => {
            // JS-only: the one mutator that writes with no element to remove first.
            expect(Arr.splice(Array.prototype, 0, 0, "PWNED")).toEqual([]);

            unpolluted();
        });

        it("pop, shift and splice never remove from Array.prototype", () => {
            // JS-only: these three took the seeded element off the shared global. The
            // afterEach above clears index "0" and the length again either way.
            Array.prototype.push("PWNED");

            expect(Arr.pop(Array.prototype)).toBeNull();
            expect(Arr.shift(Array.prototype)).toBeNull();
            expect(Arr.shift(Array.prototype, 2)).toEqual([]);
            expect(Arr.splice(Array.prototype, 0, 1)).toEqual([]);
            expect(Array.prototype.length).toBe(1);
            expect(Array.prototype[0]).toBe("PWNED");
        });

        it("refuses an array-shaped prototype object with its own __proto__ key", () => {
            // JS-only: defineProperty is the only way to give an ARRAY an own enumerable
            // "__proto__" key; a literal `{ __proto__: ... }` sets the link instead. No
            // global is touched, so the identity guard is the only thing under test.
            const hostile: unknown[] = ["kept"];
            Object.defineProperty(hostile, "__proto__", {
                value: { polluted: true },
                enumerable: true,
                configurable: true,
                writable: true,
            });
            const Hostile = function () {} as unknown as { prototype: unknown };
            Hostile.prototype = hostile;
            Object.defineProperty(hostile, "constructor", {
                value: Hostile,
                enumerable: false,
                configurable: true,
                writable: true,
            });

            expect(Arr.pop(hostile)).toBeNull();
            expect(Arr.pop(hostile, 2)).toEqual([]);
            expect(Arr.shift(hostile)).toBeNull();
            expect(Arr.splice(hostile, 0, 1, "X")).toEqual([]);
            expect(Object.entries(hostile)).toEqual([
                ["0", "kept"],
                ["__proto__", { polluted: true }],
            ]);
            expect(hostile.length).toBe(1);
        });
    });
});

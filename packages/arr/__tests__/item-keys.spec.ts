import * as Arr from "@tolki/arr";
import { InvalidArgumentException } from "@tolki/utils";
import { describe, expect, it } from "vitest";

import { Item, itemRows, ItemsTarget } from "../../path/__tests__/item-rows.js";

const kinds = itemRows((items) => new ItemsTarget(items));

// For keys and rows the types reject.
const apply = (
    method: (...args: never[]) => unknown,
    ...args: unknown[]
): unknown => Reflect.apply(method, undefined, args);

/** The rows at the given indexes, in that order. */
const at = (rows: readonly unknown[], indexes: readonly number[]) =>
    indexes.map((index) => rows[index]);

const arrayKeyError = new TypeError(
    "Cannot access offset of type array on array",
);

const scalarError = new InvalidArgumentException(
    "Items cannot be represented by a scalar value.",
);

/** The values of the `-scalars-` probes, which hold no key at all. */
const scalars = [3, 1, 2];

describe("sort", () => {
    // docs/php-parity/Arr/item-keys.json, "sort-wildcard" and its siblings. An array key is a sort list here.
    it.each(kinds.filter(({ slug }) => slug !== "array-path"))(
        "reads $slug rows",
        ({ rows, key, sorted }) => {
            expect(apply(Arr.sort, rows, key)).toStrictEqual(at(rows, sorted));
        },
    );

    // docs/php-parity/Arr/item-keys.json, "sort-list-wildcard", "sort-list-desc-wildcard" and their siblings
    it.each(kinds)(
        "reads $slug rows through a sort list",
        ({ rows, key, sorted, sortedDesc }) => {
            expect(apply(Arr.sort, rows, [[key, "asc"]])).toStrictEqual(
                at(rows, sorted),
            );
            expect(apply(Arr.sort, rows, [[key, "desc"]])).toStrictEqual(
                at(rows, sortedDesc),
            );
        },
    );

    it("reads null from a row that is not an object", () => {
        // docs/php-parity/Arr/item-keys.json, "sort-mixed-rows"
        const rows = [{ a: 2 }, null, 5, "x", { a: 1 }];

        expect(apply(Arr.sort, rows, "a")).toStrictEqual(
            at(rows, [1, 2, 3, 4, 0]),
        );
    });

    it("reads an empty key instead of sorting whole items", () => {
        // docs/php-parity/Arr/item-keys.json, "sort-scalars-empty-key"
        expect(Arr.sort(scalars, "")).toStrictEqual(scalars);
    });

    it("reads the string zero as a key", () => {
        // docs/php-parity/Arr/item-keys.json, "sort-string-zero"
        expect(Arr.sort(scalars, "0")).toStrictEqual(scalars);
    });

    it("reads a space as a key", () => {
        // docs/php-parity/Arr/item-keys.json, "sort-space-key"
        expect(Arr.sort(scalars, " ")).toStrictEqual(scalars);
    });

    it("reads false as a key", () => {
        // docs/php-parity/Arr/item-keys.json, "sort-false"
        expect(apply(Arr.sort, scalars, false)).toStrictEqual(scalars);
    });

    it("keeps the order for an empty sort list", () => {
        // docs/php-parity/Arr/item-keys.json, "sort-empty-list"
        expect(Arr.sort(scalars, [])).toStrictEqual(scalars);
    });

    it("reads a wildcard in a bare sort list path", () => {
        // docs/php-parity/Arr/item-keys.json, "sort-list-bare-wildcard"
        const rows = [{ a: [{ b: 2 }] }, { a: [{ b: 1 }] }];

        expect(Arr.sort(rows, ["a.*.b"])).toStrictEqual(at(rows, [1, 0]));
    });

    it("reads each row once, a generator included", () => {
        // JS-only: a count of the reads; Collection.php::sortBy retrieves each item's value once.
        let reads = 0;
        const rows = Array.from({ length: 50 }, (_, index) => ({
            get id() {
                reads++;

                return 50 - index;
            },
        }));

        Arr.sort(rows, "id");

        expect(reads).toBe(50);

        reads = 0;
        Arr.sortDesc(rows, "id");

        expect(reads).toBe(50);

        // docs/php-parity/Arr/item-keys.json, "sort-generator-wildcard"
        function* values(...items: number[]) {
            yield* items;
        }

        const generators = [{ a: values(2, 1) }, { a: values(1, 2) }];

        expect(Arr.sort(generators, "a.*")).toStrictEqual(
            at(generators, [1, 0]),
        );
    });

    it("answers empty for empty data", () => {
        // JS-only: no row to read, so the path is never walked.
        expect(Arr.sort([], "a.*")).toStrictEqual([]);
    });

    it("orders an undefined item as null", () => {
        // JS-only: PHP has no undefined, so it sorts as null does, as in obj and Collection.
        expect(Arr.sort([2, undefined, 1, null])).toStrictEqual([
            undefined,
            null,
            1,
            2,
        ]);
        expect(Arr.sort([{ a: 1 }, undefined], "a")).toStrictEqual([
            undefined,
            { a: 1 },
        ]);
    });

    it("orders an undefined item as null through a sort list", () => {
        // JS-only: PHP has no undefined, so it sorts as null does, as in obj and Collection.
        const rows = [{ a: 2 }, undefined, { a: 1 }];

        expect(apply(Arr.sort, rows, ["a"])).toStrictEqual(at(rows, [1, 2, 0]));
    });

    it("hands a sort list comparator an undefined item", () => {
        // JS-only: PHP has no undefined, so the comparator decides its place, as it does a null's.
        const compare = (a?: number, b?: number) => (a ?? 0) - (b ?? 0);

        expect(apply(Arr.sort, [2, undefined, 1], [compare])).toStrictEqual([
            undefined,
            1,
            2,
        ]);
    });

    it("hands a callback each item's index", () => {
        // docs/php-parity/Arr/sort.json, "callback-key sort": the callback gets each item's key, an index here.
        expect(
            Arr.sort(["a", "b", "c"], (_value, index) => -index),
        ).toStrictEqual(["c", "b", "a"]);
    });
});

describe("sortDesc", () => {
    // docs/php-parity/Arr/item-keys.json, "sortDesc-wildcard" and its siblings. An array key is a sort list here.
    it.each(kinds.filter(({ slug }) => slug !== "array-path"))(
        "reads $slug rows",
        ({ rows, key, sortedDesc }) => {
            expect(apply(Arr.sortDesc, rows, key)).toStrictEqual(
                at(rows, sortedDesc),
            );
        },
    );

    // docs/php-parity/Arr/item-keys.json, "sort-list-desc-wildcard" and its siblings record "desc".
    // docs/php-parity/Arr/sortDesc.json, "sortDesc overrides an explicit "asc" direction"
    it.each(kinds)(
        "reads $slug rows through a sort list",
        ({ rows, key, sortedDesc }) => {
            for (const direction of ["asc", "desc"]) {
                expect(
                    apply(Arr.sortDesc, rows, [[key, direction]]),
                ).toStrictEqual(at(rows, sortedDesc));
            }
        },
    );

    it("swaps the operands, so rows that neither order keep their places", () => {
        // docs/php-parity/Arr/item-keys.json, "sortDesc-disjoint-arrays"
        const rows = [{ k: { a: 1 } }, { k: { b: 1 } }];

        expect(apply(Arr.sortDesc, rows, "k")).toStrictEqual(at(rows, [0, 1]));
    });

    it("reads an empty key instead of sorting whole items", () => {
        // docs/php-parity/Arr/item-keys.json, "sortDesc-scalars-empty-key"
        expect(Arr.sortDesc(scalars, "")).toStrictEqual(scalars);
    });

    it("orders an undefined item as null", () => {
        // JS-only: PHP has no undefined, so it sorts as null does, as in obj and Collection.
        expect(Arr.sortDesc([2, undefined, 1, null])).toStrictEqual([
            2,
            1,
            undefined,
            null,
        ]);
    });

    it("orders an undefined item as null through a sort list", () => {
        // JS-only: PHP has no undefined, so it sorts as null does, as in obj and Collection.
        const rows = [{ a: 1 }, undefined, null, { a: 2 }];

        expect(apply(Arr.sortDesc, rows, ["a"])).toStrictEqual(
            at(rows, [3, 0, 1, 2]),
        );
    });

    it("hands a sort list comparator an undefined item", () => {
        // JS-only: PHP has no undefined, so the comparator decides its place, as it does a null's.
        const compare = (a?: number, b?: number) => (a ?? 0) - (b ?? 0);

        expect(apply(Arr.sortDesc, [2, undefined, 1], [compare])).toStrictEqual(
            [undefined, 1, 2],
        );
    });
});

describe("pluck", () => {
    // docs/php-parity/Arr/item-keys.json, "pluck-wildcard" and its siblings
    it.each(kinds)("reads $slug rows", ({ rows, key, values }) => {
        expect(apply(Arr.pluck, rows, key)).toStrictEqual(values);
    });

    it("collapses a nested wildcard", () => {
        // docs/php-parity/Arr/item-keys.json, "pluck-nested-wildcard"
        const rows = [
            { items: [{ tags: ["a", "b"] }, { tags: ["c"] }] },
            { items: [{ tags: ["d"] }] },
        ];

        expect(Arr.pluck(rows, "items.*.tags.*")).toStrictEqual([
            ["a", "b", "c"],
            ["d"],
        ]);
    });

    it("keys by the first of a key path's values", () => {
        // docs/php-parity/Arr/item-keys.json, "pluck-first-as-key"
        const rows = [
            { items: [{ tags: [{ id: 1 }, { id: 2 }] }], k: ["x", "y"] },
            { items: [{ tags: [{ id: 3 }] }], k: ["z"] },
        ];

        expect(Arr.pluck(rows, "items.*.tags.*.id", "k.{first}")).toStrictEqual(
            { x: [1, 2], z: [3] },
        );
    });

    it("throws for a wildcard as the key", () => {
        // docs/php-parity/Arr/item-keys.json, "pluck-wildcard-as-key"
        expect(() => Arr.pluck([{ a: 1, k: ["x"] }], "a", "k.*")).toThrow(
            arrayKeyError,
        );
    });

    it("reads null from a row that is not an object", () => {
        // docs/php-parity/Arr/item-keys.json, "pluck-mixed-rows"
        const rows = [{ a: { b: 1 } }, null, 5, "x"];

        expect(apply(Arr.pluck, rows, "a.b")).toStrictEqual([
            1,
            null,
            null,
            null,
        ]);
    });

    it("throws for the first item of null", () => {
        // docs/php-parity/Arr/item-keys.json, "pluck-first-on-null"
        expect(() => apply(Arr.pluck, [null], "{first}")).toThrow(scalarError);
    });

    it("throws for the first item of a string", () => {
        // docs/php-parity/Arr/item-keys.json, "pluck-first-on-string"
        expect(() => apply(Arr.pluck, ["abc"], "{first}")).toThrow(scalarError);
    });

    it("ends a path at a null segment", () => {
        // docs/php-parity/Arr/item-keys.json, "pluck-null-segment"
        expect(
            apply(Arr.pluck, [{ a: { b: 1 } }], ["a", null, "b"]),
        ).toStrictEqual([{ b: 1 }]);
    });

    it("answers empty for empty data", () => {
        // docs/php-parity/Arr/item-keys.json, "pluck-empty-inner-list"
        expect(Arr.pluck([{ items: [] }], "items.*.tags.*")).toStrictEqual([
            [],
        ]);
    });
});

describe("keyBy", () => {
    // docs/php-parity/Arr/item-keys.json, "keyBy-wildcard" and its siblings
    it.each(kinds)("reads $slug rows", ({ rows, key, keyed }) => {
        if (keyed === null) {
            expect(() => apply(Arr.keyBy, rows, key)).toThrow(arrayKeyError);

            return;
        }

        const expected = Object.fromEntries(
            Object.entries(keyed).map(([name, index]) => [name, rows[index]]),
        );

        expect(apply(Arr.keyBy, rows, key)).toStrictEqual(expected);
    });

    it("reads null from a row that is not an object", () => {
        // docs/php-parity/Arr/item-keys.json, "keyBy-mixed-rows"
        const rows = [{ k: "held" }, null, 5, "x"];

        expect(apply(Arr.keyBy, rows, "k")).toStrictEqual({
            held: rows[0],
            "": "x",
        });
    });

    it("keys by an enum case's value", () => {
        // docs/php-parity/Arr/item-keys.json, "keyBy-enum"
        const rows = [
            { k: { name: "B", value: "B" } },
            { k: { name: "A", value: "A" } },
        ];

        expect(apply(Arr.keyBy, rows, "k")).toStrictEqual({
            B: rows[0],
            A: rows[1],
        });
    });

    it("casts a bool and a float key as PHP does", () => {
        // docs/php-parity/Arr/item-keys.json, "keyBy-bool-and-float"
        const rows = [
            { k: true, id: 0 },
            { k: false, id: 1 },
            { k: 1.5, id: 2 },
        ];

        expect(apply(Arr.keyBy, rows, "k")).toStrictEqual({
            1: rows[2],
            0: rows[1],
        });
    });

    it("keys by a Stringable's string", () => {
        // docs/php-parity/Arr/item-keys.json, "keyBy-stringable"
        class Label {
            toString(): string {
                return "s";
            }
        }

        const rows = [{ k: new Label() }];

        expect(apply(Arr.keyBy, rows, "k")).toStrictEqual({ s: rows[0] });
    });

    it("throws for an object key, naming its class", () => {
        // docs/php-parity/Arr/item-keys.json, "keyBy-object-value"
        expect(() => apply(Arr.keyBy, [{ k: new Item(1, 0) }], "k")).toThrow(
            new Error("Object of class Item could not be converted to string"),
        );
    });

    it("throws for a callback that returns an array", () => {
        // docs/php-parity/Arr/item-keys.json, "keyBy-callback-array"
        expect(() => apply(Arr.keyBy, [{ k: "x" }], () => ["x"])).toThrow(
            arrayKeyError,
        );
    });

    it("throws an array's error for a Map key, which stands for a PHP array", () => {
        // docs/php-parity/Arr/item-keys.json, "keyBy-array-value" and "keyBy-callback-array"
        expect(() => Arr.keyBy([{ k: new Map() }], "k")).toThrow(arrayKeyError);
        expect(() => apply(Arr.keyBy, [{ k: "x" }], () => new Map())).toThrow(
            arrayKeyError,
        );
    });

    it("keeps a symbol key", () => {
        // JS-only: PHP has no symbols.
        const symbol = Symbol("k");
        const rows = [{ k: symbol }];

        expect(apply(Arr.keyBy, rows, "k")).toStrictEqual({
            [symbol]: rows[0],
        });
    });

    it("answers empty for empty data", () => {
        // JS-only: no row to read, so the path is never walked.
        expect(Arr.keyBy([], "a")).toStrictEqual({});
    });
});

describe("chunkBy", () => {
    // docs/php-parity/Collection/item-keys.json, "chunkBy-wildcard" and its siblings
    it.each(kinds)("reads $slug rows", ({ rows, key, chunks }) => {
        const result = apply(Arr.chunkBy, rows, key) as unknown[][];

        expect(result.map((chunk) => chunk.length)).toStrictEqual(chunks);
    });
});

describe("contains", () => {
    // docs/php-parity/Collection/item-keys.json, "contains-wildcard" and its siblings
    it.each(kinds)("reads $slug rows", ({ rows, key, needle, found }) => {
        expect(apply(Arr.contains, rows, key, needle)).toBe(found);
    });
});

describe("containsStrict", () => {
    // docs/php-parity/Collection/item-keys.json, "containsStrict-wildcard" and its siblings
    it.each(kinds)("reads $slug rows", ({ rows, key, needle, found }) => {
        expect(apply(Arr.containsStrict, rows, key, needle)).toBe(found);
    });

    it("never calls a function given with a value", () => {
        // docs/php-parity/Collection/class-values.json, "whereIn-closure-key"
        // JS-only: PHP throws for a closure read as a key path; the port finds nothing.
        const readA = (row: { a: number }) => row.a;

        expect(apply(Arr.containsStrict, [{ a: 1 }], readA, 1)).toBe(false);
    });
});

describe("exists", () => {
    /** A class that spells an index. */
    class Panel {
        static toString(): string {
            return "0";
        }
    }

    // docs/php-parity/Arr/item-keys.json, "exists-array-key", "exists-object-key", "exists-closure-key"
    // JS-only: PHP throws a TypeError for each; the port answers false.
    it.each([
        ["an array", ["0"]],
        ["an object", { toString: () => "0" }],
        ["a class", Panel],
        ["a function", Object.assign(() => 0, { toString: () => "0" })],
    ])("is false for %s key, even one that spells an index", (_name, key) => {
        expect(apply(Arr.exists, ["x"], key)).toBe(false);
    });
});

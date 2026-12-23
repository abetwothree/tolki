import * as Obj from "@tolki/obj";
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

/** The same rows under string keys, as an object and as a Map. */
const backings = (rows: readonly unknown[]) => {
    const entries = rows.map((row, index) => [`k${index}`, row] as const);

    return [Object.fromEntries(entries), new Map(entries)];
};

/** The rows of a sorted result, in its order. */
const sortedRows = (
    method: (...args: never[]) => unknown,
    ...args: unknown[]
): unknown[] => Object.values(apply(method, ...args) as object);

const arrayKeyError = new TypeError(
    "Cannot access offset of type array on array",
);

describe("sort", () => {
    // docs/php-parity/Arr/item-keys.json, "sort-wildcard" and its siblings. An array key is a sort list here.
    it.each(kinds.filter(({ slug }) => slug !== "array-path"))(
        "reads $slug rows",
        ({ rows, key, sorted }) => {
            for (const data of backings(rows)) {
                expect(sortedRows(Obj.sort, data, key)).toStrictEqual(
                    at(rows, sorted),
                );
            }
        },
    );

    // docs/php-parity/Arr/item-keys.json, "sort-list-wildcard", "sort-list-desc-wildcard" and their siblings
    it.each(kinds)(
        "reads $slug rows through a sort list",
        ({ rows, key, sorted, sortedDesc }) => {
            for (const data of backings(rows)) {
                expect(
                    sortedRows(Obj.sort, data, [[key, "asc"]]),
                ).toStrictEqual(at(rows, sorted));
                expect(
                    sortedRows(Obj.sort, data, [[key, "desc"]]),
                ).toStrictEqual(at(rows, sortedDesc));
            }
        },
    );

    it("reads each row once, a generator included", () => {
        // JS-only: a count of the reads; Collection.php::sortBy retrieves each item's value once.
        let reads = 0;
        const rows = Array.from({ length: 50 }, (_, index) => ({
            get id() {
                reads++;

                return 50 - index;
            },
        }));

        for (const data of backings(rows)) {
            reads = 0;
            Obj.sort(data, "id");

            expect(reads).toBe(50);

            reads = 0;
            Obj.sortDesc(data, "id");

            expect(reads).toBe(50);
        }

        // docs/php-parity/Arr/item-keys.json, "sort-generator-wildcard"
        function* values(...items: number[]) {
            yield* items;
        }

        const generators = { x: { a: values(2, 1) }, y: { a: values(1, 2) } };

        expect(Object.keys(Obj.sort(generators, "a.*"))).toStrictEqual([
            "y",
            "x",
        ]);
    });

    it("answers empty for empty data", () => {
        // JS-only: no row to read, so the path is never walked.
        expect(Obj.sort({}, "a.*")).toStrictEqual({});
        expect(Obj.sort(new Map(), "a.*")).toStrictEqual({});
    });

    it("orders an undefined item as null", () => {
        // JS-only: PHP has no undefined, so it sorts as null does, as in arr and Collection.
        expect(
            Object.values(Obj.sort({ a: 2, b: undefined, c: 1, d: null })),
        ).toStrictEqual([undefined, null, 1, 2]);
        expect(
            Object.values(Obj.sort({ x: { a: 1 }, y: undefined }, "a")),
        ).toStrictEqual([undefined, { a: 1 }]);
    });
});

describe("sortDesc", () => {
    // docs/php-parity/Arr/item-keys.json, "sortDesc-wildcard" and its siblings. An array key is a sort list here.
    it.each(kinds.filter(({ slug }) => slug !== "array-path"))(
        "reads $slug rows",
        ({ rows, key, sortedDesc }) => {
            for (const data of backings(rows)) {
                expect(sortedRows(Obj.sortDesc, data, key)).toStrictEqual(
                    at(rows, sortedDesc),
                );
            }
        },
    );

    // docs/php-parity/Arr/item-keys.json, "sort-list-desc-wildcard" and its siblings record "desc".
    // docs/php-parity/Arr/sortDesc.json, "sortDesc overrides an explicit "asc" direction"
    it.each(kinds)(
        "reads $slug rows through a sort list",
        ({ rows, key, sortedDesc }) => {
            for (const data of backings(rows)) {
                for (const direction of ["asc", "desc"]) {
                    expect(
                        sortedRows(Obj.sortDesc, data, [[key, direction]]),
                    ).toStrictEqual(at(rows, sortedDesc));
                }
            }
        },
    );

    it("swaps the operands, so rows that neither order keep their places", () => {
        // docs/php-parity/Arr/item-keys.json, "sortDesc-disjoint-arrays"
        const rows = [{ k: { a: 1 } }, { k: { b: 1 } }];

        for (const data of backings(rows)) {
            expect(sortedRows(Obj.sortDesc, data, "k")).toStrictEqual(
                at(rows, [0, 1]),
            );
        }
    });

    it("orders an undefined item as null", () => {
        // JS-only: PHP has no undefined, so it sorts as null does, as in arr and Collection.
        expect(
            Object.values(Obj.sortDesc({ a: 2, b: undefined, c: 1, d: null })),
        ).toStrictEqual([2, 1, undefined, null]);
    });
});

describe("pluck", () => {
    // docs/php-parity/Arr/item-keys.json, "pluck-wildcard" and its siblings
    it.each(kinds)("reads $slug rows", ({ rows, key, values }) => {
        for (const data of backings(rows)) {
            expect(apply(Obj.pluck, data, key)).toStrictEqual(values);
        }
    });

    it("answers empty for empty data", () => {
        // docs/php-parity/Arr/item-keys.json, "pluck-empty-inner-list"
        expect(Obj.pluck({ x: { items: [] } }, "items.*.tags.*")).toStrictEqual(
            [[]],
        );
    });
});

describe("keyBy", () => {
    // docs/php-parity/Arr/item-keys.json, "keyBy-wildcard" and its siblings
    it.each(kinds)("reads $slug rows", ({ rows, key, keyed }) => {
        for (const data of backings(rows)) {
            if (keyed === null) {
                expect(() => apply(Obj.keyBy, data, key)).toThrow(
                    arrayKeyError,
                );

                continue;
            }

            const expected = Object.fromEntries(
                Object.entries(keyed).map(([name, index]) => [
                    name,
                    rows[index],
                ]),
            );

            expect(apply(Obj.keyBy, data, key)).toStrictEqual(expected);
        }
    });

    it("reads null from a row that is not an object", () => {
        // docs/php-parity/Arr/item-keys.json, "keyBy-mixed-rows"
        const rows = [{ k: "held" }, null, 5, "x"];

        for (const data of backings(rows)) {
            expect(apply(Obj.keyBy, data, "k")).toStrictEqual({
                held: rows[0],
                "": "x",
            });
        }
    });

    it("keys by an enum case's value", () => {
        // docs/php-parity/Arr/item-keys.json, "keyBy-enum"
        const rows = {
            x: { k: { name: "B", value: "B" } },
            y: { k: { name: "A", value: "A" } },
        };

        expect(apply(Obj.keyBy, rows, "k")).toStrictEqual({
            B: rows.x,
            A: rows.y,
        });
    });

    it("casts a bool and a float key as PHP does", () => {
        // docs/php-parity/Arr/item-keys.json, "keyBy-bool-and-float"
        const rows = {
            x: { k: true, id: 0 },
            y: { k: false, id: 1 },
            z: { k: 1.5, id: 2 },
        };

        expect(apply(Obj.keyBy, rows, "k")).toStrictEqual({
            1: rows.z,
            0: rows.y,
        });
    });

    it("keys by a Stringable's string", () => {
        // docs/php-parity/Arr/item-keys.json, "keyBy-stringable"
        class Label {
            toString(): string {
                return "s";
            }
        }

        const rows = { x: { k: new Label() } };

        expect(apply(Obj.keyBy, rows, "k")).toStrictEqual({ s: rows.x });
    });

    it("throws for an object key, naming its class", () => {
        // docs/php-parity/Arr/item-keys.json, "keyBy-object-value"
        expect(() =>
            apply(Obj.keyBy, { x: { k: new Item(1, 0) } }, "k"),
        ).toThrow(
            new Error("Object of class Item could not be converted to string"),
        );
    });

    it("throws for a callback that returns an array", () => {
        // docs/php-parity/Arr/item-keys.json, "keyBy-callback-array"
        expect(() => apply(Obj.keyBy, { x: { k: "x" } }, () => ["x"])).toThrow(
            arrayKeyError,
        );
    });

    it("throws an array's error for a Map key, which stands for a PHP array", () => {
        // docs/php-parity/Arr/item-keys.json, "keyBy-array-value" and "keyBy-callback-array"
        expect(() => Obj.keyBy({ x: { k: new Map() } }, "k")).toThrow(
            arrayKeyError,
        );
        expect(() =>
            apply(Obj.keyBy, { x: { k: "x" } }, () => new Map()),
        ).toThrow(arrayKeyError);
    });

    it("keeps a symbol key", () => {
        // JS-only: PHP has no symbols.
        const symbol = Symbol("k");
        const rows = { x: { k: symbol } };

        expect(apply(Obj.keyBy, rows, "k")).toStrictEqual({
            [symbol]: rows.x,
        });
    });

    it("answers empty for empty data", () => {
        // JS-only: no row to read, so the path is never walked.
        expect(Obj.keyBy({}, "a")).toStrictEqual({});
        expect(Obj.keyBy(new Map(), "a")).toStrictEqual({});
    });
});

describe("chunkBy", () => {
    // docs/php-parity/Collection/item-keys.json, "chunkBy-wildcard" and its siblings
    it.each(kinds)("reads $slug rows", ({ rows, key, chunks }) => {
        for (const data of backings(rows)) {
            const result = apply(Obj.chunkBy, data, key) as object;

            expect(
                Object.values(result).map(
                    (chunk) => Object.keys(chunk as object).length,
                ),
            ).toStrictEqual(chunks);
        }
    });
});

describe("contains", () => {
    // docs/php-parity/Collection/item-keys.json, "contains-wildcard" and its siblings
    it.each(kinds)("reads $slug rows", ({ rows, key, needle, found }) => {
        for (const data of backings(rows)) {
            expect(apply(Obj.contains, data, key, needle)).toBe(found);
        }
    });
});

describe("containsStrict", () => {
    // docs/php-parity/Collection/item-keys.json, "containsStrict-wildcard" and its siblings
    it.each(kinds)("reads $slug rows", ({ rows, key, needle, found }) => {
        for (const data of backings(rows)) {
            expect(apply(Obj.containsStrict, data, key, needle)).toBe(found);
        }
    });

    it("never calls a function given with a value", () => {
        // docs/php-parity/Collection/class-values.json, "whereIn-closure-key"
        // JS-only: PHP throws for a closure read as a key path; the port finds nothing.
        const readA = (row: { a: number }) => row.a;

        expect(apply(Obj.containsStrict, { x: { a: 1 } }, readA, 1)).toBe(
            false,
        );
    });
});

describe("exists", () => {
    class Panel {}
    const answer = () => "a";

    // docs/php-parity/Arr/item-keys.json, "exists-array-key", "exists-object-key", "exists-closure-key"
    // JS-only: PHP throws a TypeError for each; the port answers false.
    it.each([
        ["an array", ["a", "b"]],
        ["an object", {}],
        // docs/php-parity/Helpers/item-keys.json, "get-object-segment"
        ["an object with its own toString", { toString: () => "a" }],
        ["a class", Panel],
        ["a plain function", answer],
    ])("is false for %s key, even one a field spells", (_name, key) => {
        expect(apply(Obj.exists, { [String(key)]: 1 }, key)).toBe(false);
    });

    it("is true for a key that holds null", () => {
        // docs/php-parity/Arr/exists.json, "exists-null-value"
        expect(Obj.exists({ a: null }, "a")).toBe(true);
    });
});

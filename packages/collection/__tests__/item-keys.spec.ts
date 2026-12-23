import vm from "node:vm";

import { collect, Collection } from "@tolki/collection";
import { InvalidArgumentException } from "@tolki/utils";
import { describe, expect, it } from "vitest";

import {
    Item,
    type ItemRows,
    itemRows,
} from "../../path/__tests__/item-rows.js";
import { call } from "./helpers.js";

const kinds = itemRows((items) => collect(items));

/** The rows and the key that each `<method>-first` probe reads. */
const { rows: firstRows, key: firstKey } = kinds.find(
    ({ slug }) => slug === "first",
) as ItemRows;

/** The rows at the given indexes, in that order. */
const at = (rows: readonly unknown[], indexes: readonly number[]) =>
    indexes.map((index) => rows[index]);

/** The same rows as a list, and under string keys as an object and as a Map. */
const backings = (rows: readonly unknown[]) => {
    const entries = rows.map((row, index) => [`k${index}`, row] as const);

    return [
        collect([...rows]),
        collect(Object.fromEntries(entries)),
        collect(new Map(entries)),
    ] as const;
};

/** The items of a returned collection. */
const itemsOf = (result: unknown): object =>
    (result as Collection<unknown>).all();

/** The values of a returned collection, in order; a list renumbers its keys, so the keys differ by backing. */
const valuesOf = (result: unknown): unknown[] => Object.values(itemsOf(result));

const arrayKeyError = new TypeError(
    "Cannot access offset of type array on array",
);

describe("contains", () => {
    // docs/php-parity/Collection/item-keys.json, "contains-wildcard" and its siblings
    it.each(kinds)("reads $slug rows", ({ rows, key, needle, found }) => {
        for (const items of backings(rows)) {
            expect(call(items, "contains", key, needle)).toBe(found);
        }
    });
});

describe("containsStrict", () => {
    // docs/php-parity/Collection/item-keys.json, "containsStrict-wildcard" and its siblings
    it.each(kinds)("reads $slug rows", ({ rows, key, needle, found }) => {
        for (const items of backings(rows)) {
            expect(call(items, "containsStrict", key, needle)).toBe(found);
        }
    });
});

describe("chunkBy", () => {
    // docs/php-parity/Collection/item-keys.json, "chunkBy-wildcard" and its siblings
    it.each(kinds)("reads $slug rows", ({ rows, key, chunks }) => {
        for (const items of backings(rows)) {
            const result = valuesOf(call(items, "chunkBy", key));

            expect(result.map((chunk) => valuesOf(chunk).length)).toStrictEqual(
                chunks,
            );
        }
    });
});

describe("where", () => {
    // docs/php-parity/Collection/item-keys.json, "where-wildcard" and its siblings
    it.each(kinds)("reads $slug rows", ({ rows, key, needle, found }) => {
        for (const items of backings(rows)) {
            expect(valuesOf(call(items, "where", key, needle))).toStrictEqual(
                found ? at(rows, [1, 2]) : [],
            );
        }
    });

    it("throws for the first key of a scalar", () => {
        // docs/php-parity/Helpers/item-keys.json, "get-first-string"
        for (const items of backings([{ v: "abc" }])) {
            expect(() => call(items, "where", "v.{first}", 1)).toThrow(
                new InvalidArgumentException(
                    "Items cannot be represented by a scalar value.",
                ),
            );
        }
    });
});

describe("unique", () => {
    // docs/php-parity/Collection/item-keys.json, "unique-wildcard" and its siblings
    it.each(kinds)("reads $slug rows", ({ rows, key, found }) => {
        for (const items of backings(rows)) {
            expect(valuesOf(call(items, "unique", key))).toStrictEqual(
                at(rows, found ? [0, 1, 3] : [0]),
            );
        }
    });

    it("collapses a nested wildcard", () => {
        // docs/php-parity/Collection/item-keys.json, "unique-nested-wildcard"
        const rows = [
            { t: [{ tags: ["a", "b"] }] },
            { t: [{ tags: ["a"] }, { tags: ["b"] }] },
            { t: [{ tags: ["c"] }] },
        ];

        for (const items of backings(rows)) {
            expect(valuesOf(call(items, "unique", "t.*.tags.*"))).toStrictEqual(
                at(rows, [0, 2]),
            );
        }
    });
});

describe("keyBy", () => {
    // docs/php-parity/Collection/item-keys.json, "keyBy-wildcard" and its siblings
    it.each(kinds)("reads $slug rows", ({ rows, key, keyed }) => {
        for (const items of backings(rows)) {
            if (keyed === null) {
                expect(() => call(items, "keyBy", key)).toThrow(arrayKeyError);

                continue;
            }

            const expected = Object.fromEntries(
                Object.entries(keyed).map(([name, index]) => [
                    name,
                    rows[index],
                ]),
            );

            expect(itemsOf(call(items, "keyBy", key))).toStrictEqual(expected);
        }
    });
});

describe("groupBy", () => {
    // docs/php-parity/Collection/item-keys.json, "groupBy-wildcard" and its siblings
    // Collection.php::groupBy reads an array as nested groupings, so array-path groups by `a`, then `b`, not by `a.b`.
    it.each(kinds)("reads $slug rows", ({ rows, key, found }) => {
        for (const items of backings(rows)) {
            const groups = call(items, "groupBy", key) as Collection<unknown>;

            expect(groups.keys().all()).toStrictEqual(found ? [3, 1, 2] : [""]);
        }
    });

    it("files a row under each value of a wildcard", () => {
        // docs/php-parity/Collection/item-keys.json, "groupBy-wildcard-tags"
        const rows = [
            { t: ["a", "b"], id: 0 },
            { t: ["b"], id: 1 },
            { t: [], id: 2 },
        ];

        for (const items of backings(rows)) {
            const groups = Object.entries(
                itemsOf(call(items, "groupBy", "t.*")),
            );

            expect(
                groups.map(([tag, group]) => [tag, valuesOf(group)]),
            ).toStrictEqual([
                ["a", at(rows, [0])],
                ["b", at(rows, [0, 1])],
            ]);
        }
    });
});

describe("pluck", () => {
    // docs/php-parity/Collection/item-keys.json, "pluck-wildcard" and its siblings
    it.each(kinds)("reads $slug rows", ({ rows, key, values }) => {
        for (const items of backings(rows)) {
            expect(itemsOf(call(items, "pluck", key))).toStrictEqual(values);
        }
    });

    it("keys by the first of a key path's values", () => {
        // docs/php-parity/Arr/item-keys.json, "pluck-first-as-key"
        const rows = [
            { items: [{ tags: [{ id: 1 }, { id: 2 }] }], k: ["x", "y"] },
            { items: [{ tags: [{ id: 3 }] }], k: ["z"] },
        ];

        for (const items of backings(rows)) {
            expect(
                itemsOf(call(items, "pluck", "items.*.tags.*.id", "k.{first}")),
            ).toStrictEqual({ x: [1, 2], z: [3] });
        }
    });

    it("throws for a key path that gives an array", () => {
        // docs/php-parity/Arr/item-keys.json, "pluck-wildcard-as-key"
        for (const items of backings([{ a: 1, k: ["x"] }])) {
            expect(() => call(items, "pluck", "a", "k.*")).toThrow(
                arrayKeyError,
            );
        }
    });

    it.each([
        // docs/php-parity/Helpers/item-keys.json, "get-first-unordered-collection"
        ["g.{first}.n", ["a"]],
        // docs/php-parity/Helpers/item-keys.json, "get-last-unordered-collection"
        ["g.{last}.n", ["b"]],
        // docs/php-parity/Helpers/item-keys.json, "get-wildcard-unordered-collection"
        ["g.*.n", [["a", "b"]]],
    ])("reads %s from a collection in its stored order", (path, values) => {
        const g = collect([
            { id: 9, n: "a" },
            { id: 3, n: "b" },
        ]).keyBy("id");

        expect(itemsOf(call(collect([{ g }]), "pluck", path))).toStrictEqual(
            values,
        );
    });
});

describe("pluck over a Collection subclass", () => {
    /** Keys its rows by id, so a new instance made from its keys or values is keyed again. */
    class KeyedRows extends Collection<unknown> {
        constructor(items?: unknown) {
            super(collect(items as { id: number }[]).keyBy("id"));
        }
    }

    /** A model made from one row's attributes, or from whatever else it is handed. */
    class Model {
        readonly n: unknown;

        constructor(attributes: unknown) {
            this.n = (attributes as { n?: unknown }).n ?? attributes;
        }
    }

    /** Casts each item to a model, so a new instance made from its keys holds models of them. */
    class Models extends Collection<unknown> {
        constructor(items: Map<number, unknown> | unknown[] = []) {
            // A Map hands the stored order on, as PHP's array_map keeps it.
            super(
                new Map(
                    Array.from(items.entries(), ([key, item]) => [
                        key,
                        item instanceof Model ? item : new Model(item),
                    ]),
                ),
            );
        }
    }

    const keyedRows = () =>
        new KeyedRows([
            { id: 9, n: "a" },
            { id: 3, n: "b" },
        ]);
    const models = () =>
        new Models(
            new Map([
                [9, { n: "a" }],
                [3, { n: "b" }],
            ]),
        );

    it.each([
        // docs/php-parity/Collection/item-keys.json, "pluck-first-keyed-rows"
        ["keyed rows", "g.{first}.n", keyedRows, ["a"]],
        // docs/php-parity/Collection/item-keys.json, "pluck-last-keyed-rows"
        ["keyed rows", "g.{last}.n", keyedRows, ["b"]],
        // docs/php-parity/Collection/item-keys.json, "pluck-wildcard-keyed-rows"
        ["keyed rows", "g.*.n", keyedRows, [["a", "b"]]],
        // docs/php-parity/Collection/item-keys.json, "pluck-first-models"
        ["models", "g.{first}.n", models, ["a"]],
        // docs/php-parity/Collection/item-keys.json, "pluck-last-models"
        ["models", "g.{last}.n", models, ["b"]],
        // docs/php-parity/Collection/item-keys.json, "pluck-wildcard-models"
        ["models", "g.*.n", models, [["a", "b"]]],
    ])("reads %s through %s", (_title, path, make, values) => {
        const items = collect([{ g: make() }]);

        expect(itemsOf(call(items, "pluck", path))).toStrictEqual(values);
    });
});

describe("pluck over a Collection subclass with its own all()", () => {
    type Row = { n: string; live?: boolean };

    /** The rows that `all()` of the base collection gives, under their keys. */
    const rowsOf = (items: Collection<Row, string | number>) =>
        Object.entries(
            Reflect.apply(Collection.prototype.all, items, []) as object,
        ) as [string, Row][];

    /** Hides the rows that are not live. */
    class Published extends Collection<Row, string | number> {
        override all() {
            return Object.fromEntries(
                rowsOf(this).filter(([, row]) => row.live),
            );
        }
    }

    /** Upper-cases each row's `n`. */
    class UpperCased extends Collection<Row, string | number> {
        override all() {
            return Object.fromEntries(
                rowsOf(this).map(([key, row]) => [
                    key,
                    { n: row.n.toUpperCase() },
                ]),
            );
        }
    }

    /** Sorts its rows by key. */
    class KeySorted extends Collection<Row, string | number> {
        override all() {
            return Object.fromEntries(
                // Numeric, as ksort() compares integer keys.
                rowsOf(this).sort(([a], [b]) =>
                    a.localeCompare(b, "en", { numeric: true }),
                ),
            );
        }
    }

    /** Lists one row more than it stores. */
    class Extended extends Collection<Row, string | number> {
        override all() {
            return Object.fromEntries([["1", { n: "added" }], ...rowsOf(this)]);
        }
    }

    /** Rows under the given keys, the first of them not live, in the order given. */
    const rows = (keys: readonly (string | number)[]) =>
        new Map(
            keys.map((key, index) => [
                key,
                { n: "abc".charAt(index), live: index > 0 },
            ]),
        );

    it.each([
        // docs/php-parity/Collection/item-keys.json, "pluck-first-published" and its "last" and "wildcard" rows
        ["published", Published, ["x", "y", "z"], ["b", "c", ["b", "c"]]],
        // docs/php-parity/Collection/item-keys.json, "pluck-first-published-unordered" and its siblings
        ["published-unordered", Published, [9, 7, 3], ["b", "c", ["b", "c"]]],
        // docs/php-parity/Collection/item-keys.json, "pluck-first-upper-cased" and its siblings
        ["upper-cased", UpperCased, [9, 7, 3], ["a", "c", ["A", "B", "C"]]],
        // docs/php-parity/Collection/item-keys.json, "pluck-first-key-sorted" and its siblings
        ["key-sorted", KeySorted, ["z", "x", "y"], ["b", "a", ["b", "c", "a"]]],
        // docs/php-parity/Collection/item-keys.json, "pluck-first-upper-cased-mixed" and its siblings
        [
            "upper-cased-mixed",
            UpperCased,
            ["x", 9, 3],
            ["a", "c", ["A", "B", "C"]],
        ],
        // docs/php-parity/Collection/item-keys.json, "pluck-first-key-sorted-large" and its siblings
        [
            "key-sorted-large",
            KeySorted,
            [30000000000, 10000000000, 20000000000],
            ["b", "a", ["b", "c", "a"]],
        ],
        // docs/php-parity/Collection/item-keys.json, "pluck-first-key-sorted-decimal" and its siblings
        [
            "key-sorted-decimal",
            KeySorted,
            ["1.5", "0.5", "2.5"],
            ["b", "c", ["b", "a", "c"]],
        ],
        // docs/php-parity/Collection/item-keys.json, "pluck-first-key-sorted-past-index-limit" and its siblings
        [
            "key-sorted-past-index-limit",
            KeySorted,
            [10000000000, 4294967295],
            ["b", "a", ["b", "a"]],
        ],
    ] as const)("reads %s rows", (_title, Subclass, keys, expected) => {
        const items = collect([{ g: new Subclass(rows(keys)) }]);
        const paths = ["g.{first}.n", "g.{last}.n", "g.*.n"];

        expect(
            paths.map((path) => itemsOf(call(items, "pluck", path))),
        ).toStrictEqual(expected.map((value) => [value]));
    });

    it("keeps the stored order of integer keys that all() sorts", () => {
        // JS-only: a plain object lists integer keys ascending, so all()'s order is lost.
        // docs/php-parity/Collection/item-keys.json, "pluck-first-key-sorted-integers" and its siblings give b, a.
        const items = collect([{ g: new KeySorted(rows([9, 3])) }]);
        const paths = ["g.{first}.n", "g.{last}.n", "g.*.n"];

        expect(
            paths.map((path) => itemsOf(call(items, "pluck", path))),
        ).toStrictEqual([["a"], ["b"], [["a", "b"]]]);
    });

    it("keeps the stored order when a key is the last array index", () => {
        // JS-only: a plain object moves that key first, so the order all() gave is lost.
        // docs/php-parity/Collection/item-keys.json, "pluck-first-key-sorted-index-limit" and its siblings give b, a.
        const items = collect([
            { g: new KeySorted(rows([10000000000, 4294967294])) },
        ]);
        const paths = ["g.{first}.n", "g.{last}.n", "g.*.n"];

        expect(
            paths.map((path) => itemsOf(call(items, "pluck", path))),
        ).toStrictEqual([["a"], ["b"], [["a", "b"]]]);
    });

    it("finds a row by its key when all() hides it", () => {
        const items = collect([{ g: new Published(rows(["x", "y"])) }]);

        // docs/php-parity/Collection/item-keys.json, "pluck-published-hidden-key"
        expect(itemsOf(call(items, "pluck", "g.x.n"))).toStrictEqual(["a"]);
        // docs/php-parity/Collection/item-keys.json, "where-published-hidden-key"
        expect(valuesOf(call(items, "where", "g.x.n", "a"))).toHaveLength(1);
        // docs/php-parity/Collection/item-keys.json, "value-published-hidden-key"
        expect(call(items, "value", "g.x.n", "def")).toBe("a");
    });

    it("puts a key that all() adds after the stored ones", () => {
        // JS-only: PHP keeps the order of all(), which a plain object loses for integer keys.
        const items = collect([{ g: new Extended(rows([9, 3])) }]);

        expect(itemsOf(call(items, "pluck", "g.*.n"))).toStrictEqual([
            ["a", "b", "added"],
        ]);
    });
});

describe("sortBy", () => {
    // docs/php-parity/Collection/item-keys.json, "sortBy-wildcard" and its siblings. An array key is a sort list here.
    it.each(kinds.filter(({ slug }) => slug !== "array-path"))(
        "reads $slug rows",
        ({ rows, key, sorted }) => {
            for (const items of backings(rows)) {
                expect(valuesOf(call(items, "sortBy", key))).toStrictEqual(
                    at(rows, sorted),
                );
            }
        },
    );

    // docs/php-parity/Collection/item-keys.json, "sortBy-list-wildcard" and its siblings record "asc";
    // docs/php-parity/Arr/item-keys.json, "sort-list-desc-wildcard" and its siblings record "desc"
    it.each(kinds)(
        "reads $slug rows through a sort list",
        ({ rows, key, sorted, sortedDesc }) => {
            for (const items of backings(rows)) {
                expect(
                    valuesOf(call(items, "sortBy", [[key, "asc"]])),
                ).toStrictEqual(at(rows, sorted));
                expect(
                    valuesOf(call(items, "sortBy", [[key, "desc"]])),
                ).toStrictEqual(at(rows, sortedDesc));
            }
        },
    );
});

describe("sortByDesc", () => {
    // docs/php-parity/Collection/item-keys.json, "sortByDesc-wildcard" and its siblings. An array key is a list here.
    it.each(kinds.filter(({ slug }) => slug !== "array-path"))(
        "reads $slug rows",
        ({ rows, key, sortedDesc }) => {
            for (const items of backings(rows)) {
                expect(valuesOf(call(items, "sortByDesc", key))).toStrictEqual(
                    at(rows, sortedDesc),
                );
            }
        },
    );
});

describe("value", () => {
    /** A field that holds null, beside a field named like the segment. */
    class Spelled {
        x = null;
        "{first}" = "spelled";
    }

    it.each([
        // docs/php-parity/Collection/item-keys.json, "value-null-property"
        ["a null field of an instance", new Item(null as never, 1), "a", "def"],
        // docs/php-parity/Collection/item-keys.json, "value-null-item"
        ["a null in a plain object", { a: null }, "a", null],
        // docs/php-parity/Collection/item-keys.json, "value-missing-key"
        ["no item with the key", { b: 1 }, "a", "def"],
        // docs/php-parity/Collection/item-keys.json, "value-first-reads-missing"
        [
            "a {first} that names a null field",
            { p: new Spelled() },
            "p.{first}",
            "def",
        ],
        // JS-only: PHP has no undefined; a path that reaches one reads as missing.
        ["a stored undefined", { a: undefined }, "a", "def"],
    ])("gives the right value for %s", (_title, item, key, expected) => {
        const items = collect<unknown>([item]);

        expect(call(items, "value", key, "def")).toBe(expected);
    });

    it("calls a default given as a function when the first match reads as missing", () => {
        // docs/php-parity/Collection/item-keys.json, "value-null-property"
        // docs/php-parity/Collection/value.json, "C32-C-value-default"
        const items = collect([new Item(null as never, 1)]);

        expect(items.value("a", () => "lazy")).toBe("lazy");
        expect(items.value("a")).toBeNull();
    });

    it("keeps a null that a plain object from another realm holds", () => {
        // docs/php-parity/Collection/item-keys.json, "value-null-item"
        // JS-only: each realm has its own Object.prototype.
        const rows = vm.runInNewContext('JSON.parse(`[{"a":null}]`)') as {
            a: null;
        }[];

        expect(collect(rows).value("a", "def")).toBeNull();
    });

    it.each<[path: string, items: unknown[]]>([
        // docs/php-parity/Collection/item-keys.json, "value-leading-first"
        ["{first}", [{ a: 1 }]],
        // docs/php-parity/Collection/item-keys.json, "value-leading-last"
        ["{last}", [{ a: 1 }]],
        // docs/php-parity/Collection/item-keys.json, "value-leading-first-nested"
        ["{first}.a", [{ a: 1 }]],
        // docs/php-parity/Collection/item-keys.json, "value-leading-first-empty"
        ["{first}", []],
    ])("throws for %s when no item holds the key, over %j", (path, items) => {
        expect(() => call(collect(items), "value", path, "def")).toThrow(
            new InvalidArgumentException(
                "Items cannot be represented by a scalar value.",
            ),
        );
    });

    it("answers null for an empty array path, whatever the default", () => {
        // docs/php-parity/Collection/item-keys.json, "value-empty-array-path"
        expect(call(collect([{ a: 1 }]), "value", [], "def")).toBeNull();
    });

    it("finds no item by {first}, which it looks for as a plain name", () => {
        // docs/php-parity/Collection/item-keys.json, "value-first", "value-first-default"
        for (const items of backings(firstRows)) {
            expect(call(items, "value", firstKey)).toBeNull();
            expect(call(items, "value", firstKey, "none")).toBe("none");
        }
    });

    it("finds an item by a key named *, then reads it with data_get()", () => {
        // docs/php-parity/Collection/item-keys.json, "value-escaped-wildcard", "value-real-wildcard-key"
        for (const items of backings([{ id: 0 }, { "*": 5 }])) {
            expect(call(items, "value", "\\*", "none")).toBe("none");
            expect(call(items, "value", "*", "none")).toStrictEqual([5]);
        }
    });
});

describe("duplicates", () => {
    it("reads the first value of a list in each row", () => {
        // docs/php-parity/Collection/item-keys.json, "duplicates-first"
        const [list, ...keyed] = backings(firstRows);

        expect(itemsOf(call(list, "duplicates", firstKey))).toStrictEqual({
            2: 1,
        });

        for (const items of keyed) {
            expect(itemsOf(call(items, "duplicates", firstKey))).toStrictEqual({
                k2: 1,
            });
        }
    });
});

describe("countBy", () => {
    it("reads the first value of a list in each row", () => {
        // docs/php-parity/Collection/item-keys.json, "countBy-first"
        for (const items of backings(firstRows)) {
            expect(itemsOf(call(items, "countBy", firstKey))).toStrictEqual({
                1: 2,
                2: 1,
                3: 1,
            });
        }
    });
});

describe("whereIn", () => {
    it("reads the first value of a list in each row", () => {
        // docs/php-parity/Collection/item-keys.json, "whereIn-first"
        for (const items of backings(firstRows)) {
            expect(
                valuesOf(call(items, "whereIn", firstKey, [1])),
            ).toStrictEqual(at(firstRows, [1, 2]));
        }
    });
});

describe("whereNotIn", () => {
    it("reads the first value of a list in each row", () => {
        // docs/php-parity/Collection/item-keys.json, "whereNotIn-first"
        for (const items of backings(firstRows)) {
            expect(
                valuesOf(call(items, "whereNotIn", firstKey, [1])),
            ).toStrictEqual(at(firstRows, [0, 3]));
        }
    });
});

describe("whereBetween", () => {
    it("reads the first value of a list in each row", () => {
        // docs/php-parity/Collection/item-keys.json, "whereBetween-first"
        for (const items of backings(firstRows)) {
            expect(
                valuesOf(call(items, "whereBetween", firstKey, [2, 3])),
            ).toStrictEqual(at(firstRows, [0, 3]));
        }
    });
});

describe("whereNotBetween", () => {
    it("reads the first value of a list in each row", () => {
        // docs/php-parity/Collection/item-keys.json, "whereNotBetween-first"
        for (const items of backings(firstRows)) {
            expect(
                valuesOf(call(items, "whereNotBetween", firstKey, [2, 3])),
            ).toStrictEqual(at(firstRows, [1, 2]));
        }
    });
});

describe("firstWhere", () => {
    it("reads the first value of a list in each row", () => {
        // docs/php-parity/Collection/item-keys.json, "firstWhere-first"
        for (const items of backings(firstRows)) {
            expect(call(items, "firstWhere", firstKey, 1)).toBe(firstRows[1]);
        }
    });
});

describe("sum", () => {
    it("reads the first value of a list in each row", () => {
        // docs/php-parity/Collection/item-keys.json, "sum-first"
        for (const items of backings(firstRows)) {
            expect(call(items, "sum", firstKey)).toBe(7);
        }
    });
});

describe("max", () => {
    it("reads the first value of a list in each row", () => {
        // docs/php-parity/Collection/item-keys.json, "max-first"
        for (const items of backings(firstRows)) {
            expect(call(items, "max", firstKey)).toBe(3);
        }
    });
});

describe("min", () => {
    it("reads the first value of a list in each row", () => {
        // docs/php-parity/Collection/item-keys.json, "min-first"
        for (const items of backings(firstRows)) {
            expect(call(items, "min", firstKey)).toBe(1);
        }
    });
});

describe("median", () => {
    it("reads the first value of a list in each row", () => {
        // docs/php-parity/Collection/item-keys.json, "median-first"
        for (const items of backings(firstRows)) {
            expect(call(items, "median", firstKey)).toBe(1.5);
        }
    });
});

describe("mode", () => {
    it("reads the first value of a list in each row", () => {
        // docs/php-parity/Collection/item-keys.json, "mode-first"
        for (const items of backings(firstRows)) {
            expect(call(items, "mode", firstKey)).toStrictEqual([1]);
        }
    });
});

describe("implode", () => {
    it("reads the first value of a list in each row", () => {
        // docs/php-parity/Collection/item-keys.json, "implode-first"
        for (const items of backings(firstRows)) {
            expect(call(items, "implode", firstKey, ",")).toBe("3,1,1,2");
        }
    });
});

describe("partition", () => {
    it("reads the first value of a list in each row", () => {
        // docs/php-parity/Collection/item-keys.json, "partition-first"
        for (const items of backings(firstRows)) {
            expect(
                valuesOf(call(items, "partition", firstKey, 1)).map(valuesOf),
            ).toStrictEqual([at(firstRows, [1, 2]), at(firstRows, [0, 3])]);
        }
    });
});

describe("every", () => {
    it("reads the first value of a list in each row", () => {
        // docs/php-parity/Collection/item-keys.json, "every-first"
        for (const items of backings(firstRows)) {
            expect(call(items, "every", firstKey)).toBe(true);
        }

        // docs/php-parity/Collection/item-keys.json, "every-first-falsy"
        const rows = [
            { a: [{ b: 3 }, { b: 1 }], id: 0 },
            { a: [{ b: 0 }, { b: 1 }], id: 1 },
        ];

        for (const items of backings(rows)) {
            expect(call(items, "every", "a.{first}.b")).toBe(false);
        }
    });
});

describe("a key path", () => {
    // JS-only: a count of the splits; a path is split once for each call, however many items are read.
    it.each<[method: string, args: (path: unknown) => unknown[]]>([
        ["containsStrict", (path) => [path, "absent"]],
        ["where", (path) => [path, 1]],
        ["whereIn", (path) => [path, [1]]],
        ["whereNotIn", (path) => [path, [1]]],
        ["whereNotBetween", (path) => [path, [1, 2]]],
        ["sortBy", (path) => [[[path, "asc"]]]],
    ])("is split once in %s", (method, args) => {
        let splits = 0;
        const path = {
            toString() {
                splits++;

                return "a.b";
            },
        };

        call(
            collect([3, 1, 2].map((b) => ({ a: { b } }))),
            method,
            ...args(path),
        );

        expect(splits).toBe(1);
    });

    // docs/php-parity/Collection/class-values.json, "whereIn-closure-key"
    // JS-only: PHP throws for a closure these read as a key path; the port finds nothing.
    it.each<[method: string, value: unknown, kept: unknown]>([
        ["containsStrict", 1, false],
        ["whereIn", [1], []],
        ["whereNotIn", [1], [{ a: 1 }]],
        ["whereNotBetween", [1, 2], [{ a: 1 }]],
    ])("is never a callback in %s", (method, value, kept) => {
        const readA = (row: { a: number }) => row.a;
        const result = call(collect([{ a: 1 }]), method, readA, value);

        expect(
            result instanceof Collection ? valuesOf(result) : result,
        ).toStrictEqual(kept);
    });
});

describe("a number compared with an object", () => {
    class Thing {
        n = 1;
    }

    const rows = [{ v: 1 }, { v: new Thing() }];

    it("stays unequal in unique", () => {
        // docs/php-parity/Collection/item-keys.json, "unique-number-and-object", "handleError-notice"
        // JS-only: PHP finds the two equal, but with a notice that a Laravel app turns into an exception.
        for (const items of backings(rows)) {
            expect(valuesOf(call(items, "unique", "v"))).toStrictEqual(rows);
        }
    });

    it("stays unequal in chunkBy", () => {
        // docs/php-parity/Collection/item-keys.json, "chunkBy-number-and-object", "handleError-notice"
        // JS-only: PHP finds the two equal, but with a notice that a Laravel app turns into an exception.
        for (const items of backings(rows)) {
            expect(
                valuesOf(call(items, "chunkBy", "v")).map(valuesOf),
            ).toStrictEqual([at(rows, [0]), at(rows, [1])]);
        }
    });

    it("stays unequal in contains", () => {
        // docs/php-parity/Collection/item-keys.json, "contains-number-in-objects", "handleError-notice"
        // JS-only: PHP finds the two equal, but with a notice that a Laravel app turns into an exception.
        for (const items of backings([new Thing()])) {
            expect(call(items, "contains", 1)).toBe(false);
        }
    });

    it("stays unequal in whereIn", () => {
        // docs/php-parity/Collection/item-keys.json, "whereIn-number-object", "handleError-notice"
        // JS-only: PHP finds the two equal, but with a notice that a Laravel app turns into an exception.
        for (const items of backings(rows)) {
            expect(valuesOf(call(items, "whereIn", "v", [1]))).toStrictEqual(
                at(rows, [0]),
            );
        }
    });

    it("stays unequal in where", () => {
        // docs/php-parity/Collection/item-keys.json, "where-number-object"
        for (const items of backings(rows)) {
            expect(valuesOf(call(items, "where", "v", 1))).toStrictEqual(
                at(rows, [0]),
            );
        }
    });
});

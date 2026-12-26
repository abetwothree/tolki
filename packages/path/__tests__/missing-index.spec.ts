import * as Path from "@tolki/path";
import { describe, expect, it, vi } from "vitest";

import { listOf, numbers } from "../../arr/__tests__/missing-index-rows.js";
import { OrderedItemsTarget } from "./item-rows.js";

/** The list `[[1, , 3]]`. */
const nested = () => [numbers()];

/** A list of `length` missing indexes, which is no item to PHP. */
const gaps = (length: number): unknown[] => new Array<unknown>(length);

/** The list `[1, , 3, , ]`, which also misses an index after its last item. */
const open = () => Object.assign(gaps(4), { 0: 1, 2: 3 });

describe.each(["hasPath", "hasMixed"] as const)("%s", (name) => {
    it("finds an item, but no missing index", () => {
        // docs/php-parity/Arr/missing-index.json, "has", "has-held", "has-nested"
        expect([0, 1, 2, 3].map((key) => Path[name](numbers(), key))).toEqual([
            true,
            false,
            true,
            false,
        ]);
        expect(Path[name](nested(), "0.1")).toBe(false);
        expect(Path[name](nested(), "0.2")).toBe(true);
        expect(Path[name]({ a: numbers() }, "a.1")).toBe(false);
        // JS-only: PHP has no undefined; an index that holds it is there, as one that holds null is.
        expect(Path[name]([1, undefined], 1)).toBe(true);
    });
});

describe("getRaw", () => {
    it("finds an item, but no missing index", () => {
        // docs/php-parity/Arr/missing-index.json, "get", "get-held", "get-nested"
        expect(Path.getRaw(numbers(), 1)).toStrictEqual({ found: false });
        expect(Path.getRaw(nested(), "0.1")).toStrictEqual({ found: false });
        expect(Path.getRaw(numbers(), 2)).toStrictEqual({
            found: true,
            value: 3,
        });
        // JS-only: PHP has no undefined; an index that holds it is there, as one that holds null is.
        expect(Path.getRaw([1, undefined], 1)).toStrictEqual({
            found: true,
            value: undefined,
        });
    });
});

describe("getMixedValue", () => {
    // JS-only: PHP has no undefined, so no row says what a path that ends at it gives.
    it.each<[name: string, held: unknown]>([
        ["a list", [undefined, 1]],
        ["a Map", new Map([[0, undefined]])],
        ["a collection", new OrderedItemsTarget([[0, undefined]])],
    ])("gives the default for an undefined value in %s", (_, held) => {
        expect(Path.getMixedValue([held], "0.0", "d")).toBe("d");
        expect(Path.getMixedValue([held], "0.0")).toBeNull();
        expect(Path.getMixedValue([[held]], "0.0.0", () => "d")).toBe("d");
    });

    it("gives an item of the list itself that is undefined", () => {
        expect(Path.getMixedValue([undefined, 1], 0, "d")).toBeUndefined();
        expect(Path.getMixedValue([undefined, 1], "0", "d")).toBeUndefined();
    });

    it("gives a value that is null", () => {
        // docs/php-parity/Arr/get.json, "get-nested-null-value"
        expect(Path.getMixedValue([[null, 1]], "0.0", "d")).toBeNull();
    });
});

describe.each(["hasPath", "getRaw"] as const)("%s", (name) => {
    it.each([1, "1", "1.0"])("reads each item on the way to %j once", (key) => {
        // JS-only: PHP has no getter on an index, which would run again for each read.
        const get = vi.fn(() => ["b"]);
        const items: unknown[] = Object.defineProperty(["a"], 1, { get });

        Path[name](items, key);

        expect(get).toHaveBeenCalledTimes(1);
    });
});

describe("forgetKeys", () => {
    it("renumbers a list without its gap only when it loses an item", () => {
        // docs/php-parity/Arr/missing-index.json, "forget", "forget-held"
        expect(Path.forgetKeys(numbers(), 1)).toStrictEqual(numbers());
        // JS-only: a list that loses an item is numbered again, where PHP keeps the keys that are left.
        expect(Path.forgetKeys(numbers(), 0)).toStrictEqual([3]);
        expect(Path.forgetKeys(nested(), "0.1")).toStrictEqual(nested());
        expect(Path.forgetKeys(nested(), "0.0")).toStrictEqual([[3]]);
        expect(Path.forgetKeys({ a: numbers() }, "a.1")).toStrictEqual({
            a: numbers(),
        });
        expect(Path.forgetKeys({ a: numbers() }, "a.0")).toStrictEqual({
            a: [3],
        });
    });

    it("removes each item that is named with a missing index", () => {
        const items = listOf({ 0: 1, 2: 3, 4: 5 });

        // docs/php-parity/Arr/missing-index.json, "forget", "forget-held"
        expect(Path.forgetKeys(items, [1, 2])).toStrictEqual([1, 5]);
        expect(items).toStrictEqual(listOf({ 0: 1, 2: 3, 4: 5 }));
    });

    it("closes the gaps of a list that loses one item to one of several keys", () => {
        const items = () => listOf({ 0: 1, 2: 3, 3: 4 });

        // JS-only: a list that loses an item is numbered again, where PHP keeps the keys that are left.
        expect(
            Path.forgetKeys({ a: items(), b: 1 }, ["a.0", "b"]),
        ).toStrictEqual({ a: [3, 4] });
        expect(Path.forgetKeys([items(), 1], ["0.0", 1])).toStrictEqual([
            [3, 4],
        ]);
    });

    it.each([
        ["forget-nested-keys", ["x", "b", "c"], [1, 2], ["x"]],
        ["forget-nested-keys-last-first", ["x", "b", "c"], [2, 1], ["x"]],
        [
            "forget-nested-keys-missing-index",
            listOf({ 1: "b", 2: "c" }),
            [1, 2],
            [],
        ],
        [
            "forget-nested-keys-missing-index-last-first",
            listOf({ 1: "b", 2: "c" }),
            [2, 1],
            [],
        ],
    ])("removes what each key named before the call: %s", (...row) => {
        const [, items, [first, second], left] = row;
        const before = items.slice();

        // docs/php-parity/Arr/missing-index.json, "forget-nested-keys", "forget-nested-keys-last-first",
        // "forget-nested-keys-missing-index", "forget-nested-keys-missing-index-last-first"
        expect(
            Path.forgetKeys({ a: items }, [`a.${first}`, `a.${second}`]),
        ).toStrictEqual({ a: left });
        expect(
            Path.forgetKeys([items], [`0.${first}`, `0.${second}`]),
        ).toStrictEqual([left]);
        expect(
            Path.forgetKeys({ a: new Map([["b", items]]) }, [
                `a.b.${first}`,
                `a.b.${second}`,
            ]),
        ).toStrictEqual({ a: new Map([["b", left]]) });
        expect(items).toStrictEqual(before);
    });

    it("removes from an item whose place in the list an earlier key would change", () => {
        const items = () => [{ b: 1 }, { b: 2, c: 3 }];

        // docs/php-parity/Arr/missing-index.json, "forget-nested-keys-below"
        expect(Path.forgetKeys({ a: items() }, ["a.0", "a.1.b"])).toStrictEqual(
            { a: [{ c: 3 }] },
        );
        expect(Path.forgetKeys([items()], ["0.0", "0.1.b"])).toStrictEqual([
            [{ c: 3 }],
        ]);
    });

    it("removes the right items when one index has two digits", () => {
        const items = Array.from({ length: 12 }, (_, index) => index);

        // docs/php-parity/Arr/missing-index.json, "forget-nested-keys-two-digits": PHP keeps the keys of the items that
        // are left, and this package numbers the list again.
        const left = [0, 1, 3, 4, 5, 6, 7, 8, 9, 11];

        expect(Path.forgetKeys({ a: items }, ["a.2", "a.10"])).toStrictEqual({
            a: left,
        });
        expect(Path.forgetKeys([items], ["0.2", "0.10"])).toStrictEqual([left]);
    });

    it("renumbers no list beside the one that loses items", () => {
        // JS-only: a list that loses no item keeps its missing index, as PHP leaves its keys alone.
        expect(
            Path.forgetKeys({ a: [numbers(), [1, 2, 3]] }, [
                "a.1.0",
                "a.1.1",
                "a.0.1",
            ]),
        ).toStrictEqual({ a: [numbers(), [3]] });
    });

    it("takes a list that the data holds twice for two lists", () => {
        const list = ["x", "b", "c"];

        // JS-only: PHP copies an array for each key that holds it.
        expect(
            Path.forgetKeys({ a: list, b: list }, ["a.0", "b.1", "a.1"]),
        ).toStrictEqual({ a: ["c"], b: ["x", "c"] });
        expect(list).toStrictEqual(["x", "b", "c"]);
    });

    it("gives no list that ends in missing indexes", () => {
        // JS-only: PHP has no missing index after the last item, so a new list leaves none.
        expect(Path.forgetKeys(open(), 1)).toStrictEqual(numbers());
        expect(Path.forgetKeys([open()], "0.1")).toStrictEqual(nested());
        expect(Path.forgetKeys({ a: open() }, "a.1")).toStrictEqual({
            a: numbers(),
        });
    });
});

describe("readItemPath", () => {
    it("reads each row that a * starts with, though a getter shortens the list meanwhile", () => {
        // JS-only: PHP walks a copy of the array, and has no getter in one.
        const rows: Array<{ name: string }> = [
            {
                get name() {
                    rows.pop();

                    return "a";
                },
            },
            { name: "b" },
        ];

        expect(Path.readItemPath(rows, "*.name")).toStrictEqual(["a", "b"]);
        expect(rows).toHaveLength(1);
    });
});

describe("pushWithPath", () => {
    it("writes a list where the index is missing, as it does past the end", () => {
        // docs/php-parity/Arr/missing-index.json, "get-no-default": a missing index holds nothing to add to.
        expect(Path.pushWithPath(numbers(), 1, 9)).toStrictEqual([1, [9], 3]);
        expect(Path.pushWithPath(nested(), "0.1", 9)).toStrictEqual([
            [1, [9], 3],
        ]);
    });

    it("keeps the gap of the list it adds to", () => {
        // docs/php-parity/Arr/missing-index.json, "push"
        expect(Path.pushWithPath(numbers(), null, 9)).toStrictEqual(
            listOf({ 0: 1, 2: 3, 3: 9 }),
        );
    });
});

describe.each<[name: string, flattenKeys: (data: unknown) => object]>([
    ["dotFlatten", Path.dotFlatten],
    ["dotFlattenArray", Path.dotFlattenArray],
])("%s", (_name, flattenKeys) => {
    it("gives no key to a missing index", () => {
        // docs/php-parity/Arr/missing-index.json, "dot-missing-index", "dot-nested"
        expect(flattenKeys(numbers())).toStrictEqual({ 0: 1, 2: 3 });
        expect(flattenKeys(nested())).toStrictEqual({ "0.0": 1, "0.2": 3 });
        // JS-only: PHP has no array of only missing indexes, so such a list stays whole, as an empty one does.
        expect(flattenKeys([gaps(2)])).toStrictEqual({ 0: gaps(2) });
    });
});

describe.each([
    ["dotFlattenArray", (items: unknown[]) => Path.dotFlattenArray([items])],
    [
        "dotFlattenObject",
        (items: unknown[]) => Path.dotFlattenObject({ 0: items }),
    ],
])("%s", (_, flatten) => {
    it("reads each item of a nested list once", () => {
        // JS-only: PHP has no getter on an index, which would run again for each read.
        const get = vi.fn(() => "b");
        const items: unknown[] = Object.defineProperty([], 0, {
            get,
            enumerable: true,
        });

        expect(flatten(items)).toStrictEqual({ "0.0": "b" });
        expect(get).toHaveBeenCalledTimes(1);
    });
});

describe("dotFlattenObject", () => {
    it("gives no key to a missing index", () => {
        // docs/php-parity/Arr/missing-index.json, "dot-nested", "dot-nested-later-start"
        expect(Path.dotFlattenObject({ a: numbers() })).toStrictEqual({
            "a.0": 1,
            "a.2": 3,
        });
        expect(Path.dotFlattenObject({ a: listOf({ 1: "b" }) })).toStrictEqual({
            "a.1": "b",
        });
        // JS-only: PHP has no array of only missing indexes, so such a list stays whole, as an empty one does.
        expect(Path.dotFlattenObject({ a: gaps(2) })).toStrictEqual({
            a: gaps(2),
        });
    });
});

describe("setMixedImmutable", () => {
    it("keeps the gap of the list it writes into", () => {
        const items = numbers();

        // docs/php-parity/Arr/missing-index.json, "set-missing-index"
        expect(Path.setMixedImmutable(items, 1, 9)).toStrictEqual([1, 9, 3]);
        // JS-only: a key that holds an item leaves the missing one beside it alone, as PHP leaves the keys 0 and 2.
        expect(Path.setMixedImmutable(items, 2, 9)).toStrictEqual(
            listOf({ 0: 1, 2: 9 }),
        );
        expect(Path.setMixedImmutable(nested(), "0.2", 9)).toStrictEqual([
            listOf({ 0: 1, 2: 9 }),
        ]);
        expect(items).toStrictEqual(numbers());
    });

    it("gives no list that ends in missing indexes", () => {
        // JS-only: PHP has no missing index after the last item, so a new list leaves none.
        expect(Path.setMixedImmutable([open()], "0.0", 9)).toStrictEqual([
            listOf({ 0: 9, 2: 3 }),
        ]);
    });
});

describe("setObjectValue", () => {
    it("keeps the gap of the list it writes into", () => {
        // docs/php-parity/Arr/missing-index.json, "set-missing-index"
        expect(Path.setObjectValue({ a: numbers() }, "a.1", 9)).toStrictEqual({
            a: [1, 9, 3],
        });
        // JS-only: a key that holds an item leaves the missing one beside it alone, as PHP leaves the keys 0 and 2.
        expect(Path.setObjectValue({ a: numbers() }, "a.2", 9)).toStrictEqual({
            a: listOf({ 0: 1, 2: 9 }),
        });
        // JS-only: PHP has no missing index after the last item, so a new list leaves none.
        expect(Path.setObjectValue({ a: open() }, "a.0", 9)).toStrictEqual({
            a: listOf({ 0: 9, 2: 3 }),
        });
    });
});

describe("setMixed", () => {
    it("keeps the gap of a list it copies from an unsafe key", () => {
        const items = open();

        // JS-only: "constructor" is no special key to PHP; the list under it is copied, so a write stays off a global.
        const result = Path.setMixed(
            [{ constructor: items }],
            "0.constructor.2",
            9,
        );

        expect(Path.getRaw(result, "0.constructor")).toStrictEqual({
            found: true,
            value: listOf({ 0: 1, 2: 9 }),
        });
        expect(items).toStrictEqual(open());
    });
});

describe("readItemPath", () => {
    it("reads no missing index under a wildcard", () => {
        // JS-only: data_get() walks the keys a PHP array holds, so it has no missing index to read.
        expect(Path.readItemPath({ tags: numbers() }, "tags.*")).toStrictEqual([
            1, 3,
        ]);
    });
});

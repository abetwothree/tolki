import * as Data from "@tolki/data";
import { describe, expect, it } from "vitest";

import {
    ItemsTarget,
    OrderedItemsTarget,
} from "../../path/__tests__/item-rows.js";

/** A collection that holds its integer keys out of ascending order. */
const collection = new OrderedItemsTarget([
    [2, "c"],
    [0, "a"],
    [1, "b"],
]);

/** An item that is itself a Map, which is neither merged nor flattened. */
const map = new Map([["a", 1]]);

/** Search the collection for a value, and list the keys the callback saw. The types reject the stand-in. */
const search = (
    method: typeof Data.dataFirst | typeof Data.dataLast,
    wanted: string,
): { keys: unknown[]; answer: unknown } => {
    const keys: unknown[] = [];
    const answer: unknown = Reflect.apply(method, undefined, [
        collection,
        (value: unknown, key: unknown) => {
            keys.push(key);

            return value === wanted;
        },
    ]);

    return { keys, answer };
};

describe("dataCollapse", () => {
    it.each([
        // docs/php-parity/Arr/nested-collection-order.json, "collapse-list"
        ["a list", [collection]],
        // docs/php-parity/Arr/nested-collection-order.json, "collapse-keyed"
        ["an object", { g: collection }],
    ])("merges the items of a collection in %s in stored order", (_, data) => {
        expect(Object.values(Data.dataCollapse(data))).toStrictEqual([
            "c",
            "a",
            "b",
        ]);
    });

    it.each([
        ["a list", [collection, { x: 1 }]],
        ["an object", { g: collection, h: { x: 1 } }],
    ])("renumbers a collection's integer keys in %s", (_, data) => {
        // docs/php-parity/Arr/nested-collection-order.json, "collapse-with-array"
        expect(Data.dataCollapse(data)).toStrictEqual({
            0: "c",
            1: "a",
            2: "b",
            x: 1,
        });
    });

    it.each([
        ["a list", [map, { x: 1 }]],
        ["an object", { g: map, h: { x: 1 } }],
    ])("still skips an item of %s that is itself a Map", (_, data) => {
        // JS-only: PHP has no Map; only one that holds a collection's items is merged.
        expect(Data.dataCollapse(data)).toStrictEqual({ x: 1 });
    });
});

describe("dataFlatten", () => {
    it.each([
        // docs/php-parity/Arr/nested-collection-order.json, "flatten-list"
        ["a list", [collection]],
        // docs/php-parity/Arr/nested-collection-order.json, "flatten-keyed"
        ["an object", { g: collection }],
    ])("flattens a collection in %s in stored order", (_, data) => {
        expect(Data.dataFlatten(data)).toStrictEqual(["c", "a", "b"]);
    });

    it.each([
        ["a list", [collection]],
        ["an object", { g: collection }],
    ])("flattens a collection in %s at the last level of depth", (_, data) => {
        // docs/php-parity/Arr/nested-collection-order.json, "flatten-depth-1"
        expect(Data.dataFlatten(data, 1)).toStrictEqual(["c", "a", "b"]);
    });

    it.each([
        ["a list", [new ItemsTarget([collection, "z"])]],
        ["an object", { g: new ItemsTarget([collection, "z"]) }],
    ])("flattens a collection inside a collection in %s", (_, data) => {
        // docs/php-parity/Arr/nested-collection-order.json, "flatten-collection-in-collection"
        expect(Data.dataFlatten(data)).toStrictEqual(["c", "a", "b", "z"]);
    });

    it.each([
        ["a list", [map]],
        ["an object", { g: map }],
    ])("keeps an item of %s that is itself a Map as one value", (_, data) => {
        // JS-only: PHP has no Map; only one that holds a collection's items is flattened.
        const flattened: unknown[] = Data.dataFlatten(data);

        expect(flattened).toHaveLength(1);
        expect(flattened[0]).toBe(map);
    });
});

describe("dataMapSpread", () => {
    it("spreads the items of a collection in a list, then the index", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "mapSpread-list"
        expect(
            Data.dataMapSpread([collection], (...args: unknown[]) => args),
        ).toStrictEqual([["c", "a", "b", 0]]);
    });

    it("spreads the items of a collection in an object, then the key", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "mapSpread-keyed"
        expect(
            Data.dataMapSpread({ g: collection }, (...args: unknown[]) => args),
        ).toStrictEqual({ g: ["c", "a", "b", "g"] });
    });
});

describe("dataFirst", () => {
    it("gives the item a collection holds first", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "first-collection"
        expect(Reflect.apply(Data.dataFirst, undefined, [collection])).toBe(
            "c",
        );
    });

    // docs/php-parity/Arr/nested-collection-order.json, "first-callback"; a later match sees every key before it.
    it.each([
        ["a", [2, 0]],
        ["b", [2, 0, 1]],
    ])(
        "hands the keys to a callback in stored order, up to %s",
        (wanted, keys) => {
            expect(search(Data.dataFirst, wanted)).toStrictEqual({
                keys,
                answer: wanted,
            });
        },
    );
});

describe("dataLast", () => {
    it("gives the item a collection holds last", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "last-collection"
        expect(Reflect.apply(Data.dataLast, undefined, [collection])).toBe("b");
    });

    it("hands the keys to a callback from the last one stored", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "last-callback"
        expect(search(Data.dataLast, "a")).toStrictEqual({
            keys: [1, 0],
            answer: "a",
        });
    });
});

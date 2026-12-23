import * as Data from "@tolki/data";
import { describe, expect, it } from "vitest";

import {
    ItemsTarget,
    mapItem,
    OrderedItemsTarget,
    outOfOrder,
    searchOutOfOrder,
} from "../../path/__tests__/item-rows.js";

const collection = outOfOrder();

// What collect({ 3: "b", 7: "a" }).sort() holds, which all() lists as b, a.
const sorted = new OrderedItemsTarget([
    [7, "a"],
    [3, "b"],
]);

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
        ["a list", [mapItem, { x: 1 }]],
        ["an object", { g: mapItem, h: { x: 1 } }],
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
        ["a list", [mapItem]],
        ["an object", { g: mapItem }],
    ])("keeps an item of %s that is itself a Map as one value", (_, data) => {
        // JS-only: PHP has no Map; only one that holds a collection's items is flattened.
        const flattened: unknown[] = Data.dataFlatten(data);

        expect(flattened).toHaveLength(1);
        expect(flattened[0]).toBe(mapItem);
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

describe("dataCombine", () => {
    it.each([
        ["a list", ["first", "second"]],
        ["an object", { x: "first", y: "second" }],
    ])(
        "pairs %s of keys with a collection's values in stored order",
        (_, keys) => {
            // docs/php-parity/Collection/integer-key-order.json, "combine-sorted"
            const combined: unknown = Reflect.apply(
                Data.dataCombine,
                undefined,
                [keys, sorted],
            );

            expect(Object.entries(combined as object)).toStrictEqual([
                ["first", "a"],
                ["second", "b"],
            ]);
        },
    );
});

describe("dataFirst", () => {
    it("gives the item a collection holds first", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "first-collection"
        expect(Reflect.apply(Data.dataFirst, undefined, [collection])).toBe(
            "c",
        );
    });

    it.each([
        // docs/php-parity/Arr/nested-collection-order.json, "first-callback"
        ["a", [2, 0]],
        // docs/php-parity/Arr/nested-collection-order.json, "first-callback-later"
        ["b", [2, 0, 1]],
    ])(
        "hands the keys to a callback in stored order, up to %s",
        (wanted, keys) => {
            expect(searchOutOfOrder(Data.dataFirst, wanted)).toStrictEqual({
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
        expect(searchOutOfOrder(Data.dataLast, "a")).toStrictEqual({
            keys: [1, 0],
            answer: "a",
        });
    });
});

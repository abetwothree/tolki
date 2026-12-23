import * as Obj from "@tolki/obj";
import { describe, expect, it } from "vitest";

import {
    EnumerableMap,
    ItemsTarget,
    mapItem,
    MapItemsTarget,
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

describe("collapse", () => {
    it("merges a collection's items in stored order", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "collapse-keyed"
        expect(Object.values(Obj.collapse({ g: collection }))).toStrictEqual([
            "c",
            "a",
            "b",
        ]);
    });

    it("renumbers a collection's integer keys beside a keyed item", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "collapse-with-array"
        expect(Obj.collapse({ g: collection, h: { x: 1 } })).toStrictEqual({
            0: "c",
            1: "a",
            2: "b",
            x: 1,
        });
    });

    it("still skips an item that is itself a Map", () => {
        // JS-only: PHP has no Map; only one that holds a collection's items is merged.
        expect(Obj.collapse({ g: mapItem, h: { x: 1 } })).toStrictEqual({
            x: 1,
        });
    });

    it("merges the Map another class's all() gives", () => {
        // JS-only: PHP has no Map; one that holds a collection's items stands for a keyed array.
        expect(Obj.collapse({ g: new MapItemsTarget() })).toStrictEqual({
            0: "c",
            1: "a",
        });
    });

    it("reads a Map with an all() method through that", () => {
        // JS-only: PHP has no Map; an all() method makes one a collection, whose items it gives.
        expect(
            Obj.collapse({ g: new EnumerableMap([["x", "z"]]) }),
        ).toStrictEqual({ 0: "c", 1: "a" });
    });
});

describe("combine", () => {
    it("pairs the keys with a collection's values in stored order", () => {
        // docs/php-parity/Collection/integer-key-order.json, "combine-sorted"
        expect(
            Object.entries(Obj.combine({ x: "first", y: "second" }, sorted)),
        ).toStrictEqual([
            ["first", "a"],
            ["second", "b"],
        ]);
    });

    it("takes the keys from a collection's values in stored order", () => {
        // docs/php-parity/Collection/integer-key-order.json, "combine-sorted-keys"
        expect(
            Object.entries(Obj.combine(sorted, ["first", "second"])),
        ).toStrictEqual([
            ["a", "first"],
            ["b", "second"],
        ]);
    });
});

describe("first", () => {
    it("gives the item a collection holds first", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "first-collection"
        expect(Reflect.apply(Obj.first, undefined, [collection])).toBe("c");
    });

    it.each([
        // docs/php-parity/Arr/nested-collection-order.json, "first-callback"
        ["a", [2, 0]],
        // docs/php-parity/Arr/nested-collection-order.json, "first-callback-later"
        ["b", [2, 0, 1]],
    ])(
        "hands the keys to a callback in stored order, up to %s",
        (wanted, keys) => {
            expect(searchOutOfOrder(Obj.first, wanted)).toStrictEqual({
                keys,
                answer: wanted,
            });
        },
    );
});

describe("last", () => {
    it("gives the item a collection holds last", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "last-collection"
        expect(Reflect.apply(Obj.last, undefined, [collection])).toBe("b");
    });

    it("hands the keys to a callback from the last one stored", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "last-callback"
        expect(searchOutOfOrder(Obj.last, "a")).toStrictEqual({
            keys: [1, 0],
            answer: "a",
        });
    });
});

describe("flatten", () => {
    it("flattens a collection's items in stored order", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "flatten-keyed"
        expect(Obj.flatten({ g: collection })).toStrictEqual(["c", "a", "b"]);
    });

    it("flattens a collection's items in stored order at the last level of depth", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "flatten-depth-1"
        expect(Obj.flatten({ g: collection }, 1)).toStrictEqual([
            "c",
            "a",
            "b",
        ]);
    });

    it("flattens a collection inside a collection in stored order", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "flatten-collection-in-collection"
        expect(
            Obj.flatten({ g: new ItemsTarget([collection, "z"]) }),
        ).toStrictEqual(["c", "a", "b", "z"]);
    });

    it("keeps an item that is itself a Map as one value", () => {
        // JS-only: PHP has no Map; only one that holds a collection's items is flattened.
        const flattened = Obj.flatten({ g: mapItem });

        expect(flattened).toHaveLength(1);
        expect(flattened[0]).toBe(mapItem);
    });

    it("flattens the Map another class's all() gives", () => {
        // JS-only: PHP has no Map; one that holds a collection's items stands for a keyed array.
        expect(Obj.flatten({ g: new MapItemsTarget() })).toStrictEqual([
            "c",
            "a",
        ]);
    });

    it("reads a Map with an all() method through that", () => {
        // JS-only: PHP has no Map; an all() method makes one a collection, whose items it gives.
        expect(
            Obj.flatten({ g: new EnumerableMap([["x", "z"]]) }),
        ).toStrictEqual(["c", "a"]);
    });
});

describe("mapSpread", () => {
    it("spreads a collection's items in stored order, then the key", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "mapSpread-keyed"
        expect(
            Obj.mapSpread({ g: collection }, (...args: unknown[]) => args),
        ).toStrictEqual({ g: ["c", "a", "b", "g"] });
    });
});

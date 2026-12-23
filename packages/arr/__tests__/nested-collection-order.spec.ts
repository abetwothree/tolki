import * as Arr from "@tolki/arr";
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
    method: typeof Arr.first | typeof Arr.last,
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

describe("collapse", () => {
    it("merges a collection's items in stored order", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "collapse-list"
        expect(Object.values(Arr.collapse([collection]))).toStrictEqual([
            "c",
            "a",
            "b",
        ]);
    });

    it("renumbers a collection's integer keys beside a keyed item", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "collapse-with-array"
        expect(Arr.collapse([collection, { x: 1 }])).toStrictEqual({
            0: "c",
            1: "a",
            2: "b",
            x: 1,
        });
    });

    it("still skips an item that is itself a Map", () => {
        // JS-only: PHP has no Map; only one that holds a collection's items is merged.
        expect(Arr.collapse([map, { x: 1 }])).toStrictEqual({ x: 1 });
    });
});

describe("first", () => {
    it("gives the item a collection holds first", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "first-collection"
        expect(Reflect.apply(Arr.first, undefined, [collection])).toBe("c");
    });

    // docs/php-parity/Arr/nested-collection-order.json, "first-callback"; a later match sees every key before it.
    it.each([
        ["a", [2, 0]],
        ["b", [2, 0, 1]],
    ])(
        "hands the keys to a callback in stored order, up to %s",
        (wanted, keys) => {
            expect(search(Arr.first, wanted)).toStrictEqual({
                keys,
                answer: wanted,
            });
        },
    );
});

describe("last", () => {
    it("gives the item a collection holds last", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "last-collection"
        expect(Reflect.apply(Arr.last, undefined, [collection])).toBe("b");
    });

    it("hands the keys to a callback from the last one stored", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "last-callback"
        expect(search(Arr.last, "a")).toStrictEqual({
            keys: [1, 0],
            answer: "a",
        });
    });
});

describe("flatten", () => {
    it("flattens a collection's items in stored order", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "flatten-list"
        expect(Arr.flatten([collection])).toStrictEqual(["c", "a", "b"]);
    });

    it("flattens a collection's items in stored order at the last level of depth", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "flatten-depth-1"
        expect(Arr.flatten([collection], 1)).toStrictEqual(["c", "a", "b"]);
    });

    it("flattens a collection inside a collection in stored order", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "flatten-collection-in-collection"
        expect(Arr.flatten([new ItemsTarget([collection, "z"])])).toStrictEqual(
            ["c", "a", "b", "z"],
        );
    });

    it("keeps an item that is itself a Map as one value", () => {
        // JS-only: PHP has no Map; only one that holds a collection's items is flattened.
        const flattened = Arr.flatten([map]);

        expect(flattened).toHaveLength(1);
        expect(flattened[0]).toBe(map);
    });
});

describe("mapSpread", () => {
    it("spreads a collection's items in stored order, then the index", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "mapSpread-list"
        expect(
            Arr.mapSpread([collection], (...args: unknown[]) => args),
        ).toStrictEqual([["c", "a", "b", 0]]);
    });
});

import { enumerableItems } from "@tolki/path";
import { describe, expect, it } from "vitest";

import { ItemsTarget, OrderedItemsTarget } from "./item-rows.js";

/** A collection that holds its integer keys out of ascending order. */
function outOfOrder(): OrderedItemsTarget {
    return new OrderedItemsTarget([
        [2, "c"],
        [0, "a"],
        [1, "b"],
    ]);
}

/** A subclass whose `all()` hides the key 0. */
class HidingTarget extends OrderedItemsTarget {
    override all(): Record<string, unknown> {
        const shown = { ...(super.all() as Record<string, unknown>) };
        delete shown["0"];

        return shown;
    }
}

describe("enumerableItems", () => {
    it("gives a collection's items in stored order", () => {
        // JS-only: a plain object lists integer keys ascending, so the order comes back in a Map.
        expect([
            ...(enumerableItems(outOfOrder()) as Map<string, string>),
        ]).toEqual([
            ["2", "c"],
            ["0", "a"],
            ["1", "b"],
        ]);
    });

    it.each([
        ["a list", new ItemsTarget(["a"])],
        ["a string-keyed collection", new ItemsTarget({ x: 1 })],
        ["a collection without entriesInOrder()", new ItemsTarget({ 2: "c" })],
        [
            "a string-keyed collection that keeps its order",
            new OrderedItemsTarget([["x", 1]]),
        ],
    ])("gives %s as all() does", (_, target) => {
        // JS-only: all() already holds the order, so nothing is copied.
        expect(enumerableItems(target)).toBe(target.all());
    });

    it.each([
        ["a Map", new Map([[2, "c"]])],
        ["an array", ["a"]],
        ["a plain object", { all: 1 }],
        ["a plain object with an all() method", { all: () => [1] }],
        ["null", null],
    ])("gives %s back as it is", (_, value) => {
        // JS-only: only an Enumerable hands out its items through all(); a plain object is data.
        expect(enumerableItems(value)).toBe(value);
    });

    it("follows a subclass's own all()", () => {
        // JS-only: a key all() hides stays hidden, and the rest keep their stored order.
        const items = enumerableItems(
            new HidingTarget([
                [2, "c"],
                [0, "a"],
                [1, "b"],
            ]),
        );

        expect([...(items as Map<string, string>)]).toEqual([
            ["2", "c"],
            ["1", "b"],
        ]);
    });
});

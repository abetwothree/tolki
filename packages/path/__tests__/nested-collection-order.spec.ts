import { enumerableItems, isNestedArray } from "@tolki/path";
import { describe, expect, it } from "vitest";

import {
    EnumerableMap,
    ItemsTarget,
    mapItem,
    MapItemsTarget,
    OrderedItemsTarget,
    outOfOrder,
} from "./item-rows.js";

/** A subclass whose `all()` hides the key 0. */
class HidingTarget extends OrderedItemsTarget {
    override all(): Record<string, unknown> {
        const shown = { ...(super.all() as Record<string, unknown>) };
        delete shown["0"];

        return shown;
    }
}

/** A collection whose items hold their order themselves, so its `orderedEntries()` gives nothing. */
class SelfOrderedTarget extends ItemsTarget {
    orderedEntries(): undefined {
        return undefined;
    }

    entriesInOrder(): [string, unknown][] {
        return Object.entries(this.all());
    }
}

/** A class whose member of that name gives something other than entries. */
class OtherAnswerTarget extends ItemsTarget {
    orderedEntries(): string {
        return "a to z";
    }
}

/** A class of another kind, which uses the name orderedEntries() for data of its own. */
class RecordsTarget extends ItemsTarget {
    orderedEntries(): unknown[] {
        return [["2", "c"], { id: 1 }];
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
        ["a collection without orderedEntries()", new ItemsTarget({ 2: "c" })],
        [
            "a collection that holds its own order",
            new SelfOrderedTarget({ 2: "c" }),
        ],
        [
            "a collection whose orderedEntries() gives no list",
            new OtherAnswerTarget({ 2: "c" }),
        ],
        [
            "a collection whose orderedEntries() lists a record among pairs",
            new RecordsTarget({ 2: "c" }),
        ],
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

describe("isNestedArray", () => {
    /** Ask about an item the way flatten() and collapse() do, with the items it gave. */
    const asked = (item: unknown) => isNestedArray(enumerableItems(item), item);

    it.each([
        ["a list", ["a"]],
        ["a plain object", { x: 1 }],
        ["a plain object with an all() method", { all: () => 1 }],
        ["a collection of a list", new ItemsTarget(["a"])],
        ["a collection of a record", new ItemsTarget({ x: 1 })],
        ["a collection with an order of its own", outOfOrder()],
        ["a collection that gives a Map", new MapItemsTarget()],
        ["a Map whose all() gives a list", new EnumerableMap()],
    ])("walks %s", (_, item) => {
        // JS-only: a plain object models a PHP array, and a Map from enumerableItems() holds a collection's items.
        expect(asked(item)).toBe(true);
    });

    it.each([
        ["a Map", mapItem],
        ["a Set", new Set(["a"])],
        ["a Date", new Date(0)],
        ["a string", "a"],
        ["null", null],
        ["undefined", undefined],
    ])("keeps %s whole", (_, item) => {
        // JS-only: PHP has no Map; an item that is itself one stays an object, as a Date does.
        expect(asked(item)).toBe(false);
    });
});

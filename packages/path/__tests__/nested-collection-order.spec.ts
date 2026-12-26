import {
    enumerableItems,
    getNestedValue,
    getRaw,
    hasPath,
    isNestedArray,
    pushWithPath,
    readLiteralKey,
    storedItems,
    walkedItems,
} from "@tolki/path";
import { InvalidArgumentException } from "@tolki/utils";
import { describe, expect, it } from "vitest";

import {
    EnumerableMap,
    FirstTwoTarget,
    heldPushRows,
    ItemsTarget,
    mapItem,
    MapItemsTarget,
    OrderedItemsTarget,
    outOfOrder,
    PublicUserTarget,
    refusedPushRows,
    Repository,
    StoredItemsTarget,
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

describe("storedItems", () => {
    it("gives the items that a loop sees, with those that all() leaves out", () => {
        // docs/php-parity/Arr/subclass-all.json, "first-callback": both items, each under its key.
        const user = storedItems(
            new PublicUserTarget([
                ["id", 1],
                ["secret", "x"],
            ]),
        );

        // JS-only: a Map stands for the PHP array, since a plain object could not hold every order.
        expect(user).toBeInstanceOf(Map);
        expect([...(user as Map<string, unknown>)]).toStrictEqual([
            ["id", 1],
            ["secret", "x"],
        ]);
    });

    it("gives a list when the keys run from 0", () => {
        // docs/php-parity/Arr/subclass-all.json, "every-first-two": three items under the keys 0, 1 and 2.
        expect(storedItems(new FirstTwoTarget([1, 2, 3]))).toStrictEqual([
            1, 2, 3,
        ]);
    });

    it("gives an empty list for no items", () => {
        // JS-only: an empty PHP array is a list, and so is an empty one here.
        expect(storedItems(new PublicUserTarget([]))).toStrictEqual([]);
    });

    it("copies nothing when no class has an all() of its own", () => {
        const items = { x: 1 };

        class Plain extends ItemsTarget {
            entriesInOrder(): unknown {
                throw new Error("entriesInOrder() was called");
            }
        }

        class Named extends Plain {}

        // JS-only: PHP copies an array when it is written to, so a loop costs no copy there.
        expect(storedItems(new Plain(items))).toBe(items);
        expect(storedItems(new Named(items))).toBe(items);
        expect([
            ...(storedItems(
                new StoredItemsTarget([
                    [2, "c"],
                    [0, "a"],
                ]),
            ) as Map<string, unknown>),
        ]).toStrictEqual([
            ["2", "c"],
            ["0", "a"],
        ]);
    });

    it("reads past an all() that an instance got for itself", () => {
        const target = Object.assign(new StoredItemsTarget([["x", 1]]), {
            all: () => ({}),
        });

        // JS-only: a PHP object cannot be given a method of its own.
        expect([
            ...(storedItems(target) as Map<string, unknown>),
        ]).toStrictEqual([["x", 1]]);
    });

    it("reads what a subclass stores that wraps entriesInOrder() too", () => {
        class Wrapping extends PublicUserTarget {
            override entriesInOrder(): [number | string, unknown][] {
                return super.entriesInOrder().toReversed();
            }
        }

        const user = new Wrapping([
            ["id", 1],
            ["secret", "x"],
        ]);

        // JS-only: PHP reads the items themselves, and has no such method for a subclass to wrap.
        expect([...(storedItems(user) as Map<string, unknown>)]).toStrictEqual([
            ["secret", "x"],
            ["id", 1],
        ]);
    });

    it("follows all() of a class that is no collection", () => {
        /** A class without offsetGet(), whose entriesInOrder() is data of its own. */
        class Ledger {
            all() {
                return { shown: 1 };
            }

            entriesInOrder() {
                return [["page", 1]];
            }
        }

        class Archive extends Ledger {
            override all() {
                return { shown: 2 };
            }
        }

        // JS-only: a class of another kind may use the name for data of its own.
        expect(storedItems(new Archive())).toStrictEqual({ shown: 2 });
    });

    it.each<[string, unknown]>([
        ["a number", 1],
        ["a list with a record among its pairs", [["x", 1], { id: 1 }]],
        ["a list that misses an index", Object.assign([], { 1: ["x", 1] })],
    ])("follows all() when entriesInOrder() is or gives %s", (_, answer) => {
        class Reports extends ItemsTarget {
            entriesInOrder(): unknown {
                return answer;
            }
        }

        class Shown extends Reports {
            override all() {
                return { shown: 1 };
            }
        }

        const field = Object.assign(new ItemsTarget({ x: 1 }), {
            entriesInOrder: answer,
        });

        // JS-only: a class of another kind may use the name for data of its own.
        expect(storedItems(new Shown({ x: 1 }))).toStrictEqual({ shown: 1 });
        expect(storedItems(field)).toStrictEqual({ x: 1 });
    });

    it("gives what all() does for a collection without entriesInOrder()", () => {
        // JS-only: only a Collection lists its stored entries, so for any other Enumerable all() is all there is.
        expect(storedItems(new HidingTarget([["x", 1]]))).toStrictEqual({
            x: 1,
        });
        expect(storedItems(new MapItemsTarget())).toStrictEqual(
            new Map([
                [2, "c"],
                [0, "a"],
            ]),
        );
    });

    it.each([
        ["a Map", new Map([[2, "c"]])],
        ["an array", ["a"]],
        ["a plain object", { all: () => [1] }],
        ["null", null],
    ])("gives %s back as it is", (_, value) => {
        // JS-only: only an Enumerable holds items of its own.
        expect(storedItems(value)).toBe(value);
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

describe("a path through a collection", () => {
    const user = () =>
        new PublicUserTarget([
            ["id", 1],
            ["secret", "x"],
        ]);

    it("reads an item that all() leaves out", () => {
        // docs/php-parity/Arr/subclass-all.json, "get-item"
        expect(getNestedValue({ user: user() }, "user.secret")).toBe("x");
        expect(getRaw([user()], "0.secret")).toEqual({
            found: true,
            value: "x",
        });

        // docs/php-parity/Arr/subclass-all.json, "has-item"
        expect(hasPath([user()], "0.secret")).toBe(true);
    });

    it("misses a key that the collection does not hold", () => {
        // JS-only: a JavaScript object shows the fields of its class, where PHP's are protected.
        expect(getNestedValue({ user: user() }, "user.entries")).toBe(
            undefined,
        );
        expect(getRaw([user()], "0.entries")).toEqual({ found: false });
        expect(hasPath([user()], "0.entries")).toBe(false);
    });
});

describe("readLiteralKey", () => {
    it("reads a collection by the keys it holds", () => {
        // docs/php-parity/Arr/subclass-all.json, "get-first-two"
        expect(readLiteralKey(new FirstTwoTarget([1, 2, 3]), "2")).toEqual({
            found: true,
            value: 3,
        });
    });

    it("tells a missing key from one that holds undefined", () => {
        // JS-only: PHP has no undefined.
        expect(readLiteralKey({ a: undefined }, "a")).toEqual({
            found: true,
            value: undefined,
        });
        expect(readLiteralKey({ a: undefined }, "b")).toEqual({ found: false });
    });

    it("reads a Map by the key PHP stores", () => {
        const items = new Map([[2, "c"]]);

        // JS-only: a Map stands for a PHP array, so its own members are no keys.
        expect(readLiteralKey(items, "2")).toEqual({ found: true, value: "c" });
        expect(readLiteralKey(items, "size")).toEqual({ found: false });
    });
});

describe("pushWithPath", () => {
    it.each(heldPushRows)(
        "puts a copy of the array in a collection in its place: %s",
        (_, path, make, kept) => {
            const held = make();
            const list: unknown[] = [held];

            // docs/php-parity/Arr/subclass-all.json, "push-held-list" and each other row of `heldPushRows`
            expect(pushWithPath(list, `0.${path}`, "b")).toBe(list);
            expect(list).toStrictEqual([kept]);
            expect(held).toStrictEqual(make());
        },
    );

    it.each(refusedPushRows)(
        "leaves the collection in the list when it refuses what the path holds: %s",
        (_, make) => {
            const held = make();
            const list: unknown[] = [held];

            // Arr.php::push reads the array before Arr.php::set writes anything.
            expect(() => pushWithPath(list, "0.tags", "b")).toThrow(
                InvalidArgumentException,
            );
            expect(list[0]).toBe(held);
        },
    );
});

describe("walkedItems", () => {
    it("gives the items of a collection that a loop sees", () => {
        // docs/php-parity/Arr/subclass-all.json, "every-first-two": three items under the keys 0, 1 and 2.
        expect(walkedItems(new FirstTwoTarget([1, 2, 3]))).toStrictEqual([
            1, 2, 3,
        ]);
    });

    it("gives any other value as it is", () => {
        const repository = new Repository();
        const items = [1];

        // JS-only: a class whose all() has nothing to do with Laravel's is not asked for it.
        expect(walkedItems(repository)).toBe(repository);
        expect(walkedItems(items)).toBe(items);
        expect(walkedItems(null)).toBeNull();
    });
});

import { collect, Collection, type CollectionShape } from "@tolki/collection";
import { describe, expect, it } from "vitest";

/** The PHP array `[2 => 'c', 0 => 'a', 1 => 'b']`, which only a Map expresses in JS. */
const outOfOrder = () =>
    collect(
        new Map([
            [2, "c"],
            [0, "a"],
            [1, "b"],
        ]),
    );

/** A collection's keys and values, in the order it holds them. */
const order = <
    TValue,
    TKey extends PropertyKey,
    TShape extends CollectionShape,
>(
    collection: Collection<TValue, TKey, TShape>,
) => ({ keys: collection.keys().all(), values: collection.values().all() });

/** Wrap a collection in a proxy that hears each assignment to it or to its items. */
const watch = <TTarget extends object>(
    target: TTarget,
    heard: () => void,
): TTarget =>
    new Proxy(target, {
        get: (object, key, receiver) => {
            const value: unknown = Reflect.get(object, key, receiver);

            return key === "items" ? watch(value as object, heard) : value;
        },
        set: (object, key, value) => {
            const written = Reflect.set(object, key, value);
            heard();

            return written;
        },
    });

type Numbers = Collection<number, string | number, "keyed">;

/** The PHP array `[7 => 1, 5 => 2]`, whose order a plain object cannot hold. */
const numbersOutOfOrder = (): Numbers =>
    collect(
        new Map<string | number, number>([
            [7, 1],
            [5, 2],
        ]),
    );

/** A collection whose plain object holds the order, and one that stores it. */
const backings: Array<[string, () => Numbers]> = [
    [
        "a plain object",
        () => collect<Record<string | number, number>>({ a: 1 }),
    ],
    ["a Map", numbersOutOfOrder],
];

/** The order a listener reads on each assignment that a write makes. */
const ordersHeard = (
    collection: Numbers,
    write: (watched: Numbers) => unknown,
) => {
    const heard: unknown[] = [];
    write(watch(collection, () => heard.push(order(collection))));

    return heard;
};

type Rows = Collection<{ id: number; n: string }, number, "keyed">;

/** Rows under the keys 2, 0 and 1, the last of which repeats the first row's id. */
const rowsOutOfOrder = (): Rows =>
    collect(
        new Map([
            [2, { id: 1, n: "c" }],
            [0, { id: 2, n: "a" }],
            [1, { id: 1, n: "b" }],
        ]),
    );

type Marked = Collection<string, string | number, "keyed">;

const marker = Symbol("marker");

/** A collection with a stored order, which lists no symbol key, and an item under one. */
const symbolBesideOrder = (): Marked =>
    collect(
        new Map<PropertyKey, string>([
            [2, "c"],
            [0, "a"],
            [marker, "s"],
        ]),
    );

/** A collection whose plain object holds the order, and an item under a symbol key. */
const symbolBesideObject = (): Marked =>
    collect<Record<PropertyKey, string>>({ 0: "a", [marker]: "s" });

/** What a merge starts from and takes in, each time with an item under a symbol key. */
const symbolMerges: Array<[string, () => Marked, string[]]> = [
    ["nothing into a stored order", symbolBesideOrder, []],
    ["an item into a stored order", symbolBesideOrder, ["z"]],
    ["nothing into a plain object", symbolBesideObject, []],
    ["an item into a plain object", symbolBesideObject, ["z"]],
];

/** A subclass whose `all()` hides the key 0. */
class Hiding extends Collection<string, number, "keyed"> {
    override all() {
        const shown = { ...super.all() };
        delete shown[0];

        return shown;
    }
}

const hidingOutOfOrder = () =>
    new Hiding(
        new Map([
            [2, "c"],
            [0, "a"],
            [1, "b"],
        ]),
    );

describe("constructor", () => {
    it("keeps a negative key where the Map holds it", () => {
        const collection = collect(
            new Map([
                [2, "c"],
                [-1, "n"],
                [0, "a"],
            ]),
        );

        // docs/php-parity/Collection/integer-key-order.json, "keys-negative"
        expect(order(collection)).toStrictEqual({
            keys: [2, -1, 0],
            values: ["c", "n", "a"],
        });
    });

    it.each([4294967294, 4294967295, 4294967296])(
        "keeps the key %d ahead of a smaller one",
        (key) => {
            const collection = collect(
                new Map([
                    [key, "big"],
                    [0, "a"],
                ]),
            );

            // docs/php-parity/Collection/integer-key-order.json, "keys-past-index-limit"
            expect(order(collection)).toStrictEqual({
                keys: [key, 0],
                values: ["big", "a"],
            });
        },
    );

    it("keeps a key with a leading zero between integer keys", () => {
        const collection = collect(
            new Map<string | number, string>([
                [2, "c"],
                ["01", "a"],
                [0, "b"],
            ]),
        );

        // docs/php-parity/Collection/integer-key-order.json, "keys-leading-zero"
        expect(order(collection)).toStrictEqual({
            keys: [2, "01", 0],
            values: ["c", "a", "b"],
        });
    });

    it('keeps the key "-0" apart from 0', () => {
        const collection = collect(
            new Map<string | number, string>([
                [1, "a"],
                ["-0", "b"],
                [0, "c"],
            ]),
        );

        // docs/php-parity/Collection/integer-key-order.json, "keys-minus-zero"
        expect(order(collection)).toStrictEqual({
            keys: [1, "-0", 0],
            values: ["a", "b", "c"],
        });
    });

    it("keeps integer keys behind a string key", () => {
        const collection = collect(
            new Map<string | number, string>([
                ["x", "a"],
                [5, "b"],
                [0, "c"],
            ]),
        );

        // docs/php-parity/Collection/integer-key-order.json, "keys-integer-after-string"
        expect(order(collection)).toStrictEqual({
            keys: ["x", 5, 0],
            values: ["a", "b", "c"],
        });
    });

    it("keeps the order of the other keys beside a symbol key", () => {
        const marker = Symbol("marker");
        const collection = collect(
            new Map<symbol | number, string>([
                [2, "c"],
                [marker, "s"],
                [0, "a"],
            ]),
        );

        // JS-only: PHP has no symbol key, so it stays out of keys() and values().
        expect(order(collection)).toStrictEqual({
            keys: [2, 0],
            values: ["c", "a"],
        });
    });

    it("gives a copy of a collection an order of its own", () => {
        const source = outOfOrder();
        const copy = collect(source).forget(0);

        // JS-only: a PHP array is copied by value, where a shared order would let the copy write to its source.
        expect(order(copy).keys).toStrictEqual([2, 1]);
        expect(order(source).keys).toStrictEqual([2, 0, 1]);
    });

    it("carries the order into a subclass and back", () => {
        class Named extends Collection<string, number, "keyed"> {}
        const named = new Named(outOfOrder());

        // JS-only: the order lives beside the items here, where a PHP array holds its own.
        expect(order(named).keys).toStrictEqual([2, 0, 1]);
        expect(order(named.concat([])).keys).toStrictEqual([2, 0, 1]);
        expect(order(collect(named)).keys).toStrictEqual([2, 0, 1]);
    });

    it("lists no order among its own keys", () => {
        // JS-only: a listed order would show up wherever code compares or walks the collection's fields.
        expect(Object.keys(outOfOrder())).not.toContain("keyOrder");
    });

    it("keeps no order for a subclass whose all() gives a list", () => {
        class Listed extends Collection<string, number, "keyed"> {
            override all(): never {
                return Object.values(super.all()) as never;
            }
        }
        const collection = collect(
            new Listed(
                new Map([
                    [7, "a"],
                    [5, "b"],
                ]),
            ),
        );
        collection.pop();

        // JS-only: a list with a stored order would turn into a record on the first pop().
        expect(Array.isArray(collection.all())).toBe(true);
    });
});

describe("put", () => {
    it("adds a new integer key last", () => {
        // docs/php-parity/Collection/integer-key-order.json, "put-new"
        expect(order(outOfOrder().put(5, "z"))).toStrictEqual({
            keys: [2, 0, 1, 5],
            values: ["c", "a", "b", "z"],
        });
    });

    it("leaves an existing key in its place", () => {
        // docs/php-parity/Collection/integer-key-order.json, "put-existing"
        expect(order(outOfOrder().put(0, "A"))).toStrictEqual({
            keys: [2, 0, 1],
            values: ["c", "A", "b"],
        });
    });

    it("adds an integer key after a string key", () => {
        // docs/php-parity/Collection/integer-key-order.json, "put-integer-after-string"
        expect(order(collect({ x: "a" }).put(0, "b"))).toStrictEqual({
            keys: ["x", 0],
            values: ["a", "b"],
        });
    });

    it("equals a collection built with the same entries", () => {
        // JS-only: the write stores an order that the object holds too, which must not tell the two apart.
        expect(collect({ 1: "a" }).put(2, "b")).toEqual(
            collect({ 1: "a", 2: "b" }),
        );
    });

    it("adds a forgotten key last", () => {
        // docs/php-parity/Collection/integer-key-order.json, "forget-then-put"
        expect(order(outOfOrder().forget(0).put(0, "a"))).toStrictEqual({
            keys: [2, 1, 0],
            values: ["c", "b", "a"],
        });
    });

    it("adds a key deleted through all() last", () => {
        const collection = outOfOrder();
        Reflect.deleteProperty(collection.all(), 0);

        // JS-only: all() hands out the items themselves, where PHP hands out a copy.
        expect(order(collection.put(0, "a"))).toStrictEqual({
            keys: [2, 1, 0],
            values: ["c", "b", "a"],
        });
    });

    it("leaves a key written through all() at the end", () => {
        const collection: Numbers = collect<Record<string | number, number>>({
            a: 1,
        }).push(2);
        collection.all()["w"] = 3;

        // JS-only: put() does not look for keys all() added, as that would count every key on each write.
        expect(order(collection.put("q", 4))).toStrictEqual({
            keys: ["a", 0, "q", "w"],
            values: [1, 2, 4, 3],
        });
    });

    it("stores the key __proto__ as an own key beside integer keys", () => {
        const collection = collect(
            new Map<string | number, unknown>([
                [7, "a"],
                [5, "b"],
            ]),
        ).put("__proto__", { polluted: true });

        // JS-only: assigning this key would replace the items' prototype, and PHP has none.
        expect(order(collection)).toStrictEqual({
            keys: [7, 5, "__proto__"],
            values: ["a", "b", { polluted: true }],
        });
        expect(Object.getPrototypeOf(collection.all())).toBe(Object.prototype);
        expect("polluted" in {}).toBe(false);
    });

    // JS-only: a reactive proxy, such as Vue's, hears an assignment but not Object.defineProperty().
    it.each(backings)(
        "writes the item before the order, through an assignment, on %s",
        (_, make) => {
            const before = order(make());
            const after = {
                keys: [...before.keys, 9],
                values: [...before.values, 3],
            };
            const heard = ordersHeard(make(), (watched) => watched.put(9, 3));

            expect(heard).toContainEqual(after);
            expect([before, after]).toEqual(expect.arrayContaining(heard));
        },
    );

    it.each(backings)(
        "writes over an existing key through an assignment on %s",
        (_, make) => {
            const { keys, values } = order(make());
            const heard = ordersHeard(make(), (watched) =>
                watched.put(keys[0], 9),
            );

            // JS-only: a reactive proxy hears an assignment but not Object.defineProperty().
            expect(heard).toStrictEqual([
                { keys, values: [9, ...values.slice(1)] },
            ]);
        },
    );
});

describe("push", () => {
    it("appends an integer key after a string key", () => {
        // docs/php-parity/Collection/integer-key-order.json, "push-after-string"
        expect(order(collect({ x: "a" }).push("b"))).toStrictEqual({
            keys: ["x", 0],
            values: ["a", "b"],
        });
    });

    it.each<[string, (collection: Numbers) => unknown]>([
        ["push", (collection) => collection.push(4)],
        ["add", (collection) => collection.add(4)],
    ])("appends after a key written through all() with %s()", (_, append) => {
        const collection = numbersOutOfOrder();
        collection.all()["w"] = 3;
        append(collection);

        // JS-only: all() hands out the items themselves, so a key can arrive that the stored order does not know.
        expect(order(collection)).toStrictEqual({
            keys: [7, 5, "w", 8],
            values: [1, 2, 3, 4],
        });
        expect(collection.pop()).toBe(4);
    });

    it("appends after a key deleted and written again through all()", () => {
        const collection = numbersOutOfOrder();
        Reflect.deleteProperty(collection.all(), 7);
        collection.all()[7] = 3;
        collection.push(4);

        // JS-only: the stored order hears neither edit made through all(), so the key keeps its place.
        expect(order(collection)).toStrictEqual({
            keys: [7, 5, 8],
            values: [3, 2, 4],
        });
        expect(collection.pop()).toBe(4);
    });

    it.each(backings)("appends through an assignment on %s", (_, make) => {
        const before = order(make());
        const next = before.keys.includes(7) ? 8 : 0;
        const after = {
            keys: [...before.keys, next],
            values: [...before.values, 3],
        };
        const heard = ordersHeard(make(), (watched) => watched.push(3));

        // JS-only: a reactive proxy hears an assignment but not Object.defineProperty().
        expect(heard).toContainEqual(after);
        expect([before, after]).toEqual(expect.arrayContaining(heard));
    });
});

describe("offsetSet", () => {
    it.each(backings)("writes through an assignment on %s", (_, make) => {
        const before = order(make());
        const after = {
            keys: [...before.keys, 9],
            values: [...before.values, 3],
        };
        const heard = ordersHeard(make(), (watched) => watched.offsetSet(9, 3));

        // JS-only: a reactive proxy hears an assignment but not Object.defineProperty().
        expect(heard).toContainEqual(after);
        expect([before, after]).toEqual(expect.arrayContaining(heard));
    });
});

describe("all", () => {
    it("reads a key written through it last", () => {
        const collection = collect(
            new Map([
                [7, "a"],
                [5, "b"],
            ]),
        );
        collection.all()[1] = "z";

        // JS-only: all() hands out the items themselves, where PHP hands out a copy.
        expect(order(collection)).toStrictEqual({
            keys: [7, 5, 1],
            values: ["a", "b", "z"],
        });
    });

    it("drops a key deleted through it", () => {
        const collection = outOfOrder();
        Reflect.deleteProperty(collection.all(), 0);

        // JS-only: all() hands out the items themselves, where PHP hands out a copy.
        expect(order(collection)).toStrictEqual({
            keys: [2, 1],
            values: ["c", "b"],
        });
    });

    it("reads one key written and another deleted through it", () => {
        const collection = outOfOrder();
        Reflect.deleteProperty(collection.all(), 2);
        collection.all()[9] = "z";

        // JS-only: the number of keys is unchanged here, so counting them would miss both edits.
        expect(order(collection)).toStrictEqual({
            keys: [0, 1, 9],
            values: ["a", "b", "z"],
        });
    });
});

describe("pull", () => {
    it("keeps the order of the keys that stay", () => {
        const collection = outOfOrder();

        // docs/php-parity/Collection/integer-key-order.json, "pull-keys"
        expect(collection.pull(0)).toBe("a");
        expect(order(collection)).toStrictEqual({
            keys: [2, 1],
            values: ["c", "b"],
        });
    });
});

describe("pop", () => {
    it("removes the last item, not the highest key", () => {
        const collection = outOfOrder();

        // docs/php-parity/Collection/integer-key-order.json, "pop-keys"
        expect(collection.pop()).toBe("b");
        expect(order(collection)).toStrictEqual({
            keys: [2, 0],
            values: ["c", "a"],
        });
    });

    it("lets a listener hear only the new order", () => {
        const heard = ordersHeard(numbersOutOfOrder(), (watched) =>
            watched.pop(),
        );

        // JS-only: a reactive proxy hears each assignment, so the order must be right by the first one.
        expect(heard).toStrictEqual([{ keys: [7], values: [1] }]);
    });

    it("keeps an item under a symbol key", () => {
        const marker = Symbol("marker");
        const withMarker = () =>
            collect(
                new Map<symbol | number, string>([
                    [2, "c"],
                    [marker, "s"],
                    [0, "a"],
                ]),
            );
        const popped = withMarker();
        popped.pop();

        // JS-only: PHP has no symbol key; replacing the items must not lose what keys() leaves out.
        expect(popped.all()).toStrictEqual({ 2: "c", [marker]: "s" });
        expect(withMarker().concat(["z"]).all()).toStrictEqual({
            0: "a",
            2: "c",
            3: "z",
            [marker]: "s",
        });
    });

    it("gives null once every key is forgotten", () => {
        // JS-only: the stored order is still there when its last key goes, so pop() reads an empty one.
        expect(outOfOrder().forget([0, 1, 2]).pop()).toBeNull();
    });
});

describe("shift", () => {
    it("removes the first item, not the lowest key", () => {
        const collection = outOfOrder();

        // docs/php-parity/Collection/integer-key-order.json, "shift-keys"
        expect(collection.shift()).toBe("c");
        expect(order(collection)).toStrictEqual({
            keys: [0, 1],
            values: ["a", "b"],
        });
    });

    it("lets a listener hear only the new order", () => {
        const heard = ordersHeard(numbersOutOfOrder(), (watched) =>
            watched.shift(),
        );

        // JS-only: a reactive proxy hears each assignment, so the order must be right by the first one.
        expect(heard).toStrictEqual([{ keys: [0], values: [2] }]);
    });

    it("keeps a renumbered key after a string key", () => {
        const collection = collect({ x: "a", y: "b", "-1": "c" });
        collection.shift();

        // JS-only: the object holds this order until -1 becomes 0, which it would list first.
        expect(order(collection)).toStrictEqual({
            keys: ["y", 0],
            values: ["b", "c"],
        });
    });
});

describe("splice", () => {
    it("cuts by position in the stored order", () => {
        const collection = outOfOrder();

        // docs/php-parity/Collection/integer-key-order.json, "splice-keys"
        expect(order(collection.splice(1, 1))).toStrictEqual({
            keys: [0],
            values: ["a"],
        });
        expect(order(collection)).toStrictEqual({
            keys: [0, 1],
            values: ["c", "b"],
        });
    });
});

describe("prepend", () => {
    it("renumbers the keys in the stored order", () => {
        // docs/php-parity/Collection/integer-key-order.json, "prepend-keys"
        expect(order(outOfOrder().prepend("z"))).toStrictEqual({
            keys: [0, 1, 2, 3],
            values: ["z", "c", "a", "b"],
        });
    });

    it("lets a listener hear only the new order", () => {
        const heard = ordersHeard(numbersOutOfOrder(), (watched) =>
            watched.prepend(3, 6),
        );

        // JS-only: a reactive proxy hears each assignment, so the order must be right by the first one.
        expect(heard).toStrictEqual([{ keys: [6, 7, 5], values: [3, 1, 2] }]);
    });

    it("puts a given key first and keeps the others", () => {
        // docs/php-parity/Collection/integer-key-order.json, "prepend-with-key"
        expect(order(outOfOrder().prepend("z", 5))).toStrictEqual({
            keys: [5, 2, 0, 1],
            values: ["z", "c", "a", "b"],
        });
    });

    it("keeps a renumbered key after a string key", () => {
        // JS-only: the object holds this order until -1 becomes 1, which it would list first.
        expect(
            order(collect({ x: "a", "-1": "b" }).prepend("z")),
        ).toStrictEqual({ keys: [0, "x", 1], values: ["z", "a", "b"] });
    });

    it("changes nothing through a read-only proxy", () => {
        const collection = numbersOutOfOrder();
        new Proxy(collection, { set: () => true }).prepend(3);

        // JS-only: a read-only proxy, such as Vue's, refuses the new items, so the order must not change either.
        expect(order(collection)).toStrictEqual({
            keys: [7, 5],
            values: [1, 2],
        });
    });
});

describe("unshift", () => {
    it("keeps a renumbered key after a string key", () => {
        // JS-only: the object holds this order until -1 becomes 1, which it would list first.
        expect(
            order(collect({ x: "a", "-1": "b" }).unshift("z")),
        ).toStrictEqual({ keys: [0, "x", 1], values: ["z", "a", "b"] });
    });
});

describe("pad", () => {
    it("appends the padding after a string key", () => {
        // docs/php-parity/Collection/pad.json, "pad-negative-int-key"
        expect(
            order(
                collect(
                    new Map<string | number, string | number>([
                        [-1, "a"],
                        ["x", "b"],
                    ]),
                ).pad(4, 0),
            ),
        ).toStrictEqual({ keys: [0, "x", 1, 2], values: ["a", "b", 0, 0] });
    });

    it("keeps an item under a symbol key when there is nothing to pad", () => {
        const marker = Symbol("marker");
        const collection = collect(
            new Map<symbol | number, string>([
                [2, "c"],
                [marker, "s"],
            ]),
        );

        // JS-only: PHP has no symbol key, and array_pad() hands back an array that is long enough untouched.
        expect(collection.pad(1, "z").all()).toStrictEqual({
            2: "c",
            [marker]: "s",
        });
    });
});

describe("transform", () => {
    it("keeps the stored order", () => {
        const collection = outOfOrder().transform((value) =>
            value.toUpperCase(),
        );

        // docs/php-parity/Collection/integer-key-order.json, "transform-keys"
        expect(order(collection)).toStrictEqual({
            keys: [2, 0, 1],
            values: ["C", "A", "B"],
        });
    });

    it("leaves a list without the order of keys its callback wrote", () => {
        const collection = collect(["a", "b"]);
        collection.transform((value) => {
            collection.put("x", "x").put(9, "z");

            return value.toUpperCase();
        });
        collection.pop();

        // JS-only: a list with a stored order would turn into a record on the first pop().
        expect(collection.all()).toStrictEqual(["A"]);
    });
});

type OutOfOrder = ReturnType<typeof outOfOrder>;

describe("every method that keeps items", () => {
    it.each<[string, (items: OutOfOrder) => unknown, unknown[], unknown[]]>([
        // docs/php-parity/Collection/integer-key-order.json, "table-flip"
        ["flip", (items) => order(items.flip()), ["c", "a", "b"], [2, 0, 1]],
        // docs/php-parity/Collection/integer-key-order.json, "table-keyBy"
        [
            "keyBy",
            (items) => order(items.keyBy((_value, key) => key)),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-merge"
        [
            "merge",
            (items) => order(items.merge([])),
            [0, 1, 2],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-replace"
        [
            "replace",
            (items) => order(items.replace([])),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-skip"
        ["skip", (items) => order(items.skip(0)), [2, 0, 1], ["c", "a", "b"]],
        // docs/php-parity/Collection/integer-key-order.json, "table-slice"
        ["slice", (items) => order(items.slice(0)), [2, 0, 1], ["c", "a", "b"]],
        // docs/php-parity/Collection/integer-key-order.json, "table-take"
        ["take", (items) => order(items.take(3)), [2, 0, 1], ["c", "a", "b"]],
        // docs/php-parity/Collection/integer-key-order.json, "table-union"
        [
            "union",
            (items) => order(items.union([])),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-diff"
        ["diff", (items) => order(items.diff([])), [2, 0, 1], ["c", "a", "b"]],
        // docs/php-parity/Collection/integer-key-order.json, "table-diffKeys"
        [
            "diffKeys",
            (items) => order(items.diffKeys([])),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-except"
        [
            "except",
            (items) => order(items.except([])),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-filter"
        [
            "filter",
            (items) => order(items.filter(() => true)),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-groupBy"
        [
            "groupBy",
            (items) => order(items.groupBy(() => "g", true).firstOrFail()),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-intersect"
        [
            "intersect",
            (items) => order(items.intersect(["a", "b", "c"])),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-intersectByKeys"
        [
            "intersectByKeys",
            (items) => order(items.intersectByKeys({ 0: 1, 1: 1, 2: 1 })),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-map"
        [
            "map",
            (items) => order(items.map((value) => value)),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-only"
        [
            "only",
            (items) => order(items.only([0, 1, 2])),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-partition"
        [
            "partition",
            (items) => order(items.partition(() => true).firstOrFail()),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-reject"
        [
            "reject",
            (items) => order(items.reject(() => false)),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-takeWhile"
        [
            "takeWhile",
            (items) => order(items.takeWhile(() => true)),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-unique"
        [
            "unique",
            (items) => order(items.unique()),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-whereNotNull"
        [
            "whereNotNull",
            (items) => order(items.whereNotNull()),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
    ])("%s() keeps them in the order they are held", (_, run, keys, values) => {
        expect(run(outOfOrder())).toStrictEqual({ keys, values });
    });

    it.each<
        [string, (items: Hiding) => Collection<string, number, CollectionShape>]
    >([
        // docs/php-parity/Collection/integer-key-order.json, "map-subclass-hiding"
        ["map", (items) => items.map((value) => value)],
        // docs/php-parity/Collection/integer-key-order.json, "filter-subclass-hiding"
        ["filter", (items) => items.filter(() => true)],
        // docs/php-parity/Collection/integer-key-order.json, "diff-subclass-hiding"
        ["diff", (items) => items.diff([])],
        // docs/php-parity/Collection/integer-key-order.json, "takeWhile-subclass-hiding"
        ["takeWhile", (items) => items.takeWhile(() => true)],
    ])("%s() reads the items, not what a subclass's all() lists", (_, run) => {
        const kept = run(hidingOutOfOrder());

        // The result is of the same class, so its lists are iterated: all() would hide their first item.
        expect({
            keys: [...kept.keys()],
            values: [...kept.values()],
        }).toStrictEqual({
            keys: [2, 0, 1],
            values: ["c", "a", "b"],
        });
    });
});

/** A callback that edits the collection it walks, then returns the value: truthy, and unlike the others. */
type Edit = (value: string, key: number) => string;

/** Every kind of walk that hands its callback each item and keeps all of them for `Edit`. */
const walks: Array<[string, (items: OutOfOrder, edit: Edit) => unknown]> = [
    // docs/php-parity/Collection/integer-key-order.json, "takeWhile-while-forgetting", "takeWhile-while-putting-back"
    ["takeWhile", (items, edit) => order(items.takeWhile(edit))],
    // docs/php-parity/Collection/integer-key-order.json, "skipUntil-while-forgetting", "skipUntil-while-putting-back"
    ["skipUntil", (items, edit) => order(items.skipUntil(edit))],
    // docs/php-parity/Collection/integer-key-order.json, "partition-while-forgetting", "partition-while-putting-back"
    ["partition", (items, edit) => order(items.partition(edit).firstOrFail())],
    // docs/php-parity/Collection/integer-key-order.json, "unique-while-forgetting", "unique-while-putting-back"
    ["unique", (items, edit) => order(items.unique(edit))],
    // docs/php-parity/Collection/integer-key-order.json, "filter-while-forgetting", "filter-while-putting-back"
    ["filter", (items, edit) => order(items.filter(edit))],
    // docs/php-parity/Collection/integer-key-order.json, "map-while-forgetting", "map-while-putting-back"
    ["map", (items, edit) => order(items.map(edit))],
];

/** Those walks, and three whose callback has to answer otherwise for every item to stay. */
const walksPuttingBack: typeof walks = [
    ...walks,
    [
        "skipWhile",
        // docs/php-parity/Collection/integer-key-order.json, "skipWhile-while-putting-back"
        (items, edit) =>
            order(items.skipWhile((value, key) => edit(value, key) === "")),
    ],
    [
        "takeUntil",
        // docs/php-parity/Collection/integer-key-order.json, "takeUntil-while-putting-back"
        (items, edit) =>
            order(items.takeUntil((value, key) => edit(value, key) === "")),
    ],
    [
        "diffUsing",
        // docs/php-parity/Collection/integer-key-order.json, "diffUsing-while-putting-back"
        (items, edit) =>
            order(
                items.diffUsing(["z"], (a, b) => edit(a, 5).localeCompare(b)),
            ),
    ],
];

describe("every callback that edits the collection it walks", () => {
    it.each(walks)(
        "leaves %s() the order of the items it forgets",
        (_, walk) => {
            const items = outOfOrder();

            expect(
                walk(items, (value, key) => {
                    items.forget(key);

                    return value;
                }),
            ).toStrictEqual({ keys: [2, 0, 1], values: ["c", "a", "b"] });
        },
    );

    it.each(walksPuttingBack)(
        "leaves %s() the place of an item it forgets and puts back",
        (_, walk) => {
            const items = collect(
                new Map([
                    [5, "a"],
                    [7, "b"],
                    [9, "c"],
                ]),
            );

            expect(
                walk(items, (value) => {
                    items.forget(5).put(5, "a");

                    return value;
                }),
            ).toStrictEqual({ keys: [5, 7, 9], values: ["a", "b", "c"] });
        },
    );
});

describe("map", () => {
    it("keeps empty values in their place", () => {
        const items = collect(
            new Map<number, unknown>([
                [2, null],
                [0, false],
                [1, 0],
            ]),
        );

        // docs/php-parity/Collection/integer-key-order.json, "map-empty-values"
        expect(order(items.map((value) => value))).toStrictEqual({
            keys: [2, 0, 1],
            values: [null, false, 0],
        });
    });

    it("keeps undefined in its place", () => {
        const items = collect(
            new Map<number, unknown>([
                [2, undefined],
                [0, null],
                [1, 0],
            ]),
        );

        // JS-only: PHP has no undefined; a key that holds it is still a key the collection has.
        expect(order(items.map((value) => value))).toStrictEqual({
            keys: [2, 0, 1],
            values: [undefined, null, 0],
        });
    });
});

describe("values", () => {
    it("keeps empty values in their place", () => {
        const items = collect(
            new Map<number, unknown>([
                [2, null],
                [0, false],
                [1, 0],
            ]),
        );

        // docs/php-parity/Collection/integer-key-order.json, "values-empty-values"
        expect(order(items.values())).toStrictEqual({
            keys: [0, 1, 2],
            values: [null, false, 0],
        });
    });
});

describe("diff", () => {
    it("keeps undefined in its place", () => {
        const items = collect(
            new Map<number, unknown>([
                [2, undefined],
                [0, null],
                [1, 0],
            ]),
        );

        // JS-only: PHP has no undefined; a key that holds it is still a key the collection has.
        expect(order(items.diff([0]))).toStrictEqual({
            keys: [2, 0],
            values: [undefined, null],
        });
    });
});

describe("filter", () => {
    it("drops the falsy items without a callback, and keeps the rest in order", () => {
        const items = collect(
            new Map<string | number, string | number>([
                ["x", 0],
                [2, "c"],
                ["y", "y"],
                [0, ""],
                [1, "b"],
            ]),
        );

        // docs/php-parity/Collection/filter.json, "filter-mixed-no-callback"
        expect(order(items.filter())).toStrictEqual({
            keys: [2, "y", 1],
            values: ["c", "y", "b"],
        });
    });
});

describe("pluck", () => {
    it("keeps the order in which the rows name their keys", () => {
        const rows = collect([
            { id: 2, v: "c" },
            { id: 0, v: "a" },
            { id: 1, v: "b" },
        ]);

        // docs/php-parity/Collection/integer-key-order.json, "table-pluck"
        expect(order(rows.pluck("v", "id"))).toStrictEqual({
            keys: [2, 0, 1],
            values: ["c", "a", "b"],
        });
    });
});

describe("partition", () => {
    it("keeps the order of both halves", () => {
        const [passed, failed] = outOfOrder().partition(
            (value) => value === "b",
        );

        // docs/php-parity/Collection/integer-key-order.json, "partition-halves"
        expect([order(passed), order(failed)]).toStrictEqual([
            { keys: [1], values: ["b"] },
            { keys: [2, 0], values: ["c", "a"] },
        ]);
    });
});

describe("unique", () => {
    it.each<[string, (rows: Rows) => unknown]>([
        // docs/php-parity/Collection/integer-key-order.json, "unique-key"
        ["a key", (rows) => order(rows.unique("id"))],
        // docs/php-parity/Collection/integer-key-order.json, "unique-callback"
        ["a callback", (rows) => order(rows.unique((row) => row.id))],
        // docs/php-parity/Collection/integer-key-order.json, "uniqueStrict-key"
        ["a key, strictly", (rows) => order(rows.uniqueStrict("id"))],
    ])("keeps the order of the first rows by %s", (_, run) => {
        expect(run(rowsOutOfOrder())).toStrictEqual({
            keys: [2, 0],
            values: [
                { id: 1, n: "c" },
                { id: 2, n: "a" },
            ],
        });
    });
});

describe("select", () => {
    it("keeps the order of the rows it cuts down", () => {
        // docs/php-parity/Collection/integer-key-order.json, "select-rows"
        expect(order(rowsOutOfOrder().select(["n"]))).toStrictEqual({
            keys: [2, 0, 1],
            values: [{ n: "c" }, { n: "a" }, { n: "b" }],
        });
    });

    it("keeps the order for a null key", () => {
        // docs/php-parity/Collection/integer-key-order.json, "select-null"
        expect(order(outOfOrder().select(null))).toStrictEqual({
            keys: [2, 0, 1],
            values: ["c", "a", "b"],
        });
    });
});

describe("random", () => {
    it("lists the values it draws in the order they are held", () => {
        // docs/php-parity/Collection/random.json, "C32-C-random-out-of-order-full-count"
        expect(outOfOrder().random(3).all()).toStrictEqual(["c", "a", "b"]);
    });
});

describe("only", () => {
    it("keeps the order for a null key", () => {
        // docs/php-parity/Collection/integer-key-order.json, "only-null"
        expect(order(outOfOrder().only(null))).toStrictEqual({
            keys: [2, 0, 1],
            values: ["c", "a", "b"],
        });
    });

    it("finds an item under a symbol key beside a stored order", () => {
        // JS-only: PHP has no symbol key, and a stored order lists none, so the lookup must not depend on it.
        expect(symbolBesideOrder().only([marker, 2]).all()).toStrictEqual({
            2: "c",
            [marker]: "s",
        });
    });
});

describe("except", () => {
    it("keeps the order for a null key", () => {
        // docs/php-parity/Collection/integer-key-order.json, "except-null"
        expect(order(outOfOrder().except(null))).toStrictEqual({
            keys: [2, 0, 1],
            values: ["c", "a", "b"],
        });
    });

    it("keeps an item under a symbol key beside a stored order", () => {
        // JS-only: PHP has no symbol key; except() leaves out only the keys it is given.
        expect(symbolBesideOrder().except([0]).all()).toStrictEqual({
            2: "c",
            [marker]: "s",
        });
    });
});

describe("replace", () => {
    it("puts the keys the items had before those of an operand that pushes to them", () => {
        const items = collect<Record<string | number, string>>({
            x: "a",
            y: "b",
        });
        const operand = function* () {
            items.push("p");
            yield "q";
            yield "r";
        };

        // docs/php-parity/Collection/integer-key-order.json, "replace-while-pushing"
        expect(order(items.replace(operand()))).toStrictEqual({
            keys: ["x", "y", 0, 1],
            values: ["a", "b", "q", "r"],
        });
    });

    it.each<[string, (items: Collection<string, string | number>) => unknown]>([
        // docs/php-parity/Collection/integer-key-order.json, "replace-while-pushing-empty"
        ["pushes to them", (items) => items.push("p")],
        // docs/php-parity/Collection/integer-key-order.json, "replace-while-putting-back-empty"
        [
            "forgets one and puts it back",
            (items) => items.forget("x").put("x", "a"),
        ],
    ])("keeps the items as they were when an empty operand %s", (_, edit) => {
        const items = collect<Record<string | number, string>>({
            x: "a",
            y: "b",
        });
        const operand = function* () {
            edit(items);
            yield* [];
        };

        expect(order(items.replace(operand()))).toStrictEqual({
            keys: ["x", "y"],
            values: ["a", "b"],
        });
    });

    it.each(symbolMerges)(
        "leaves a symbol-keyed item out, merging %s",
        (_, build, operand) => {
            // JS-only: PHP has no symbol key, and an operand never replaces one, so every path leaves it out.
            expect(
                Object.getOwnPropertySymbols(build().replace(operand).all()),
            ).toStrictEqual([]);
        },
    );
});

describe("replaceRecursive", () => {
    it.each(symbolMerges)(
        "leaves a symbol-keyed item out, merging %s",
        (_, build, operand) => {
            // JS-only: PHP has no symbol key, and an operand never replaces one, so every path leaves it out.
            expect(
                Object.getOwnPropertySymbols(
                    build().replaceRecursive(operand).all(),
                ),
            ).toStrictEqual([]);
        },
    );

    it("adds no item for an operand key it refuses to write", () => {
        const replaced = collect({ a: 1 }).replaceRecursive(
            new Map([["__proto__", 2]]),
        );

        // JS-only: obj's replaceRecursive skips "__proto__", which would otherwise read as the object's prototype here.
        expect(replaced.keys().all()).toStrictEqual(["a"]);
    });
});

describe("flatten", () => {
    it("reads a nested collection in the order it holds its items", () => {
        // docs/php-parity/Collection/integer-key-order.json, "flatten-collection"
        expect(collect([outOfOrder()]).flatten().all()).toStrictEqual([
            "c",
            "a",
            "b",
        ]);
    });

    it("leaves out what a nested collection's all() hides", () => {
        // docs/php-parity/Collection/integer-key-order.json, "flatten-subclass-hiding"
        expect(collect([hidingOutOfOrder()]).flatten().all()).toStrictEqual([
            "c",
            "b",
        ]);
    });
});

describe("mapSpread", () => {
    it("leaves the place of an item its callback forgets and puts back", () => {
        const items = collect(
            new Map([
                [5, ["a"]],
                [7, ["b"]],
                [9, ["c"]],
            ]),
        );

        const spread = items.mapSpread((value) => {
            items.forget(5).put(5, ["a"]);

            return value;
        });

        // docs/php-parity/Collection/integer-key-order.json, "mapSpread-while-putting-back"
        expect(order(spread)).toStrictEqual({
            keys: [5, 7, 9],
            values: ["a", "b", "c"],
        });
    });

    it("spreads a nested collection in the order it holds its items", () => {
        // docs/php-parity/Collection/integer-key-order.json, "mapSpread-collection"
        expect(
            collect([outOfOrder()])
                .mapSpread((...args: unknown[]) => args)
                .all(),
        ).toStrictEqual([["c", "a", "b", 0]]);
    });
});

describe("eachSpread", () => {
    it("spreads a nested collection in the order it holds its items", () => {
        const calls: unknown[][] = [];
        collect([outOfOrder()]).eachSpread((...args: unknown[]) => {
            calls.push(args);
        });

        // docs/php-parity/Collection/integer-key-order.json, "eachSpread-collection"
        expect(calls).toStrictEqual([["c", "a", "b", 0]]);
    });
});

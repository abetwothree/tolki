import * as Obj from "@tolki/obj";
import { describe, expect, it } from "vitest";

import {
    FirstTwoTarget,
    heldPushRows,
    ItemsTarget,
    PublicUserTarget,
    refusedPushRows,
    StoredItemsTarget,
} from "../../path/__tests__/item-rows.js";

/** A collection that hides its secret, which it holds last. */
const secretLast = () =>
    new PublicUserTarget([
        ["id", 1],
        ["secret", "x"],
    ]);

/** A collection that hides its secret, which it holds first. */
const secretFirst = () =>
    new PublicUserTarget([
        ["secret", "x"],
        ["id", 1],
    ]);

/** A collection of three items that shows two. */
const three = () => new FirstTwoTarget([1, 2, 3]);

/** A collection with an all() of the class that lists its entries, so that it hides nothing. */
const plain = () => new StoredItemsTarget([["a", 1]]);

/** A collection whose all() gives the collection itself. */
class ItselfTarget extends ItemsTarget {
    override all(): never {
        return this as never;
    }
}

type Method = keyof typeof Obj;

/**
 * Call a method whose types take another shape than the collection's.
 *
 * @param method - The method's name
 * @param args - Its arguments, a collection among them
 * @returns What the method gives
 */
const call = (method: Method, ...args: unknown[]): unknown =>
    Reflect.apply(Obj[method] as () => unknown, undefined, args);

/**
 * Call a method with a callback.
 *
 * @param method - The method's name
 * @param data - Its first argument
 * @param answer - What the callback gives for its arguments
 * @returns What the method gives, and the arguments of each call
 */
const withCalls = (
    method: Method,
    data: unknown,
    answer: (...args: unknown[]) => unknown,
) => {
    const calls: unknown[][] = [];
    const result = call(method, data, (...args: unknown[]) => {
        calls.push(args);

        return answer(...args);
    });

    return { result, calls };
};

const isSecret = (value: unknown) => value === "x";
const isOne = (value: unknown) => value === 1;
const isThree = (value: unknown) => value === 3;
const isBelowThree = (value: unknown) => (value as number) < 3;

/** Every item of each collection, as the callback of a method that finds nothing gets them. */
const bothCalls = [
    [1, "id"],
    ["x", "secret"],
];
const threeCalls = [
    [1, 0],
    [2, 1],
    [3, 2],
];

describe("first", () => {
    it("loops over the stored items", () => {
        // docs/php-parity/Arr/subclass-all.json, "first", "first-first-two"
        expect(call("first", secretFirst())).toBe("x");
        expect(call("first", three())).toBe(1);
    });

    it("hands the callback every stored item with its key", () => {
        // docs/php-parity/Arr/subclass-all.json, "first-callback", "first-callback-first-two"
        expect(withCalls("first", secretLast(), isSecret)).toStrictEqual({
            result: "x",
            calls: bothCalls,
        });
        expect(withCalls("first", three(), isThree)).toStrictEqual({
            result: 3,
            calls: threeCalls,
        });
    });
});

describe("last", () => {
    it("reads what all() shows", () => {
        // docs/php-parity/Arr/subclass-all.json, "last-subclass", "last-first-two"
        expect(call("last", secretLast())).toBe(1);
        expect(call("last", three())).toBe(2);
    });

    it("hands the callback only what all() shows", () => {
        // docs/php-parity/Arr/subclass-all.json, "last-callback", "last-callback-first-two"
        expect(withCalls("last", secretLast(), isSecret)).toStrictEqual({
            result: null,
            calls: [[1, "id"]],
        });
        expect(withCalls("last", three(), isThree)).toStrictEqual({
            result: null,
            calls: [
                [2, 1],
                [1, 0],
            ],
        });
    });
});

describe("every", () => {
    it("loops over the stored items with their keys", () => {
        // docs/php-parity/Arr/subclass-all.json, "every", "every-first-two"
        expect(withCalls("every", secretLast(), isOne)).toStrictEqual({
            result: false,
            calls: bothCalls,
        });
        expect(withCalls("every", three(), isBelowThree)).toStrictEqual({
            result: false,
            calls: threeCalls,
        });
    });
});

describe("some", () => {
    it("loops over the stored items with their keys", () => {
        // docs/php-parity/Arr/subclass-all.json, "some", "some-first-two"
        expect(withCalls("some", secretLast(), isSecret)).toStrictEqual({
            result: true,
            calls: bothCalls,
        });
        expect(withCalls("some", three(), isThree)).toStrictEqual({
            result: true,
            calls: threeCalls,
        });
    });
});

describe("get", () => {
    it("reads a key past what all() shows", () => {
        // docs/php-parity/Arr/subclass-all.json, "get", "get-first-two"
        expect(call("get", secretLast(), "secret", "default")).toBe("x");
        expect(call("get", three(), 2, "default")).toBe(3);
    });

    it("reads a key of a collection it holds", () => {
        // docs/php-parity/Arr/subclass-all.json, "get-item"
        const user = { user: secretLast() };

        expect(call("get", user, "user.secret", "default")).toBe("x");
        expect(call("get", user, "user.missing", "default")).toBe("default");
    });

    it("reads no field of the class", () => {
        const held = { user: secretLast() };

        // JS-only: PHP keeps the items in a protected property, which Arr::get() does not read either.
        expect(call("get", secretLast(), "items", "default")).toBe("default");
        expect(call("get", secretLast(), "items.secret")).toBeNull();
        expect(call("get", held, "user.items.secret")).toBeNull();
        expect(call("has", secretLast(), "items.secret")).toBe(false);
        expect(call("has", held, "user.items.secret")).toBe(false);
    });
});

describe.each(["has", "hasAll", "hasAny"] as const)("%s", (method) => {
    it("finds a key past what all() shows", () => {
        // docs/php-parity/Arr/subclass-all.json, "has", "has-first-two"
        expect(call(method, secretLast(), "secret")).toBe(true);
        expect(call(method, three(), 2)).toBe(true);
        // JS-only: a collection that holds neither key, which no row of the transcript asks.
        expect(call(method, secretLast(), "missing")).toBe(false);
        expect(call(method, three(), 3)).toBe(false);
    });

    it("finds a key of a collection it holds", () => {
        // docs/php-parity/Arr/subclass-all.json, "has-item"
        expect(call(method, { user: secretLast() }, "user.secret")).toBe(true);
        expect(call(method, { user: secretLast() }, "user.a")).toBe(false);
    });
});

describe("flatten", () => {
    it("loops over the stored items of the collection it is given", () => {
        // docs/php-parity/Arr/subclass-all.json, "flatten", "flatten-first-two"
        expect(call("flatten", secretLast())).toStrictEqual([1, "x"]);
        expect(call("flatten", three())).toStrictEqual([1, 2, 3]);
    });

    it("reads an item that is a collection through its all()", () => {
        // docs/php-parity/Arr/subclass-all.json, "flatten-item", "flatten-item-first-two"
        expect(call("flatten", { user: secretLast() })).toStrictEqual([1]);
        expect(call("flatten", { rows: three() })).toStrictEqual([1, 2]);
    });

    it("stops at the depth it is given", () => {
        const rows = new FirstTwoTarget([[1, [2]], 3, [[4]]]);

        // JS-only: no row gives a depth; the collection counts for no level, as the array it stands for does not.
        expect(call("flatten", rows, 1)).toStrictEqual([1, [2], 3, [4]]);
    });
});

describe("collapse", () => {
    it("loops over the stored items of the collection it is given", () => {
        // docs/php-parity/Arr/subclass-all.json, "collapse", "collapse-first-two"; a list is a record in obj
        expect(
            call(
                "collapse",
                new PublicUserTarget([
                    ["id", [1]],
                    ["secret", ["x"]],
                ]),
            ),
        ).toStrictEqual({ 0: 1, 1: "x" });
        expect(
            call("collapse", new FirstTwoTarget([[1], [2], [3]])),
        ).toStrictEqual({ 0: 1, 1: 2, 2: 3 });
    });

    it("reads an item that is a collection through its all()", () => {
        // docs/php-parity/Arr/subclass-all.json, "collapse-item", "collapse-item-first-two"
        expect(call("collapse", { user: secretLast() })).toStrictEqual({
            id: 1,
        });
        expect(call("collapse", { rows: three() })).toStrictEqual({
            0: 1,
            1: 2,
        });
    });
});

describe("from", () => {
    it("gives what all() shows", () => {
        // docs/php-parity/Arr/subclass-all.json, "from", "from-first-two"; a list is a record in obj
        expect(call("from", secretLast())).toStrictEqual({ id: 1 });
        expect(call("from", three())).toStrictEqual({ 0: 1, 1: 2 });
    });

    it("asks a collection for all() once, whatever it gives", () => {
        const itself = new ItselfTarget({ a: 1 });

        // docs/php-parity/Arr/subclass-all.json, "from-all-itself"
        expect(call("from", itself)).toBe(itself);
    });
});

describe("pluck", () => {
    it("loops over the stored items of the collection it is given", () => {
        // docs/php-parity/Arr/subclass-all.json, "pluck", "pluck-first-two"
        expect(
            call(
                "pluck",
                new PublicUserTarget([
                    ["id", { v: 1 }],
                    ["secret", { v: "x" }],
                ]),
                "v",
            ),
        ).toStrictEqual([1, "x"]);
        expect(
            call(
                "pluck",
                new FirstTwoTarget([{ v: 1 }, { v: 2 }, { v: 3 }]),
                "v",
            ),
        ).toStrictEqual([1, 2, 3]);
    });

    it("reads a key of an item past what its all() shows", () => {
        // docs/php-parity/Arr/subclass-all.json, "pluck-item", "pluck-item-first-two"
        expect(call("pluck", { user: secretLast() }, "secret")).toStrictEqual([
            "x",
        ]);
        expect(call("pluck", { rows: three() }, "2")).toStrictEqual([3]);
    });

    it("keys what it plucks from a collection", () => {
        const rows = new FirstTwoTarget([
            { v: 1, k: "a" },
            { v: 2, k: "b" },
            { v: 3, k: "c" },
        ]);

        // JS-only: no row gives a key, which pluck() reads from each item as it does over an array.
        expect(call("pluck", rows, "v", "k")).toStrictEqual({
            a: 1,
            b: 2,
            c: 3,
        });
    });
});

describe("mapSpread", () => {
    const count = (...args: unknown[]) => args.length;

    it("spreads the stored items of a row that is a collection", () => {
        // docs/php-parity/Arr/subclass-all.json, "mapSpread-item-first-two"
        expect(withCalls("mapSpread", { 0: three() }, count)).toStrictEqual({
            result: { 0: 4 },
            calls: [[1, 2, 3, 0]],
        });
        // JS-only: PHP throws for "mapSpread-item", as it spreads by name and takes no unnamed key after that.
        expect(
            withCalls("mapSpread", { user: secretLast() }, count),
        ).toStrictEqual({ result: { user: 3 }, calls: [[1, "x", "user"]] });
    });

    it("walks the stored rows of the collection it is given", () => {
        const rows = new PublicUserTarget([
            ["a", [1]],
            ["secret", ["x"]],
        ]);

        // JS-only: PHP throws for "mapSpread", as it takes an array only; it is a loop here, so it hides nothing.
        expect(withCalls("mapSpread", rows, count)).toStrictEqual({
            result: { a: 2, secret: 2 },
            calls: [
                [1, "a"],
                ["x", "secret"],
            ],
        });
    });
});

describe("mapWithKeys", () => {
    it("loops over the stored items of a collection that the callback returns", () => {
        // docs/php-parity/Arr/subclass-all.json, "mapWithKeys-collection", "mapWithKeys-subclass"
        expect(call("mapWithKeys", { k: 1 }, plain)).toStrictEqual({ a: 1 });
        expect(call("mapWithKeys", { k: 1 }, secretLast)).toStrictEqual({
            id: 1,
            secret: "x",
        });
        // docs/php-parity/Arr/subclass-all.json, "mapWithKeys-first-two"; a list is a record here
        expect(call("mapWithKeys", { k: 1 }, three)).toStrictEqual({
            0: 1,
            1: 2,
            2: 3,
        });
    });
});

describe("query", () => {
    it.each([
        ["collection", plain],
        ["subclass", secretLast],
    ])("writes nothing for a %s", (_, make) => {
        // docs/php-parity/Arr/subclass-all.json, "query-collection", "query-subclass"
        expect(call("query", make())).toBe("");
        // docs/php-parity/Arr/subclass-all.json, "query-collection-item", "query-subclass-item"
        expect(call("query", { p: make(), q: 2 })).toBe("q=2");
        // docs/php-parity/Arr/subclass-all.json, "query-collection-nested", "query-subclass-nested"
        expect(call("query", { p: { c: make() }, q: 2 })).toBe("q=2");
        // JS-only: a list and a Map, which stands for a PHP array, for which no row asks.
        expect(call("query", { p: [make()], q: 2 })).toBe("q=2");
        expect(call("query", new Map([["p", make()]]))).toBe("");
    });

    it("writes nothing for a collection subclass with a public field", () => {
        class PagedTarget extends PublicUserTarget {
            readonly page = 2;
        }

        // docs/php-parity/Arr/subclass-all.json, "query-no-public-field-item": the answer given here
        // docs/php-parity/Arr/subclass-all.json, "query-public-field-item": Laravel writes users%5Bpage%5D=2&q=2
        // JS-only: a JavaScript class does not tell public fields from protected ones, so no field is written.
        expect(
            call("query", { users: new PagedTarget([["a", 1]]), q: 2 }),
        ).toBe("q=2");
    });

    it("writes the fields of any other class", () => {
        class Point {
            x = 1;
        }

        // JS-only: PHP writes public properties alone, and a JavaScript class shows all of its fields.
        expect(call("query", { p: new Point() })).toBe("p%5Bx%5D=1");
    });
});

describe("push", () => {
    it.each(heldPushRows)(
        "keeps the array at the path of a collection in the object: %s",
        (_, path, make, kept) => {
            const held = make();

            // docs/php-parity/Arr/subclass-all.json, "push-held-list-in-record", "push-held-keyed-array-in-record",
            // "push-held-missing-index-in-record", "push-held-missing-key-in-record", "push-held-two-deep-in-record",
            // "push-held-hidden-key-in-record" and each other row of `heldPushRows`
            expect(call("push", { held }, `held.${path}`, "b")).toStrictEqual({
                held: kept,
            });
            expect(held).toStrictEqual(make());
        },
    );

    it.each(refusedPushRows)(
        "refuses what is no array at the path of a collection in the object: %s",
        (_, make, type) => {
            // docs/php-parity/Arr/subclass-all.json, "push-held-integer-in-record", "push-held-null-in-record",
            // "push-held-collection-in-record"
            expect(() =>
                call("push", { held: make() }, "held.tags", "b"),
            ).toThrow(
                `Array value for key [held.tags] must be an array, ${type} found.`,
            );
        },
    );
});

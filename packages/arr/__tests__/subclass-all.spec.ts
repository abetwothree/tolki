import * as Arr from "@tolki/arr";
import { describe, expect, it } from "vitest";

import {
    FirstTwoTarget,
    heldPushRows,
    ItemsTarget,
    PublicUserTarget,
    refusedPushRows,
    StoredItemsTarget,
} from "../../path/__tests__/item-rows.js";
import { trailing } from "./missing-index-rows.js";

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

type Method = keyof typeof Arr;

/**
 * Call a method whose types take a list only.
 *
 * @param method - The method's name
 * @param args - Its arguments, a collection among them
 * @returns What the method gives
 */
const call = (method: Method, ...args: unknown[]): unknown =>
    Reflect.apply(Arr[method] as () => unknown, undefined, args);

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

    it("gives the collection itself for a null key", () => {
        const items = three();

        // docs/php-parity/Arr/subclass-all.json, "get-null-key"
        expect(call("get", items, null, "default")).toBe(items);
    });

    it("reads a key of a collection it holds", () => {
        // docs/php-parity/Arr/subclass-all.json, "get-item"
        expect(call("get", [secretLast()], "0.secret", "default")).toBe("x");
        // JS-only: a path of numbers alone is read by another function than one with a name in it.
        expect(call("get", [three()], "0.2", "default")).toBe(3);
        expect(call("get", [three()], "0.3", "default")).toBe("default");
    });

    it("gives the default for a key that the collection does not hold", () => {
        // docs/php-parity/Arr/subclass-all.json, "get-missing-key", "get-first-two-missing-key"
        expect(call("get", secretLast(), "none", "default")).toBe("default");
        expect(call("get", three(), 3, () => "default")).toBe("default");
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
        expect(call(method, [secretLast()], "0.secret")).toBe(true);
        // JS-only: a path of numbers alone may be read by another function than one with a name in it.
        expect(call(method, [three()], "0.2")).toBe(true);
        expect(call(method, [three()], "0.3")).toBe(false);
    });
});

describe.each([
    ["string", "secret", "x", "n", "none", "a string", "integer"],
    ["integer", "n", 1, "f", 7, "an integer", "double"],
    ["float", "f", 1.5, "secret", 2.5, "a float", "string"],
    ["boolean", "t", true, "n", false, "a boolean", "integer"],
    ["arrayItem", "l", [1, 2], "n", ["none"], "an array", "integer"],
] as const)("%s", (method, held, value, other, fallback, expected, found) => {
    /** A collection of one item of each type, which hides its secret. */
    const typed = () =>
        new PublicUserTarget([
            ["secret", "x"],
            ["n", 1],
            ["f", 1.5],
            ["t", true],
            ["l", [1, 2]],
        ]);

    it("finds an item past what all() shows", () => {
        // docs/php-parity/Arr/subclass-all.json, "string-found", "integer-found", "float-found",
        // "boolean-found", "array-found"
        expect(call(method, typed(), held)).toStrictEqual(value);
        expect(call(method, typed(), held, fallback)).toStrictEqual(value);
    });

    it("gives the default for a missing key", () => {
        // docs/php-parity/Arr/subclass-all.json, "string-missing", "integer-missing", "float-missing",
        // "boolean-missing", "array-missing"
        expect(call(method, typed(), "missing", fallback)).toStrictEqual(
            fallback,
        );
    });

    it("throws for a missing key without a default", () => {
        // docs/php-parity/Arr/subclass-all.json, "string-missing-no-default", "integer-missing-no-default",
        // "float-missing-no-default", "boolean-missing-no-default", "array-missing-no-default"
        expect(() => call(method, typed(), "missing")).toThrow(
            `Array value for key [missing] must be ${expected}, NULL found.`,
        );
    });

    it("throws for an item of another type", () => {
        // docs/php-parity/Arr/subclass-all.json, "string-wrong-type", "integer-wrong-type", "float-wrong-type",
        // "boolean-wrong-type", "array-wrong-type"
        expect(() => call(method, typed(), other, fallback)).toThrow(
            `Array value for key [${other}] must be ${expected}, ${found} found.`,
        );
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
        expect(call("flatten", [secretLast()])).toStrictEqual([1]);
        expect(call("flatten", [three()])).toStrictEqual([1, 2]);
    });

    it("stops at the depth it is given", () => {
        const rows = new FirstTwoTarget([[1, [2]], 3, [[4]]]);

        // JS-only: no row gives a depth; the collection counts for no level, as the array it stands for does not.
        expect(call("flatten", rows, 1)).toStrictEqual([1, [2], 3, [4]]);
    });
});

describe("collapse", () => {
    it("loops over the stored items of the collection it is given", () => {
        // docs/php-parity/Arr/subclass-all.json, "collapse", "collapse-first-two"
        expect(
            call(
                "collapse",
                new PublicUserTarget([
                    ["id", [1]],
                    ["secret", ["x"]],
                ]),
            ),
        ).toStrictEqual([1, "x"]);
        expect(
            call("collapse", new FirstTwoTarget([[1], [2], [3]])),
        ).toStrictEqual([1, 2, 3]);
    });

    it("reads an item that is a collection through its all()", () => {
        // docs/php-parity/Arr/subclass-all.json, "collapse-item", "collapse-item-first-two"
        expect(call("collapse", [secretLast()])).toStrictEqual({ id: 1 });
        expect(call("collapse", [three()])).toStrictEqual([1, 2]);
    });

    it("leaves out a Map among the items of the collection it is given", () => {
        const rows = [new Map([["a", 1]]), [2]];

        // JS-only: PHP has no Map, and one inside a list is no array that collapse() walks.
        expect(call("collapse", rows)).toStrictEqual([2]);
        expect(call("collapse", new FirstTwoTarget(rows))).toStrictEqual([2]);
    });
});

describe("from", () => {
    it("gives what all() shows", () => {
        // docs/php-parity/Arr/subclass-all.json, "from", "from-first-two"
        expect(call("from", secretLast())).toStrictEqual({ id: 1 });
        expect(call("from", three())).toStrictEqual([1, 2]);
    });

    it("gives a copy, which a write does not take back to the collection", () => {
        const items = { id: 1 };
        const given = call("from", new ItemsTarget(items));
        Reflect.set(given as object, "id", 2);

        // JS-only: PHP copies an array when it is written to.
        expect(items).toStrictEqual({ id: 1 });
    });

    it("gives a copy of a list too", () => {
        const items = [1, 2];
        const given = call("from", new ItemsTarget(items)) as number[];
        given.push(3);

        // JS-only: PHP copies an array when it is written to.
        expect(items).toStrictEqual([1, 2]);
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
        expect(call("pluck", [secretLast()], "secret")).toStrictEqual(["x"]);
        expect(call("pluck", [three()], "2")).toStrictEqual([3]);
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
        expect(withCalls("mapSpread", [three()], count)).toStrictEqual({
            result: [4],
            calls: [[1, 2, 3, 0]],
        });
        // JS-only: PHP throws for "mapSpread-item", as it spreads by name and takes no unnamed key after that.
        expect(withCalls("mapSpread", [secretLast()], count)).toStrictEqual({
            result: [3],
            calls: [[1, "x", 0]],
        });
    });

    it("walks the stored rows of the collection it is given", () => {
        const rows = new PublicUserTarget([
            ["a", [1]],
            ["secret", ["x"]],
        ]);

        // JS-only: PHP throws for "mapSpread", as it takes an array only; it is a loop here, so it hides nothing.
        expect(withCalls("mapSpread", rows, count)).toStrictEqual({
            result: [2, 2],
            calls: [
                [1, 0],
                ["x", 1],
            ],
        });
    });
});

describe("mapWithKeys", () => {
    it("loops over the stored items of a collection that the callback returns", () => {
        // docs/php-parity/Arr/subclass-all.json, "mapWithKeys-collection", "mapWithKeys-subclass"
        expect(call("mapWithKeys", [1], plain)).toStrictEqual({ a: 1 });
        expect(call("mapWithKeys", [1], secretLast)).toStrictEqual({
            id: 1,
            secret: "x",
        });
        // docs/php-parity/Arr/subclass-all.json, "mapWithKeys-first-two"; a list is a record here
        expect(call("mapWithKeys", [1], three)).toStrictEqual({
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
        // JS-only: a list, at each depth, for which no row asks.
        expect(call("query", [make(), 2])).toBe("1=2");
        expect(call("query", [[make()], 2])).toBe("1=2");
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
        "keeps the array at the path of a collection in the list: %s",
        (_, path, make, kept) => {
            const held = make();

            // docs/php-parity/Arr/subclass-all.json, "push-held-list", "push-held-keyed-array", "push-held-hidden-key",
            // "push-held-missing-index", "push-held-missing-key", "push-held-two-deep", "push-held-array-below",
            // "push-held-two-deep-missing-key", "push-held-array-access"
            expect(call("push", [held], `0.${path}`, "b")).toStrictEqual([
                kept,
            ]);
            expect(held).toStrictEqual(make());
        },
    );

    it.each(refusedPushRows)(
        "refuses what is no array at the path of a collection in the list: %s",
        (_, make, type) => {
            const list = [make()];

            // docs/php-parity/Arr/subclass-all.json, "push-held-integer", "push-held-null", "push-held-collection"
            expect(() => call("push", list, "0.tags", "b")).toThrow(
                `Array value for key [0.tags] must be an array, ${type} found.`,
            );
            expect(list).toStrictEqual([make()]);
        },
    );

    it("keeps nothing of an object that is no collection", () => {
        class Holder {
            held = ["a"];
        }

        const list = [new StoredItemsTarget([["user", new Holder()]])];

        // docs/php-parity/Arr/subclass-all.json, "push-held-object-below"
        expect(call("push", list, "0.user.held", "b")).toStrictEqual([
            { user: { held: ["b"] } },
        ]);
    });

    it("pushes onto a copy of a Map that a collection in the list holds", () => {
        const tags = new Map<unknown, unknown>([
            [5, "a"],
            [2, "z"],
        ]);
        const list = [new StoredItemsTarget([["tags", tags]])];

        // JS-only: a Map stands for a PHP array whose integer keys are out of order.
        expect(call("push", list, "0.tags", "b", "c")).toStrictEqual([
            {
                tags: new Map<unknown, unknown>([
                    [5, "a"],
                    [2, "z"],
                    [6, "b"],
                    [7, "c"],
                ]),
            },
        ]);
        expect([...tags.keys()]).toStrictEqual([5, 2]);
    });

    it("reads undefined at the path of a collection in the list as a missing key", () => {
        const list = [new StoredItemsTarget([["tags", undefined]])];

        // JS-only: PHP has no undefined.
        expect(call("push", list, "0.tags", "b")).toStrictEqual([
            { tags: ["b"] },
        ]);
    });

    it("leaves out a missing index after the last item that a collection in the list holds", () => {
        const list = [new StoredItemsTarget([["tags", trailing()]])];

        // JS-only: PHP's array has no length of its own, so no index is missing there after the last item.
        expect(call("push", list, "0.tags", "b")).toStrictEqual([
            { tags: [1, 3, "b"] },
        ]);
    });

    it("refuses Object.prototype at the path of a collection in the list", () => {
        const list = [new StoredItemsTarget([["tags", Object.prototype]])];

        // JS-only: PHP has no prototypes. push() refuses one that the list holds itself too.
        expect(() => call("push", list, "0.tags", "b")).toThrow(
            "Array value for key [0.tags] must be an array, object found.",
        );
        expect(() => call("push", [Object.prototype], 0, "b")).toThrow(
            "Array value for key [0] must be an array, object found.",
        );
    });
});

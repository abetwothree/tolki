import * as Data from "@tolki/data";
import { describe, expect, it } from "vitest";

import {
    heldPushRows,
    PublicUserTarget,
    refusedPushRows,
    StoredItemsTarget,
} from "../../path/__tests__/item-rows.js";

/** A collection that hides nothing. */
const plain = () => new StoredItemsTarget([["a", 1]]);

/** A collection that hides its secret. */
const user = () =>
    new PublicUserTarget([
        ["id", 1],
        ["secret", "x"],
    ]);

/** The user above, which can be looped over too, as a Collection can. */
class IterableUserTarget extends PublicUserTarget {
    [Symbol.iterator]() {
        return this.entriesInOrder()
            .map(([, value]) => value)
            .values();
    }
}

describe.each([
    ["dataString", "secret", "x", "n", "none", "a string, integer"],
    ["dataInteger", "n", 1, "f", 7, "an integer, double"],
    ["dataFloat", "f", 1.5, "secret", 2.5, "a float, string"],
    ["dataBoolean", "t", true, "n", false, "a boolean, integer"],
    ["dataItem", "o", { a: 1 }, "n", { a: 0 }, "an object, integer"],
] as const)("%s", (method, held, value, other, fallback, types) => {
    /** Read a key of a collection that hides its secret, which the types reject. */
    const read = (key: string): unknown =>
        Reflect.apply(Data[method], undefined, [
            new PublicUserTarget([
                ["secret", "x"],
                ["n", 1],
                ["f", 1.5],
                ["t", true],
                ["o", { a: 1 }],
            ]),
            key,
            fallback,
        ]);

    it("reads a collection by its own keys", () => {
        // docs/php-parity/Arr/subclass-all.json, "string-found", "integer-found", "float-found", "boolean-found"
        // JS-only: dataItem() reads a record where Arr::array() reads an array, as objectItem() of obj does.
        expect(read(held)).toStrictEqual(value);
        // docs/php-parity/Arr/subclass-all.json, "string-missing", "integer-missing", "float-missing",
        // "boolean-missing"
        expect(read("missing")).toStrictEqual(fallback);
        // docs/php-parity/Arr/subclass-all.json, "string-wrong-type", "integer-wrong-type", "float-wrong-type",
        // "boolean-wrong-type"
        // JS-only: the message names an object, as obj's getters read what is no list.
        expect(() => read(other)).toThrow(
            `Object value for key [${other}] must be ${types} found.`,
        );
    });
});

describe("dataQuery", () => {
    it.each([
        ["collection", plain],
        ["subclass", user],
        [
            "subclass that is iterable",
            () =>
                new IterableUserTarget([
                    ["id", 1],
                    ["secret", "x"],
                ]),
        ],
    ])("writes nothing for a %s", (_, make) => {
        // docs/php-parity/Arr/subclass-all.json, "query-collection", "query-subclass"
        expect(Data.dataQuery(make())).toBe("");
        // docs/php-parity/Arr/subclass-all.json, "query-collection-item", "query-subclass-item"
        expect(Data.dataQuery({ p: make(), q: 2 })).toBe("q=2");
        // docs/php-parity/Arr/subclass-all.json, "query-collection-nested", "query-subclass-nested"
        expect(Data.dataQuery({ p: { c: make() }, q: 2 })).toBe("q=2");
    });

    it("writes the values of any other iterable", () => {
        // JS-only: PHP has no Set, and http_build_query() takes no Traversable.
        expect(Data.dataQuery(new Set([1, 2]))).toBe("0=1&1=2");
    });
});

describe("dataMapWithKeys", () => {
    it.each([
        ["a list", [1]],
        ["an object", { k: 1 }],
    ])(
        "loops over a collection that the callback returns, for %s",
        (_, data) => {
            const map = (callback: () => unknown): unknown =>
                Reflect.apply(Data.dataMapWithKeys, undefined, [
                    data,
                    callback,
                ]);

            // docs/php-parity/Arr/subclass-all.json, "mapWithKeys-collection", "mapWithKeys-subclass"
            expect(map(plain)).toStrictEqual({ a: 1 });
            expect(map(user)).toStrictEqual({ id: 1, secret: "x" });
        },
    );
});

describe("dataMapSpread", () => {
    it("gives a list for a collection, and hands over each row's position", () => {
        const rows = new IterableUserTarget([
            ["id", [1, 2]],
            ["secret", [3]],
        ]);

        // JS-only: PHP's mapSpread() takes no collection. One goes to arr as the list of its items, whatever its keys.
        expect(
            Data.dataMapSpread(rows, (...args: unknown[]) => args),
        ).toStrictEqual([
            [1, 2, 0],
            [3, 1],
        ]);
    });
});

describe.each<[string, string, (held: unknown) => unknown]>([
    ["a list", "0", (held) => [held]],
    ["an object", "held", (held) => ({ held })],
])("dataPush of %s", (_, key, around) => {
    /** Push "b" at a path of a collection that the data holds, which the types reject. */
    const push = (held: unknown, path: string): unknown =>
        Reflect.apply(Data.dataPush as () => unknown, undefined, [
            around(held),
            `${key}.${path}`,
            "b",
        ]);

    it.each(heldPushRows)(
        "keeps the array at the path of a collection: %s",
        (_, path, make, kept) => {
            const held = make();

            // docs/php-parity/Arr/subclass-all.json, "push-held-list", "push-held-list-in-record" and each other row of
            // `heldPushRows`
            expect(push(held, path)).toStrictEqual(around(kept));
            expect(held).toStrictEqual(make());
        },
    );

    it.each(refusedPushRows)(
        "refuses what is no array at the path of a collection: %s",
        (_, make, type) => {
            // docs/php-parity/Arr/subclass-all.json, "push-held-integer", "push-held-null", "push-held-collection",
            // "push-held-integer-in-record", "push-held-null-in-record", "push-held-collection-in-record"
            expect(() => push(make(), "tags")).toThrow(
                `Array value for key [${key}.tags] must be an array, ${type} found.`,
            );
        },
    );
});

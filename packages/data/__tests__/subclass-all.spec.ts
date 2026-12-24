import * as Data from "@tolki/data";
import { describe, expect, it } from "vitest";

import {
    PublicUserTarget,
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

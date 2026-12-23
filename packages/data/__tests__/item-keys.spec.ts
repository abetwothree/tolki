import * as Data from "@tolki/data";
import { describe, expect, it } from "vitest";

import { itemRows, ItemsTarget } from "../../path/__tests__/item-rows.js";

const kinds = itemRows((items) => new ItemsTarget(items));

// For keys and rows the types reject.
const apply = (
    method: (...args: never[]) => unknown,
    ...args: unknown[]
): unknown => Reflect.apply(method, undefined, args);

/** The rows at the given indexes, in that order. */
const at = (rows: readonly unknown[], indexes: readonly number[]) =>
    indexes.map((index) => rows[index]);

/** The same rows as a list, under string keys as an object, and as a Map. */
const backings = (rows: readonly unknown[]) => {
    const entries = rows.map((row, index) => [`k${index}`, row] as const);

    return [rows, Object.fromEntries(entries), new Map(entries)];
};

/** The rows of a result, in its order. */
const resultRows = (
    method: (...args: never[]) => unknown,
    ...args: unknown[]
): unknown[] => Object.values(apply(method, ...args) as object);

describe("dataSort", () => {
    // docs/php-parity/Arr/item-keys.json, "sort-wildcard" and its siblings. An array key is a sort list here.
    it.each(kinds.filter(({ slug }) => slug !== "array-path"))(
        "reads $slug rows",
        ({ rows, key, sorted }) => {
            for (const data of backings(rows)) {
                expect(resultRows(Data.dataSort, data, key)).toStrictEqual(
                    at(rows, sorted),
                );
            }
        },
    );

    it("orders an undefined item of a list as null through a sort list", () => {
        // JS-only: PHP has no undefined, so it sorts as null does, as over an object.
        const rows = [{ a: 2 }, undefined, { a: 1 }];

        expect(apply(Data.dataSort, rows, ["a"])).toStrictEqual(
            at(rows, [1, 2, 0]),
        );
    });
});

describe("dataSortDesc", () => {
    // docs/php-parity/Arr/item-keys.json, "sortDesc-wildcard" and its siblings. An array key is a sort list here.
    it.each(kinds.filter(({ slug }) => slug !== "array-path"))(
        "reads $slug rows",
        ({ rows, key, sortedDesc }) => {
            for (const data of backings(rows)) {
                expect(resultRows(Data.dataSortDesc, data, key)).toStrictEqual(
                    at(rows, sortedDesc),
                );
            }
        },
    );

    it("orders an undefined item of a list as null through a sort list", () => {
        // JS-only: PHP has no undefined, so it sorts as null does, as over an object.
        const rows = [{ a: 2 }, undefined, null, { a: 1 }];

        expect(apply(Data.dataSortDesc, rows, ["a"])).toStrictEqual(
            at(rows, [0, 3, 1, 2]),
        );
    });
});

describe("dataPluck", () => {
    // docs/php-parity/Arr/item-keys.json, "pluck-wildcard" and its siblings
    it.each(kinds)("reads $slug rows", ({ rows, key, values }) => {
        for (const data of backings(rows)) {
            expect(apply(Data.dataPluck, data, key)).toStrictEqual(values);
        }
    });
});

describe("dataChunkBy", () => {
    // docs/php-parity/Collection/item-keys.json, "chunkBy-wildcard" and its siblings
    it.each(kinds)("reads $slug rows", ({ rows, key, chunks }) => {
        for (const data of backings(rows)) {
            expect(
                resultRows(Data.dataChunkBy, data, key).map(
                    (chunk) => Object.keys(chunk as object).length,
                ),
            ).toStrictEqual(chunks);
        }
    });
});

describe("dataContains", () => {
    // docs/php-parity/Collection/item-keys.json, "contains-wildcard" and its siblings
    it.each(kinds)("reads $slug rows", ({ rows, key, needle, found }) => {
        for (const data of backings(rows)) {
            expect(apply(Data.dataContains, data, key, needle)).toBe(found);
        }
    });
});

describe("dataContainsStrict", () => {
    // docs/php-parity/Collection/item-keys.json, "containsStrict-wildcard" and its siblings
    it.each(kinds)("reads $slug rows", ({ rows, key, needle, found }) => {
        for (const data of backings(rows)) {
            expect(apply(Data.dataContainsStrict, data, key, needle)).toBe(
                found,
            );
        }
    });
});

describe("dataKeyBy", () => {
    // docs/php-parity/Arr/item-keys.json, "keyBy-wildcard" and its siblings
    it.each(kinds)("reads $slug rows", ({ rows, key, keyed }) => {
        for (const data of backings(rows)) {
            if (keyed === null) {
                expect(() => apply(Data.dataKeyBy, data, key)).toThrow(
                    new TypeError(
                        "Cannot access offset of type array on array",
                    ),
                );

                continue;
            }

            const expected = Object.fromEntries(
                Object.entries(keyed).map(([name, index]) => [
                    name,
                    rows[index],
                ]),
            );

            expect(apply(Data.dataKeyBy, data, key)).toStrictEqual(expected);
        }
    });
});

describe("dataExists", () => {
    it("is false for an array key over a list, as over an object", () => {
        // docs/php-parity/Arr/item-keys.json, "exists-array-key"
        // JS-only: PHP throws a TypeError; the port answers false.
        expect(apply(Data.dataExists, ["x"], ["0"])).toBe(false);
        expect(apply(Data.dataExists, { 0: "x" }, ["0"])).toBe(false);
    });
});

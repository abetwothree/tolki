import { sort, sortDesc, sortRecursive, sortRecursiveDesc } from "@tolki/obj";
import { describe, expect, it } from "vitest";

import {
    uncomparableKeys,
    uncomparableLists,
    uncomparableRows,
} from "../../arr/__tests__/uncomparable-sort-rows.js";

/** A text key for each index, as a record would list the indexes themselves in ascending order. */
const named = (places: number[]) => places.map((place) => `i${place}`);

/** A record with one row for each item, which holds it under `k`. */
const rowsOf = (items: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(items).map(([key, k]) => [key, { k }]));

describe("a record of items that PHP puts in no single order", () => {
    it("knows each recorded row", () => {
        expect([
            ...uncomparableLists.map(([label]) => label),
            "keyed-arrays",
            "nested-list-and-keys",
            "nested-list-with-null",
        ]).toEqual([...uncomparableRows.keys()]);
    });

    // docs/php-parity/Arr/uncomparable-sort.json, "two-arrays" to "emoji-and-FFFD"
    describe.each(uncomparableLists)("%s", (_label, row) => {
        const { items } = row;
        const record = Object.fromEntries(
            items.map((item, place) => [`i${place}`, item]),
        );
        const rows = rowsOf(record);

        it("is sorted as Laravel sorts it", () => {
            expect(Object.keys(sort(record))).toEqual(
                named(row["sort($items)"]),
            );
            expect(Object.keys(sort(rows, "k"))).toEqual(
                named(row["sort($rows, 'k')"]),
            );
            expect(Object.keys(sort(rows, ["k"]))).toEqual(
                named(row["sort($rows, ['k'])"]),
            );
            expect(Object.keys(sort(rows, [["k", "desc"]]))).toEqual(
                named(row["sort($rows, [['k', 'desc']])"]),
            );
        });

        it("is sorted in descending order as Laravel sorts it", () => {
            expect(Object.keys(sortDesc(record))).toEqual(
                named(row["sortDesc($items)"]),
            );
            expect(Object.keys(sortDesc(rows, "k"))).toEqual(
                named(row["sortDesc($rows, 'k')"]),
            );
            expect(Object.keys(sortDesc(rows, ["k"]))).toEqual(
                named(row["sortDesc($rows, ['k'])"]),
            );
        });

        it("is sorted recursively as Laravel sorts it, when its keys are those of a list", () => {
            expect(Object.values(sortRecursive({ ...items }))).toEqual(
                row["sortRecursive($items)"],
            );
            expect(Object.values(sortRecursiveDesc({ ...items }))).toEqual(
                row["sortRecursiveDesc($items)"],
            );
            expect(sortRecursive({ list: items })).toEqual({
                list: row["sortRecursive($items)"],
            });
            expect(sortRecursiveDesc({ list: items })).toEqual({
                list: row["sortRecursiveDesc($items)"],
            });
        });
    });

    it("keeps its keys", () => {
        // docs/php-parity/Arr/uncomparable-sort.json, "keyed-arrays"
        const row = uncomparableRows.get("keyed-arrays");
        const items = { x: { a: 1 }, y: { b: 1 }, z: { c: 1 } };
        const rows = rowsOf(items);

        expect({
            "sort($items)": Object.keys(sort(items)),
            "sort($rows, 'k')": Object.keys(sort(rows, "k")),
            "sort($rows, ['k'])": Object.keys(sort(rows, ["k"])),
            "sortDesc($items)": Object.keys(sortDesc(items)),
            "sortDesc($rows, 'k')": Object.keys(sortDesc(rows, "k")),
            "sortDesc($rows, ['k'])": Object.keys(sortDesc(rows, ["k"])),
        }).toEqual(row);
    });
});

describe("sortRecursive", () => {
    it("sorts a list by value and any other array by key", () => {
        const items = {
            list: [{ b: 1 }, 5, { a: 1 }],
            keys: { 10: "x", 9: "y", "1a": "z" },
        };
        const sorted = sortRecursive(items);
        const reversed = sortRecursiveDesc(items);

        // docs/php-parity/Arr/uncomparable-sort.json, "nested-list-and-keys"
        expect(Object.keys(sorted)).toEqual(["keys", "list"]);
        expect(sorted.list).toEqual([5, { a: 1 }, { b: 1 }]);
        expect(Object.keys(reversed)).toEqual(["list", "keys"]);
        expect(reversed.list).toEqual([{ b: 1 }, { a: 1 }, 5]);
        // JS-only: a record lists its integer keys first and ascending, whatever order it is given.
        expect(sorted.keys).toEqual(items.keys);
    });

    it("puts the null of a nested list below its numbers", () => {
        const items = { a: [1, null, 3] };

        // docs/php-parity/Arr/uncomparable-sort.json, "nested-list-with-null"
        expect(uncomparableRows.get("nested-list-with-null")).toEqual({
            "sortRecursive($items)": sortRecursive(items),
            "sortRecursiveDesc($items)": sortRecursiveDesc(items),
        });
    });

    it("sorts keys that PHP puts in no single order by the steps of its sort", () => {
        // docs/php-parity/Collection/uncomparable-sort.json, "sortKeys-text-cycle"
        expect(uncomparableKeys).toHaveLength(6);

        for (const { keys, ...row } of uncomparableKeys) {
            const items = Object.fromEntries(keys.map((key) => [key, 1]));

            expect(Object.keys(sortRecursive(items))).toEqual(
                row["sortRecursive()"],
            );
            expect(Object.keys(sortRecursiveDesc(items))).toEqual(
                row["sortRecursiveDesc()"],
            );
        }
    });
});

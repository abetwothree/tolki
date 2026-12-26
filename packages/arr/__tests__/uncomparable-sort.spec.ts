import { sort, sortDesc, sortRecursive, sortRecursiveDesc } from "@tolki/arr";
import { describe, expect, it } from "vitest";

import {
    uncomparableKeys,
    uncomparableLists,
} from "./uncomparable-sort-rows.js";

describe("a list that PHP puts in no single order", () => {
    it("knows each recorded list", () => {
        expect(uncomparableLists).toHaveLength(9);
    });

    // docs/php-parity/Arr/uncomparable-sort.json, "two-arrays" to "emoji-and-FFFD"
    describe.each(uncomparableLists)("%s", (_label, row) => {
        const { items } = row;
        const rows = items.map((k, place) => ({ k, place }));
        const itemsAt = (places: number[]) => places.map((at) => items[at]);
        const placesOf = (sorted: { place: number }[]) =>
            sorted.map(({ place }) => place);

        it("is sorted as Laravel sorts it", () => {
            expect(sort(items)).toEqual(itemsAt(row["sort($items)"]));
            expect(placesOf(sort(rows, "k"))).toEqual(row["sort($rows, 'k')"]);
            expect(placesOf(sort(rows, (item) => item.k))).toEqual(
                row["sort($rows, 'k')"],
            );
            expect(placesOf(sort(rows, ["k"]))).toEqual(
                row["sort($rows, ['k'])"],
            );
            expect(placesOf(sort(rows, [["k", "desc"]]))).toEqual(
                row["sort($rows, [['k', 'desc']])"],
            );
        });

        it("is sorted in descending order as Laravel sorts it", () => {
            expect(sortDesc(items)).toEqual(itemsAt(row["sortDesc($items)"]));
            expect(placesOf(sortDesc(rows, "k"))).toEqual(
                row["sortDesc($rows, 'k')"],
            );
            expect(placesOf(sortDesc(rows, ["k"]))).toEqual(
                row["sortDesc($rows, ['k'])"],
            );
        });

        it("is sorted recursively as Laravel sorts it", () => {
            expect(sortRecursive(items)).toEqual(row["sortRecursive($items)"]);
            expect(sortRecursiveDesc(items)).toEqual(
                row["sortRecursiveDesc($items)"],
            );
        });

        it("is sorted recursively when it is a record with the keys of a list", () => {
            const [sorted] = sortRecursive([{ ...items }]) as object[];
            const [reversed] = sortRecursiveDesc([{ ...items }]) as object[];

            expect(Object.values(sorted as object)).toEqual(
                row["sortRecursive($items)"],
            );
            expect(Object.values(reversed as object)).toEqual(
                row["sortRecursiveDesc($items)"],
            );
        });
    });
});

describe("sort", () => {
    it("sorts the items the list held before its callback ran", () => {
        const items = [3, 1, 2];
        const sorted = sort(items, (value) => {
            items.fill(9);

            return value;
        });

        // JS-only: Arr::sort() gets its array by value, so no callback can write into what it sorts.
        expect(sorted).toEqual([1, 2, 3]);
    });
});

describe("sortRecursive", () => {
    it("sorts a list inside a list by value and a record by key", () => {
        const list = [{ b: 1 }, 5, { a: 1 }];

        // docs/php-parity/Arr/uncomparable-sort.json, "nested-list-and-keys"
        expect(sortRecursive([list])).toEqual([[5, { a: 1 }, { b: 1 }]]);
        expect(sortRecursiveDesc([list])).toEqual([[{ b: 1 }, { a: 1 }, 5]]);
    });

    it("sorts keys that PHP puts in no single order by the steps of its sort", () => {
        // docs/php-parity/Collection/uncomparable-sort.json, "sortKeys-text-cycle"
        expect(uncomparableKeys).toHaveLength(6);

        for (const { keys, ...row } of uncomparableKeys) {
            const items = [Object.fromEntries(keys.map((key) => [key, 1]))];
            const [sorted] = sortRecursive(items) as object[];
            const [reversed] = sortRecursiveDesc(items) as object[];

            expect(Object.keys(sorted as object)).toEqual(
                row["sortRecursive()"],
            );
            expect(Object.keys(reversed as object)).toEqual(
                row["sortRecursiveDesc()"],
            );
        }
    });
});

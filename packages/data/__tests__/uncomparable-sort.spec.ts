import { dataSort, dataSortDesc } from "@tolki/data";
import { describe, expect, it } from "vitest";

import { uncomparableLists } from "../../arr/__tests__/uncomparable-sort-rows.js";

describe("a list that PHP puts in no single order", () => {
    // docs/php-parity/Arr/uncomparable-sort.json, "two-arrays" to "emoji-and-FFFD"
    it.each(uncomparableLists)(
        "%s is sorted as Laravel sorts it",
        (_label, row) => {
            const { items } = row;
            const itemsAt = (places: number[]) => places.map((at) => items[at]);
            const record = Object.fromEntries(
                items.map((item, at) => [`i${at}`, item]),
            );
            const named = (places: number[]) => places.map((at) => `i${at}`);

            expect(dataSort(items)).toEqual(itemsAt(row["sort($items)"]));
            expect(dataSortDesc(items)).toEqual(
                itemsAt(row["sortDesc($items)"]),
            );
            expect(Object.keys(dataSort(record))).toEqual(
                named(row["sort($items)"]),
            );
            expect(Object.keys(dataSortDesc(record))).toEqual(
                named(row["sortDesc($items)"]),
            );
        },
    );
});

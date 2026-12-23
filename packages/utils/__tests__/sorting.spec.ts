import { phpSortComparator } from "@tolki/utils";
import { describe, expect, it } from "vitest";

describe("phpSortComparator", () => {
    it("casts a number past PHP's int range to its low 64 bits, so 1e19 sorts backwards and 2**64 ties", () => {
        // docs/php-parity/Collection/sort.json, "C32-G-sort-comparator-past-int-range"
        expect(
            [3, 1, 2].sort(
                phpSortComparator(
                    (a: number, b: number) => Math.sign(a - b) * 1e19,
                ),
            ),
        ).toEqual([3, 2, 1]);
        expect(
            [3, 1, 2].sort(
                phpSortComparator(
                    (a: number, b: number) => Math.sign(a - b) * 2 ** 64,
                ),
            ),
        ).toEqual([3, 1, 2]);
    });

    it("sorts by a comparator answering a bool, as PHP's usort() falls back for one", () => {
        // docs/php-parity/Collection/sort.json, "C32-G-sort-bool-comparator"
        expect(
            [3, 1, 2].sort(phpSortComparator((a: number, b: number) => a > b)),
        ).toEqual([1, 2, 3]);
        expect(
            [3, 1, 2].sort(phpSortComparator((a: number, b: number) => a < b)),
        ).toEqual([3, 2, 1]);
        expect(
            [5, 3, 9, 1, 7, 2, 8].sort(
                phpSortComparator((a: number, b: number) => a > b),
            ),
        ).toEqual([1, 2, 3, 5, 7, 8, 9]);
        expect([3, 1, 2].sort(phpSortComparator(() => false))).toEqual([
            3, 1, 2,
        ]);
    });

    it("casts a number to an int, so a fraction below 1, NAN or an infinity ties", () => {
        // docs/php-parity/Collection/sort.json, "C32-G-sort-comparator-int-cast"
        expect(
            [3, 1, 2].sort(
                phpSortComparator((a: number, b: number) => (a - b) / 10),
            ),
        ).toEqual([3, 1, 2]);
        expect(
            [3, 1, 2].sort(
                phpSortComparator(
                    (a: number, b: number) => Math.sign(a - b) * Infinity,
                ),
            ),
        ).toEqual([3, 1, 2]);
        expect([3, 1, 2].sort(phpSortComparator(() => NaN))).toEqual([3, 1, 2]);
        // CollectionTest::testSortWithCallback
        expect(
            [5, 3, 1, 2, 4].sort(
                phpSortComparator((a: number, b: number) => a - b),
            ),
        ).toEqual([1, 2, 3, 4, 5]);
    });
});

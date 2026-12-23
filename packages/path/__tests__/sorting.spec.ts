import * as Path from "@tolki/path";
import type { SortSpec } from "@tolki/types";
import { describe, expect, it } from "vitest";

import { itemRows, ItemsTarget } from "./item-rows.js";

type Row = { age: number };

const compareAges = (spec: SortSpec<Row>, forceDescending = false) =>
    Path.sortSpecsComparator<Row>([spec], forceDescending)(
        { age: 2 },
        { age: 10 },
    );

// For descriptors and keys the types reject.
const comparatorOf = (
    specs: readonly unknown[],
    forceDescending = false,
): ((a: unknown, b: unknown) => number) =>
    Reflect.apply(Path.sortSpecsComparator, undefined, [
        specs,
        forceDescending,
    ]);

describe("sortSpecsComparator", () => {
    it("answers as a comparator descriptor does, reading the bool it gives", () => {
        const greater = (a: number, b: number) => a > b;

        // docs/php-parity/Collection/sortBy.json, "C32-G-sortBy-bool-comparator"
        for (const forceDescending of [false, true]) {
            const comparator = Path.sortSpecsComparator<number>(
                [greater],
                forceDescending,
            );

            expect(comparator(2, 1)).toBe(1);
            expect(comparator(1, 2)).toBe(-1);
        }
    });

    it("reads a class in a spec as a key path that finds nothing", () => {
        class Panel {}

        // docs/php-parity/Collection/class-values.json, "sortBy-class-key-list"
        for (const spec of [[Panel, "desc"], Panel]) {
            expect(comparatorOf([spec])({ age: 1 }, { age: 2 })).toBe(0);
        }
    });

    it("treats true, 'asc', 'Ascending' and an omitted direction as ascending", () => {
        // PHP-verified: docs/php-parity/Arr/sort.json,
        // "direction tuple [age,"asc"] — string form" and
        // "direction tuple [age,SortDirection::Ascending]".
        for (const spec of [
            "age",
            ["age"],
            ["age", true],
            ["age", "asc"],
            ["age", "Ascending"],
        ] as SortSpec<Row>[]) {
            expect(compareAges(spec)).toBe(-1);
        }
    });

    it("treats every other direction as descending", () => {
        // PHP-verified: docs/php-parity/Arr/sort.json, "direction
        // tuple [age,"desc"] — string form" and "direction tuple [age,"BOGUS"]
        // — default arm is DESCENDING".
        for (const spec of [
            ["age", false],
            ["age", "desc"],
            ["age", "Descending"],
            ["age", "BOGUS"],
        ] as SortSpec<Row>[]) {
            expect(compareAges(spec)).toBe(1);
        }

        // Collection.php::sortByMany reads a null direction as given, so it takes the default arm.
        expect(comparatorOf([["age", null]])({ age: 2 }, { age: 10 })).toBe(1);
    });

    it("lets forceDescending override an explicit ascending direction", () => {
        // PHP-verified: docs/php-parity/Arr/sortDesc.json,
        // "sortDesc overrides an explicit "asc" direction".
        expect(compareAges(["age", "asc"], true)).toBe(1);
    });

    it("runs a comparator descriptor as authored, even under forceDescending", () => {
        // Collection.php::sortByMany runs a callable descriptor as authored; the
        // sortByDesc rewrite only ever touches a comparison's [1] slot.
        const byAge = (a: Row, b: Row) => a.age - b.age;

        expect(compareAges(byAge, true)).toBe(-1);
    });

    it("unwraps a comparator nested in a one-element descriptor", () => {
        // PHP-verified: docs/php-parity/Collection/sortBy.json,
        // "sortBy treats [[fn]] and [fn] the same".
        const byAge = (a: Row, b: Row) => a.age - b.age;

        expect(comparatorOf([[byAge]], true)({ age: 2 }, { age: 10 })).toBe(-1);
    });

    it("asks the next descriptor on a tie", () => {
        // docs/php-parity/Collection/sortBy.json, "sortByMany falls through on an equal first key"
        const comparator = Path.sortSpecsComparator(["a", ["b", "desc"]]);

        expect(comparator({ a: 1, b: 1 }, { a: 1, b: 2 })).toBe(1);
    });

    it("asks the next descriptor only when an answer is 0", () => {
        const first = { x: 1, y: 2 };
        const second = { x: 1, y: 1 };
        const answer = (compare: unknown) =>
            comparatorOf([compare, "y"])(first, second);

        // docs/php-parity/Collection/sortBy.json, "C32-G-sortBy-bool-comparator": "bool ahead of y",
        // "fraction ahead of y" and "zero ahead of y"
        const byBool = answer((p: typeof first, q: typeof first) => p.x > q.x);

        // A false asked again negates to -0, which sort() reads as 0.
        expect(Math.abs(byBool)).toBe(0);
        expect(answer(() => 0.5)).toBe(0);
        expect(answer(() => 0)).toBe(1);
        // Collection.php::sortByMany returns any answer that is not identical to 0, a null one too.
        expect(answer(() => null)).toBe(0);
    });

    it("swaps the operands of a descending key", () => {
        // docs/php-parity/Php/spaceship.json, "spaceship on keyed arrays with disjoint keys"
        // and ", reversed": greater either way round, so negating the answer would differ.
        const comparator = Path.sortSpecsComparator([["k", "desc"]]);

        expect(comparator({ k: { a: 1 } }, { k: { b: 1 } })).toBe(1);
    });

    // docs/php-parity/Arr/item-keys.json, "sort-list-<slug>" and "sort-list-desc-<slug>"
    it.each(itemRows((items) => new ItemsTarget(items)))(
        "reads the whole data_get() syntax in $slug rows",
        ({ key, rows, sorted, sortedDesc }) => {
            const order = (direction: "asc" | "desc") => {
                const compare = comparatorOf([[key, direction]]);

                return [...rows.keys()].sort((a, b) =>
                    compare(rows[a], rows[b]),
                );
            };

            expect(order("asc")).toEqual(sorted);
            expect(order("desc")).toEqual(sortedDesc);
        },
    );

    it("is a no-op for an empty list", () => {
        // docs/php-parity/Arr/item-keys.json, "sort-empty-list"
        expect([3, 1, 2].sort(Path.sortSpecsComparator([]))).toEqual([3, 1, 2]);
    });
});

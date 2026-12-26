import type { SortSpec } from "@tolki/types";
import {
    compareValues,
    isArray,
    isUndefined,
    phpCompareUsing,
    useAsCallable,
} from "@tolki/utils";

import { itemPathReader } from "./item.js";

/**
 * Get the comparator of a sort list, as `sortByMany` builds it, for `phpSortUsing()`.
 *
 * @param specs - The descriptors, each a path, a `[path, direction]` pair or a comparator of two items
 * @param forceDescending - Sort every path descending, whatever its direction says; a comparator stays as it is
 * @returns A comparator answering -1, 0 or 1, from the first descriptor that does not tie
 * @throws InvalidArgumentException from the returned comparator, when `{first}` or `{last}` meets a scalar or a null
 * that is not an instance's field.
 *
 * @example
 * phpSortUsing([{ a: 1 }, { a: 2 }], sortSpecsComparator([["a", "desc"]])); -> [{ a: 2 }, { a: 1 }]
 */
/* @__NO_SIDE_EFFECTS__ */
export function sortSpecsComparator<TValue>(
    specs: readonly SortSpec<TValue>[],
    forceDescending = false,
): (a: TValue, b: TValue) => number {
    const comparators = specs.map((spec) => {
        return specComparator(spec, forceDescending);
    });

    const compareAll = (a: TValue, b: TValue) => {
        for (const compare of comparators) {
            const answer = compare(a, b);

            if (answer !== 0) {
                return answer;
            }
        }

        return 0;
    };

    return (a, b) => {
        return phpCompareUsing(compareAll, a, b);
    };
}

/**
 * Get the comparator one sort descriptor implies.
 *
 * @param spec - The descriptor
 * @param forceDescending - Sort a path descending, whatever its direction says
 * @returns The descriptor's own comparator, or one comparing what its path reads from two items
 */
function specComparator<TValue>(
    spec: SortSpec<TValue>,
    forceDescending: boolean,
): (a: TValue, b: TValue) => unknown {
    // As Arr::wrap() does, so a comparator in a one-element descriptor is still a comparator.
    const [key, direction] = (isArray(spec) ? spec : [spec]) as readonly [
        unknown,
        unknown?,
    ];

    if (useAsCallable(key)) {
        return key as (a: TValue, b: TValue) => unknown;
    }

    const read = itemPathReader(key);

    // A missing direction is ascending, and an unrecognised one is descending.
    const isAscending =
        isUndefined(direction) ||
        direction === true ||
        direction === "asc" ||
        direction === "Ascending";

    if (forceDescending || !isAscending) {
        // Swapped, not negated: PHP finds two arrays with different keys greater either way round.
        return (a, b) => {
            return compareValues(read(b), read(a));
        };
    }

    return (a, b) => {
        return compareValues(read(a), read(b));
    };
}

import type { PathKey, SortSpec } from "@tolki/types";

import { compareValues } from "./equality.js";
import { isArray, isUndefined } from "./guards.js";
import { useAsCallable } from "./reflect.js";

/**
 * Reads the value a sort descriptor's key names on one item.
 *
 * @deprecated `sortSpecsComparator()` from `@tolki/path` replaces it; released 1.0 arr, obj and collection import it.
 * @param item - The item being sorted.
 * @param key - The descriptor's key path.
 * @returns The value to compare.
 */
export type SortValueResolver = (item: unknown, key: PathKey) => unknown;

/**
 * Build the sort-descriptor comparator factory for one path resolver.
 *
 * `@tolki/utils` sits below every path package, so the caller supplies the resolver.
 *
 * @deprecated `sortSpecsComparator()` from `@tolki/path` replaces it; released 1.0 arr, obj and collection import it.
 * @param resolve - Reads a descriptor's key off an item.
 * @returns A function building the comparator one sort descriptor implies.
 */
/* @__NO_SIDE_EFFECTS__ */
export function createSortSpecComparator(resolve: SortValueResolver) {
    return function sortSpecComparator<TValue>(
        spec: SortSpec<TValue>,
        forceDescending: boolean,
    ): (a: TValue, b: TValue) => number | boolean {
        if (isComparator<TValue>(spec)) {
            return spec;
        }

        // Collection::sortByMany reads [0] off Arr::wrap($comparison) and then
        // tests is_callable, so a comparator nested in a one-element descriptor
        // is still a comparator, never a key path.
        if (isArray(spec) && isComparator<TValue>(spec[0])) {
            return spec[0];
        }

        const [key, direction] = isArray(spec)
            ? (spec as readonly [
                  PathKey,
                  (boolean | "Ascending" | "Descending" | "asc" | "desc")?,
              ])
            : ([spec as PathKey, undefined] as const);

        // The direction comes through Arr::get($comparison, 1, true), so a
        // missing one is ascending and anything unrecognised is descending.
        const isAscending =
            isUndefined(direction) ||
            direction === true ||
            direction === "asc" ||
            direction === "Ascending";
        const isDescending = forceDescending || !isAscending;

        return (a, b) => {
            const comparison = compareValues(resolve(a, key), resolve(b, key));

            return isDescending ? -comparison : comparison;
        };
    };
}

/**
 * Determine whether a sort descriptor is a comparator of two items, which PHP's is_callable() tells from a key path.
 *
 * @param spec - The descriptor, or the first entry of one
 * @returns True for a function that is not a `class`, which the sort reads as a comparator answering a number or a bool
 */
function isComparator<TValue>(
    spec: unknown,
): spec is (a: TValue, b: TValue) => number | boolean {
    return useAsCallable(spec);
}

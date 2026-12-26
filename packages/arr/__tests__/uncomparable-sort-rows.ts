/**
 * The rows of `docs/php-parity/Arr/uncomparable-sort.json` that the specs of arr and obj share. This file matches
 * neither Vitest include pattern, so it is never run as a test.
 */

import { transcript } from "../../utils/__tests__/transcript.js";

/** What Laravel gives for one list: the indexes each sort leaves of it or of its rows, and the sorted items. */
type SortedList = Record<
    | "sort($items)"
    | "sort($rows, 'k')"
    | "sort($rows, ['k'])"
    | "sort($rows, [['k', 'desc']])"
    | "sortDesc($items)"
    | "sortDesc($rows, 'k')"
    | "sortDesc($rows, ['k'])",
    number[]
> &
    Record<
        "items" | "sortRecursive($items)" | "sortRecursiveDesc($items)",
        unknown[]
    >;

/** The keys of one record, and those Laravel leaves after each sort. */
type SortedKeys = Record<
    "keys" | "sortRecursive()" | "sortRecursiveDesc()",
    string[]
>;

/** Each recorded answer, under the label of its row. */
export const uncomparableRows = transcript("Arr/uncomparable-sort");

/** The rows of a list, "two-arrays" to "emoji-and-FFFD". */
export const uncomparableLists = [...uncomparableRows].filter(([, row]) => {
    return Object.hasOwn(row as object, "items");
}) as [string, SortedList][];

/** Keys that PHP puts in no single order, from `docs/php-parity/Collection/uncomparable-sort.json`. */
export const uncomparableKeys = transcript("Collection/uncomparable-sort").get(
    "sortKeys-text-cycle",
) as SortedKeys[];

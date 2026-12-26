import { phpIntCast } from "./cast.js";
import { compareValues } from "./equality.js";
import {
    isBoolean,
    isClassConstructor,
    isDate,
    isNumber,
    isPhpNumeric,
    isString,
    isSymbol,
} from "./guards.js";
import { hasHighUnit } from "./string.js";

/** Whether the item at one place of an order goes after the one at another: all `zend_sort` asks is `cmp(a, b) > 0`. */
type GoesAfter = (place: number, other: number) => boolean;

/** The most items that `zend_sort` leaves to its insertion sort. */
const INSERTION_SORT_LIMIT = 16;

/** The fewest items for which `zend_sort` takes its pivot from five of them rather than three. */
const FIVE_ITEM_PIVOT_SIZE = 1024;

/**
 * Sort items by the key of each one, in the order PHP's `asort()` gives, or `arsort()` when descending.
 *
 * @param items - The items to sort, which stay as they are
 * @param keys - The key of each item, compared as `compareValues()` does
 * @param descending - Whether to sort the greatest key first
 * @returns A new list of the items; two that tie keep their order
 *
 * @example
 * phpSortBy(["a", "b", "c"], [3, 1, 2]); -> ["b", "c", "a"]
 * phpSortBy([{ id: 1 }, { id: 2 }], [1, 2], true); -> [{ id: 2 }, { id: 1 }]
 */
/* @__NO_SIDE_EFFECTS__ */
export function phpSortBy<T>(
    items: readonly T[],
    keys: readonly unknown[],
    descending = false,
): T[] {
    return itemsAt(items, keyOrder(keys, descending ? -1 : 1));
}

/**
 * Sort items by a comparator, which gets the pairs that PHP's `uasort()` gives it, in the same order.
 *
 * @param items - The items to sort, which stay as they are
 * @param compare - A comparator of two items. Its number is cut to an int, and after a `false` it is asked again with
 * the two items swapped
 * @returns A new list of the items; two that tie keep their order
 *
 * @example
 * phpSortUsing([3, 1, 2], (a, b) => a - b); -> [1, 2, 3]
 * phpSortUsing([3, 1, 2], (a, b) => a > b); -> [1, 2, 3]
 */
/* @__NO_SIDE_EFFECTS__ */
export function phpSortUsing<T>(
    items: readonly T[],
    compare: (a: T, b: T) => unknown,
): T[] {
    // A copy, as uasort() sorts one: the comparator may write into the list.
    const held = [...items];

    return itemsAt(
        held,
        stableOrder(held, (a, b) => phpCompareUsing(compare, a, b)),
    );
}

/**
 * Get the indexes that PHP's `array_unique()` keeps when it compares with `SORT_REGULAR`.
 *
 * PHP sorts the values and drops each that equals the one before it, so two equal values both stay when the sort
 * leaves them apart, as it can with arrays of other keys.
 *
 * @param values - The values, which stay as they are
 * @returns The index of each value to keep, ascending
 *
 * @example
 * phpUniqueIndexes([1, "1", 2, 1]); -> [0, 2]
 */
/* @__NO_SIDE_EFFECTS__ */
export function phpUniqueIndexes(values: readonly unknown[]): number[] {
    const distinct = distinctIndexes(values, false);

    if (distinct) {
        return distinct;
    }

    // A class stands for the text Panel::class, which array_unique() always finds again. A symbol has no PHP rule.
    const named = new Set<unknown>();
    const firsts = indexesOf(values).filter((index) => {
        const value = values[index];
        const { size } = named;

        return (
            !(isClassConstructor(value) || isSymbol(value)) ||
            named.add(value).size > size
        );
    });
    const dropped = new Set<number>();
    let kept: number | undefined;

    for (const index of unstableOrder(values, firsts)) {
        if (
            kept === undefined ||
            compareValues(values[kept], values[index]) !== 0
        ) {
            kept = index;
        } else {
            dropped.add(Math.max(kept, index));
            kept = Math.min(kept, index);
        }
    }

    return firsts.filter((index) => !dropped.has(index));
}

/**
 * Get the index of each value that no earlier one equals, when a Set can tell, which is faster than to compare them.
 *
 * @param values - The values, which stay as they are
 * @param strict - Whether to compare as PHP's `===` does, not its `==`
 * @returns The indexes, ascending, or undefined unless a Set finds the values that are equal. For `===`, all must be
 * numbers other than NAN, or all text. For `==`, all must be dates, or numbers and numeric text up to 2**53 - 1, or
 * text that is not numeric and holds no unit from U+D800 up
 *
 * @example
 * distinctIndexes(["b", "a", "b"], true); -> [0, 1]
 * distinctIndexes([1, "1"], false); -> [0]
 * distinctIndexes(["1", "1.0"], true); -> [0, 1]
 * distinctIndexes([1, "1"], true); -> undefined
 */
/* @__NO_SIDE_EFFECTS__ */
export function distinctIndexes(
    values: readonly unknown[],
    strict: boolean,
): number[] | undefined {
    const numbers = strict ? undefined : numbersOf(values);
    const isTold = strict
        ? areAll(values, isNumber) || areAll(values, isString)
        : numbers || arePlainTexts(values);

    if (!isTold) {
        return undefined;
    }

    const items = numbers ?? values;
    const seen = new Set<unknown>();

    return indexesOf(items).filter((index) => {
        const { size } = seen;

        return seen.add(items[index]).size > size;
    });
}

/**
 * Ask a comparator for the order of two items, and read its answer as PHP's `usort()`, `uasort()` and `uksort()` do.
 *
 * A number is cast to an int, so a fraction below 1 ties. A bool is deprecated in PHP 8 but still sorts: `true` is 1,
 * and `false` asks again with the two swapped, where `true` is -1.
 *
 * @param compare - The comparator
 * @param a - The first item
 * @param b - The second item
 * @returns Its answer as -1, 0 or 1
 */
function phpCompareUsing<T>(
    compare: (a: T, b: T) => unknown,
    a: T,
    b: T,
): number {
    const answer = compare(a, b);

    // Subtracted, as negating the 0 of a tie gives -0.
    return answer === false
        ? 0 - answerSign(compare(b, a))
        : answerSign(answer);
}

/**
 * Read a comparator's answers as PHP's `usort()` does, for `Array.prototype.sort`.
 *
 * @deprecated `phpSortUsing()` replaces it, as `Array.prototype.sort` compares other pairs than PHP; released 1.0 arr,
 * obj and collection import it.
 * @param compare - A comparator of two items, answering a number or a bool
 * @returns A comparator answering -1, 0 or 1
 *
 * @example
 * [3, 1, 2].sort(phpSortComparator((a, b) => a > b)); -> [1, 2, 3]
 * [3, 1, 2].sort(phpSortComparator((a, b) => (a - b) / 10)); -> [3, 1, 2]
 */
/* @__NO_SIDE_EFFECTS__ */
export function phpSortComparator<TValue>(
    compare: (a: TValue, b: TValue) => unknown,
): (a: TValue, b: TValue) => number {
    return (a, b) => {
        return phpCompareUsing(compare, a, b);
    };
}

/**
 * The sign of a comparator's answer once PHP casts it to an int.
 *
 * @param answer - The comparator's answer
 * @returns 1 for true, the sign of the int PHP casts a number to (1e19's is -1, as its low 64 bits are), else 0
 */
function answerSign(answer: unknown): number {
    if (isBoolean(answer)) {
        return answer ? 1 : 0;
    }

    return isNumber(answer) ? Math.sign(phpIntCast(answer)) : 0;
}

/**
 * List the indexes of a list, including those it misses.
 *
 * @param list - The list
 * @returns Each index in order
 */
function indexesOf(list: readonly unknown[]): number[] {
    const indexes: number[] = [];

    for (let index = 0; index < list.length; index++) {
        indexes.push(index);
    }

    return indexes;
}

/**
 * Get the items at some indexes.
 *
 * @param items - The items
 * @param order - The indexes, each one of `items`
 * @returns The items in that order
 */
function itemsAt<T>(items: readonly T[], order: readonly number[]): T[] {
    return order.map((index) => items[index] as T);
}

/**
 * Read each value as a number, when the order of those numbers is the one PHP gives the values.
 *
 * @param values - The values
 * @returns The numbers, or undefined unless all values are dates with a time, or all are numbers other than NAN or
 * numeric text up to 2**53 - 1
 */
function numbersOf(values: readonly unknown[]): number[] | undefined {
    const areDates = isDate(values[0]);
    const numbers: number[] = [];

    for (const value of values) {
        const number = areDates ? timeOf(value) : safeNumber(value);

        // PHP finds a NAN greater from either side, so one leaves the order to the steps of its sort.
        if (Number.isNaN(number)) {
            return undefined;
        }

        numbers.push(number);
    }

    return numbers;
}

/**
 * Get the time of a date.
 *
 * @param value - The value
 * @returns Its time in milliseconds, or NaN when it is no date or has no time
 */
function timeOf(value: unknown): number {
    return isDate(value) ? value.getTime() : NaN;
}

/**
 * Read a number, or a numeric text that PHP compares as that number.
 *
 * @param value - The value
 * @returns The number, or NaN for any other value and for text past 2**53 - 1
 */
function safeNumber(value: unknown): number {
    if (!isString(value)) {
        return isNumber(value) ? value : NaN;
    }

    const number = isPhpNumeric(value) ? Number(value) : NaN;

    // PHP tells two such integers in text apart where they round to one number, and two infinite ones by their bytes.
    return Math.abs(number) <= Number.MAX_SAFE_INTEGER ? number : NaN;
}

/**
 * Determine whether each value passes a test, which reads a missing index as `undefined`.
 *
 * @param values - The values
 * @param test - The test
 * @returns True if they do
 */
function areAll(
    values: readonly unknown[],
    test: (value: unknown) => boolean,
): boolean {
    for (const value of values) {
        if (!test(value)) {
            return false;
        }
    }

    return true;
}

/**
 * Determine whether each value is text that JavaScript orders as PHP does.
 *
 * @param values - The values
 * @returns False if one is no text, is numeric, so that PHP may compare it as a number, or holds a high unit
 */
function arePlainTexts(
    values: readonly unknown[],
): values is readonly string[] {
    for (const value of values) {
        if (!isString(value) || isPhpNumeric(value) || hasHighUnit(value)) {
            return false;
        }
    }

    return true;
}

/**
 * Get the order `asort()` puts a list of keys in, or `arsort()`.
 *
 * @param keys - The keys
 * @param direction - 1 to ascend, or -1 to descend
 * @returns The index of each key, sorted
 */
function keyOrder(keys: readonly unknown[], direction: 1 | -1): number[] {
    // PHP's order of these keys has no contradiction, so every stable sort gives it, and the built-in one is faster.
    // Numbers and text have a comparator each, as V8 runs one that meets both up to a third slower.
    const numbers = numbersOf(keys);

    if (numbers) {
        return indexesOf(keys).sort((a, b) => {
            const left = numbers[a] as number;
            const right = numbers[b] as number;

            return left < right ? -direction : left > right ? direction : 0;
        });
    }

    if (arePlainTexts(keys)) {
        return indexesOf(keys).sort((a, b) => {
            const left = keys[a] as string;
            const right = keys[b] as string;

            return left < right ? -direction : left > right ? direction : 0;
        });
    }

    // arsort() negates the answer. It does not swap the two keys, which differs for a pair that is greater both ways.
    return stableOrder(keys, (a, b) => direction * compareValues(a, b));
}

/**
 * Get the order PHP sorts values in, where the first of two that tie stays first, as `asort()` and `uasort()` do.
 *
 * @param values - The values
 * @param compare - Answers a number above 0 when the first goes after the second, and 0 when they tie
 * @returns The index of each value, sorted
 */
function stableOrder<T>(
    values: readonly T[],
    compare: (a: T, b: T) => number,
): number[] {
    return zendSort(indexesOf(values), (left, right) => {
        const sign = compare(values[left] as T, values[right] as T);

        return sign > 0 || (sign === 0 && left > right);
    });
}

/**
 * Get the order `array_unique()` sorts values in, where two that tie can end up either way round.
 *
 * @param values - The values
 * @param indexes - The indexes of the values to sort, which stay as they are
 * @returns Those indexes, sorted
 */
function unstableOrder(
    values: readonly unknown[],
    indexes: readonly number[],
): number[] {
    return zendSort([...indexes], (left, right) => {
        return compareValues(values[left], values[right]) > 0;
    });
}

/**
 * Sort a list of indexes in place with PHP's `zend_sort`.
 *
 * @param order - The indexes
 * @param isGreater - Whether what is at one index goes after what is at another
 * @returns The same list, sorted
 */
function zendSort(
    order: number[],
    isGreater: (left: number, right: number) => boolean,
): number[] {
    sortRange(order, 0, order.length, (place, other) => {
        return isGreater(order[place] as number, order[other] as number);
    });

    return order;
}

/**
 * Sort a part of a list as `zend_sort` does: a quicksort down to 16 items, and an insertion sort for those.
 *
 * @param order - The list, sorted in place
 * @param start - The first place of the part
 * @param end - The place after its last one
 * @param isAfter - Whether the item at one place goes after the one at another
 */
function sortRange(
    order: number[],
    start: number,
    end: number,
    isAfter: GoesAfter,
): void {
    while (end - start > INSERTION_SORT_LIMIT) {
        choosePivot(order, start, end, isAfter);

        const rest = partition(order, start, end, isAfter);
        const pivot = rest - 1;

        swap(order, start + 1, pivot);

        // The shorter side goes first, as in PHP, so a comparator that contradicts itself cannot exhaust the stack.
        if (pivot - start < end - rest) {
            sortRange(order, start, pivot, isAfter);
            start = rest;
        } else {
            sortRange(order, rest, end, isAfter);
            end = pivot;
        }
    }

    insertionSort(order, start, end, isAfter);
}

/**
 * Move the middle one of three items, or of five, to the second place, as `zend_sort` does before it partitions.
 *
 * @param order - The list
 * @param start - The first place of the part
 * @param end - The place after its last one
 * @param isAfter - Whether the item at one place goes after the one at another
 */
function choosePivot(
    order: number[],
    start: number,
    end: number,
    isAfter: GoesAfter,
): void {
    const half = (end - start) >> 1;
    const middle = start + half;
    const last = end - 1;

    if (end - start < FIVE_ITEM_PIVOT_SIZE) {
        sortThree(order, start, middle, last, isAfter);
    } else {
        const quarter = half >> 1;
        const second = start + quarter;
        const fourth = middle + quarter;

        // zend_sort_5: the first three, then the fourth and the last, each moved down past those that go after it.
        sortThree(order, start, second, middle, isAfter);
        moveDown(order, [fourth, middle, second, start], isAfter);
        moveDown(order, [last, fourth, middle, second, start], isAfter);
    }

    swap(order, start + 1, middle);
}

/**
 * Divide a part of a list around the pivot in its second place, as `zend_sort` does.
 *
 * @param order - The list
 * @param start - The first place of the part
 * @param end - The place after its last one
 * @param isAfter - Whether the item at one place goes after the one at another
 * @returns The first place of the items that go after the pivot
 */
function partition(
    order: number[],
    start: number,
    end: number,
    isAfter: GoesAfter,
): number {
    const pivot = start + 1;
    let low = start + 2;
    let high = end - 1;

    for (;;) {
        while (isAfter(pivot, low)) {
            if (++low === high) {
                return low;
            }
        }

        if (--high === low) {
            return low;
        }

        while (isAfter(high, pivot)) {
            if (--high === low) {
                return low;
            }
        }

        swap(order, low, high);

        if (++low === high) {
            return low;
        }
    }
}

/**
 * Sort up to 16 items as `zend_insert_sort` does.
 *
 * @param order - The list
 * @param start - The first place of the part
 * @param end - The place after its last one
 * @param isAfter - Whether the item at one place goes after the one at another
 */
function insertionSort(
    order: number[],
    start: number,
    end: number,
    isAfter: GoesAfter,
): void {
    const count = end - start;
    let from = start + 1;

    // PHP sorts 3, 4 and 5 items with zend_sort_3, 4 and 5, which begin with three at once.
    if (count > 2 && count < 6) {
        sortThree(order, start, start + 1, start + 2, isAfter);
        from = start + 3;
    }

    for (; from < end; from++) {
        const to =
            from < start + 6
                ? placeByOnes(start, from, isAfter)
                : placeByTwos(start, from, isAfter);
        const item = order[from] as number;

        // A loop, as a call of copyWithin() costs more than to move the few items there are.
        for (let place = from; place > to; place--) {
            order[place] = order[place - 1] as number;
        }

        order[to] = item;
    }
}

/**
 * Find where an item goes among the sorted ones before it, asking each of them from the last.
 *
 * @param start - The first place of the sorted items
 * @param from - The place of the item
 * @param isAfter - Whether the item at one place goes after the one at another
 * @returns The place the item goes to
 */
function placeByOnes(start: number, from: number, isAfter: GoesAfter): number {
    let place = from;

    while (place > start && isAfter(place - 1, from)) {
        place--;
    }

    return place;
}

/**
 * Find where an item goes among the sorted ones before it, asking every second one from the last and then the one that
 * was left out, as `zend_insert_sort` does from the seventh item on.
 *
 * @param start - The first place of the sorted items
 * @param from - The place of the item
 * @param isAfter - Whether the item at one place goes after the one at another
 * @returns The place the item goes to
 */
function placeByTwos(start: number, from: number, isAfter: GoesAfter): number {
    let place = from - 1;

    if (!isAfter(place, from)) {
        return from;
    }

    while (place > start + 1) {
        place -= 2;

        if (!isAfter(place, from)) {
            return isAfter(place + 1, from) ? place + 1 : place + 2;
        }
    }

    // One place is left when the walk ends at the second, and PHP asks about it the other way round.
    return place === start || isAfter(from, start) ? place : start;
}

/**
 * Sort three items as `zend_sort_3` does.
 *
 * @param order - The list
 * @param a - The place of the first item
 * @param b - The place of the second
 * @param c - The place of the third
 * @param isAfter - Whether the item at one place goes after the one at another
 */
function sortThree(
    order: number[],
    a: number,
    b: number,
    c: number,
    isAfter: GoesAfter,
): void {
    if (!isAfter(a, b)) {
        moveDown(order, [c, b, a], isAfter);
    } else if (!isAfter(c, b)) {
        swap(order, a, c);
    } else {
        swap(order, a, b);
        moveDown(order, [c, b], isAfter);
    }
}

/**
 * Move the item at the first of some places down through the others, while the one there goes after it.
 *
 * @param order - The list
 * @param places - The places, from the item's own down
 * @param isAfter - Whether the item at one place goes after the one at another
 */
function moveDown(
    order: number[],
    places: readonly number[],
    isAfter: GoesAfter,
): void {
    for (let step = 1; step < places.length; step++) {
        const place = places[step - 1] as number;
        const lower = places[step] as number;

        if (!isAfter(lower, place)) {
            return;
        }

        swap(order, lower, place);
    }
}

/**
 * Swap the items at two places.
 *
 * @param order - The list
 * @param a - One place
 * @param b - The other
 */
function swap(order: number[], a: number, b: number): void {
    const item = order[a] as number;

    order[a] = order[b] as number;
    order[b] = item;
}

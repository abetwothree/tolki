import { phpIntCast } from "./cast.js";
import { objectText } from "./date-text.js";
import { compareValues, looseEqual, strictEqual } from "./equality.js";
import {
    hasOwnToString,
    isArray,
    isBoolean,
    isClassConstructor,
    isDate,
    isNull,
    isNumber,
    isPhpNumeric,
    isPlainObject,
    isString,
    isSymbol,
    isUndefined,
    standsForArray,
} from "./guards.js";
import { hasHighUnit } from "./string.js";

/** Whether the item at one place of an order goes after the one at another: all `zend_sort` asks is `cmp(a, b) > 0`. */
type GoesAfter = (place: number, other: number) => boolean;

/** The values that a test of `newValueTest(false)` has accepted, by how it finds one that equals a later value. */
interface AcceptedValues {
    /** The numbers, texts and bigints of each `scalarKey()`, which long integers in text or bigints can share. */
    readonly scalars: Map<number | string, unknown[]>;
    /** Whether one of these is a text. */
    hasText: boolean;
    /** The dates, each of which equals itself whatever its time is by now. */
    readonly dates: Set<Date>;
    /** The last date accepted with each time. It can have another time by now. */
    readonly datesByTime: Map<number, Date>;
    /** The dates accepted with each text, by its `textKey()`. Each can have another text by now. */
    readonly datesByText: Map<number | string, Date[]>;
    /** The dates that `datesByText` does not hold yet, as only a text needs it. */
    readonly unreadDates: Date[];
    /** The other values, each of which is compared with every later value. */
    readonly others: unknown[];
}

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
 * leaves them apart, as it can with arrays of other keys, or with functions, which a built-in class such as `Map`
 * counts as.
 *
 * @param values - The values, which stay as they are
 * @returns The index of each value to keep, ascending
 *
 * @example
 * phpUniqueIndexes([1, "1", 2, 1]); -> [0, 2]
 */
/* @__NO_SIDE_EFFECTS__ */
export function phpUniqueIndexes(values: readonly unknown[]): number[] {
    const distinct = distinctIndexes(values);

    if (distinct) {
        return distinct;
    }

    // A class stands for the text Panel::class, whose repeats array_unique() all finds in a list of class names, though
    // not in every mixed list. A symbol has no PHP rule.
    const named = new Set<unknown>();
    const firsts = indexesOf(values).filter((index) => {
        const value = values[index];

        return (
            !(isClassConstructor(value) || isSymbol(value)) ||
            isAdded(named, value)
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
 * Make a test that finds the values no earlier one equals, as Laravel's `unique()` does with `in_array()`.
 *
 * @param strict - Whether to compare as PHP's `===` does, not its `==`
 * @returns A test to give the values one by one. It accepts a value, with true, when no accepted one equals it. An
 * accepted object that changes is compared as it is by then. A date still equals itself, but another Date or a text may
 * not be found equal to an accepted date that has changed since, nor a text once `setDateTimezone()` sets another zone
 *
 * @example
 * [1, "1", 2, 1].filter(newValueTest(false)); -> [1, 2]
 * [1, "1", 2, 1].filter(newValueTest(true)); -> [1, "1", 2]
 */
/* @__NO_SIDE_EFFECTS__ */
export function newValueTest(strict: boolean): (value: unknown) => boolean {
    return strict ? strictValueTest() : looseValueTest();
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
 * Add a value to a Set.
 *
 * @param seen - The Set, which this writes
 * @param value - The value
 * @returns True if the Set did not hold it
 */
function isAdded<T>(seen: Set<T>, value: T): boolean {
    const { size } = seen;

    return seen.add(value).size > size;
}

/**
 * Get the index of each value that no earlier one equals, when a Set can tell, which is faster than to sort them.
 *
 * @param values - The values
 * @returns The indexes, ascending, or undefined unless all values are dates with a time, all are numbers other than NAN
 * or numeric text up to 2**53 - 1, or all are text that is not numeric and holds no unit from U+D800 up
 */
function distinctIndexes(values: readonly unknown[]): number[] | undefined {
    const items =
        numbersOf(values) ?? (arePlainTexts(values) ? values : undefined);
    const seen = new Set<unknown>();

    return (
        items && indexesOf(items).filter((index) => isAdded(seen, items[index]))
    );
}

/**
 * Make the test of `newValueTest()` for PHP's `===`.
 *
 * @returns The test
 */
function strictValueTest(): (value: unknown) => boolean {
    const seen = new Set<unknown>();
    const arrays: unknown[] = [];

    return (value) => {
        // Only what stands for a PHP array equals another one by its content.
        if (!isArray(value) && !isPlainObject(value)) {
            // NAN does not equal itself, but a Set would find it.
            return Number.isNaN(value) || isAdded(seen, value);
        }

        if (arrays.some((other) => strictEqual(value, other))) {
            return false;
        }

        arrays.push(value);

        return true;
    };
}

/**
 * Make the test of `newValueTest()` for PHP's `==`.
 *
 * @returns The test
 */
function looseValueTest(): (value: unknown) => boolean {
    const accepted: AcceptedValues = {
        scalars: new Map(),
        hasText: false,
        dates: new Set(),
        datesByTime: new Map(),
        datesByText: new Map(),
        unreadDates: [],
        others: [],
    };

    return (value) => {
        const key = scalarKey(value);

        return key === undefined
            ? isNewOther(value, accepted)
            : isNewScalar(value, key, accepted);
    };
}

/**
 * Get what two numbers, texts or bigints share when PHP's `==` finds them equal.
 *
 * @param value - The value
 * @returns The number that a numeric text or a bigint rounds to, the value itself for a number or another text, or
 * undefined for NAN, which equals none of them, and for a value of another type
 */
function scalarKey(value: unknown): number | string | undefined {
    if (isNumber(value) || typeof value === "bigint") {
        return Number(value);
    }

    return isString(value) ? textKey(value) : undefined;
}

/**
 * Get what a text shares with each number, text or bigint that PHP's `==` finds equal to it.
 *
 * @param text - The text
 * @returns The number that a numeric text or the text of an infinite number stands for, or the text itself
 */
function textKey(text: string): number | string {
    if (isPhpNumeric(text)) {
        return Number(text);
    }

    // An infinite number equals the text that PHP writes for it.
    return text === "INF" ? Infinity : text === "-INF" ? -Infinity : text;
}

/**
 * Accept a number, a text or a bigint that no accepted value equals.
 *
 * @param value - The value
 * @param key - Its `scalarKey()`
 * @param accepted - The accepted values, which this writes
 * @returns True if the value is accepted
 */
function isNewScalar(
    value: unknown,
    key: number | string,
    accepted: AcceptedValues,
): boolean {
    const { scalars, others } = accepted;
    const sharing = scalars.get(key);

    if (
        (sharing && equalsAny(value, sharing)) ||
        equalsAny(value, others) ||
        (isString(value) && equalsDate(value, key, accepted))
    ) {
        return false;
    }

    if (sharing) {
        sharing.push(value);
    } else {
        scalars.set(key, [value]);
    }

    accepted.hasText ||= isString(value);

    return true;
}

/**
 * Determine whether a text loosely equals an accepted date.
 *
 * @param text - The text
 * @param key - Its `scalarKey()`
 * @param accepted - The accepted values, whose dates this files by their text
 * @returns True if it does
 */
function equalsDate(
    text: string,
    key: number | string,
    { datesByText, unreadDates }: AcceptedValues,
): boolean {
    for (const date of unreadDates.splice(0)) {
        const dateKey = textKey(objectText(date));
        const sharing = datesByText.get(dateKey);

        if (sharing) {
            sharing.push(date);
        } else {
            datesByText.set(dateKey, [date]);
        }
    }

    return equalsAny(text, datesByText.get(key) ?? []);
}

/**
 * Accept a value that is no number, text or bigint and that no accepted value equals.
 *
 * @param value - The value
 * @param accepted - The accepted values, which this writes
 * @returns True if the value is accepted
 */
function isNewOther(value: unknown, accepted: AcceptedValues): boolean {
    const { others, dates } = accepted;

    if (equalsAny(value, others) || equalsScalar(value, accepted)) {
        return false;
    }

    if (isDate(value)) {
        return isNewDate(value, accepted);
    }

    if (value === true && dates.size > 0) {
        return false;
    }

    // NAN equals only true, so the first one answers for all of them. includes() finds it, where looseEqual() does not.
    if (!Number.isNaN(value) || !others.includes(value)) {
        others.push(value);
    }

    return true;
}

/**
 * Determine whether a value of another type loosely equals an accepted number, text or bigint.
 *
 * @param value - The value
 * @param accepted - The accepted values
 * @returns True if it does
 */
function equalsScalar(
    value: unknown,
    { scalars, hasText }: AcceptedValues,
): boolean {
    const equalsAt = (key: number | string): boolean => {
        return equalsAny(value, scalars.get(key) ?? []);
    };

    if (value === true) {
        // The walk is short, as true equals every scalar but 0, "0" and "".
        for (const sharing of scalars.values()) {
            if (equalsAny(value, sharing)) {
                return true;
            }
        }

        return false;
    }

    if (value === false || isNull(value) || isUndefined(value)) {
        return equalsAt(0) || equalsAt("");
    }

    // PHP asks an object for its text only when it meets another text, and an array never.
    return (
        hasText &&
        !standsForArray(value) &&
        hasOwnToString(value) &&
        equalsAt(textKey(objectText(value)))
    );
}

/**
 * Accept a date that no accepted one equals.
 *
 * @param date - The date
 * @param accepted - The accepted values, which this writes
 * @returns True if the date is accepted
 */
function isNewDate(
    date: Date,
    { dates, datesByTime, unreadDates }: AcceptedValues,
): boolean {
    const time = date.getTime();

    // A callback may have changed an accepted date since, and a date equals itself, also without a time.
    if (datesByTime.get(time)?.getTime() === time || !isAdded(dates, date)) {
        return false;
    }

    datesByTime.set(time, date);
    unreadDates.push(date);

    return true;
}

/**
 * Determine whether a value loosely equals one of others.
 *
 * @param value - The value
 * @param others - The others
 * @returns True if it does
 */
function equalsAny(value: unknown, others: readonly unknown[]): boolean {
    // Lists only, as V8 runs this loop slower once it has met another kind of iterator.
    for (const other of others) {
        if (looseEqual(value, other)) {
            return true;
        }
    }

    return false;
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

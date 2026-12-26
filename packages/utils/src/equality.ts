import { toPhpKeyString } from "./cast.js";
import {
    hasCustomToString,
    hasGap,
    isArray,
    isBoolean,
    isClassConstructor,
    isDate,
    isGap,
    isMap,
    isNull,
    isNumber,
    isObject,
    isPhpAccessible,
    isPhpFalsy,
    isPhpNumeric,
    isPlainObject,
    isSet,
    isString,
    isSymbol,
    isUndefined,
    listEntries,
} from "./guards.js";
import { isIllegalOffset, phpArrayKey } from "./keys.js";
import { hasHighUnit } from "./string.js";

/**
 * PHP has no `undefined`; this port uses it for the missing value `data_get` answers with null.
 *
 * @param value - The value to check.
 * @returns True if `value` is `null` or `undefined`.
 */
function isNullish(value: unknown): value is null | undefined {
    return isNull(value) || isUndefined(value);
}

/** The units of two texts that are walked before anything else is done with them. */
const WALK_LENGTH = 8;

/** The units in the first part of two long texts, which are compared part by part. */
const PREFIX_LENGTH = 256;

/**
 * Order two strings by their bytes, which is PHP's non-numeric string comparison and the order of their code points.
 *
 * @param a - First string
 * @param b - Second string
 * @returns -1 if a < b, 1 if a > b, 0 if equal
 */
function compareStrings(a: string, b: string): number {
    if (a === b) {
        return 0;
    }

    // Most texts differ within a few units, where a walk costs less than a cut or a search.
    const order = compareUnits(a, b, Math.min(WALK_LENGTH, a.length, b.length));

    if (order !== 0) {
        return order;
    }

    // Long texts are compared part by part, so that a search goes little further than the start they share.
    for (
        let start = 0, end = PREFIX_LENGTH;
        end < a.length && end < b.length;
        start = end, end *= 4
    ) {
        const left = a.slice(start, end);
        const right = b.slice(start, end);

        if (left !== right) {
            return compareStrings(left, right);
        }
    }

    if (hasHighUnit(a) && hasHighUnit(b)) {
        return compareCodePoints(a, b);
    }

    // The engine's own order: a walk in JavaScript is many times slower for texts that share their start, as URLs do.
    return a < b ? -1 : 1;
}

/**
 * Order two different strings by code point.
 *
 * @param a - First string
 * @param b - Second string
 * @returns -1 if a < b, 1 if a > b
 */
function compareCodePoints(a: string, b: string): number {
    const order = compareUnits(a, b, Math.min(a.length, b.length));

    return order || (a.length < b.length ? -1 : 1);
}

/**
 * Order the first units of two strings by code point.
 *
 * @param a - First string
 * @param b - Second string
 * @param length - How many units to walk, at most the length of the shorter string
 * @returns -1 if a < b, 1 if a > b, 0 if these units are equal
 */
function compareUnits(a: string, b: string, length: number): number {
    for (let index = 0; index < length; index++) {
        const left = a.charCodeAt(index);
        const right = b.charCodeAt(index);

        if (left !== right) {
            return unitRank(left) < unitRank(right) ? -1 : 1;
        }
    }

    return 0;
}

/**
 * The place of a UTF-16 unit in the order of code points.
 *
 * @param unit - The unit
 * @returns The unit, or for half a surrogate pair a number above every unit, as a pair spells a code point above them
 */
function unitRank(unit: number): number {
    return unit >= 0xd800 && unit <= 0xdfff ? unit + 0x10000 : unit;
}

/**
 * PHP's integer-string shape: its own whitespace set, an optional sign, digits.
 * No nested quantifiers, so it cannot backtrack catastrophically (CodeQL ReDoS).
 */
const PHP_INTEGER_STRING_PATTERN = /^[ \t\n\r\v\f]*[+-]?\d+[ \t\n\r\v\f]*$/;

/**
 * The first magnitude beyond PHP's 64-bit `int`. `PHP_INT_MAX` (2^63 - 1) is not
 * representable as a JavaScript double, so this bound serves as the exclusive upper
 * limit and, negated, as the inclusive lower one (`PHP_INT_MIN`, exactly -2^63).
 */
const PHP_INT_BOUND = 2 ** 63;

/** The same bound as a bigint, for operands compared exactly rather than as doubles. */
const PHP_INT_BOUND_BIGINT = 2n ** 63n;

/**
 * PHP's `oflow` for an integer-shaped operand: 1 above `PHP_INT_MAX`, -1 below
 * `PHP_INT_MIN`, 0 within range.
 *
 * @param value - The exact integer the operand spells
 * @returns The side the value overflows `zend_long` on, or 0
 */
function phpIntOverflow(value: bigint): number {
    if (value >= PHP_INT_BOUND_BIGINT) {
        return 1;
    }

    if (value < -PHP_INT_BOUND_BIGINT) {
        return -1;
    }

    return 0;
}

/**
 * Order two numeric strings the way PHP does, which `Number()` alone cannot.
 *
 * Two integer strings compare exactly, because a double collapses them past
 * 2^53 — `"9007199254740993"` and `"…992"` are one `Number()` value. A pair
 * that overflows to the same infinity falls back to string order, as PHP's
 * `zendi_smart_strcmp` does.
 *
 * @param a - First numeric string
 * @param b - Second numeric string
 * @returns -1 if a < b, 1 if a > b, 0 if equal
 */
function compareNumericStrings(a: string, b: string): number {
    if (
        PHP_INTEGER_STRING_PATTERN.test(a) &&
        PHP_INTEGER_STRING_PATTERN.test(b)
    ) {
        const leftInt = BigInt(a);
        const rightInt = BigInt(b);
        const overflow = phpIntOverflow(leftInt);

        // zendi_smart_strcmp's own tie-break: two integer strings overflowing zend_long on
        // the same side, whose doubles tie, fall back to a byte compare. That is why PHP
        // says "9223372036854775808" and "+9223372036854775808" are different.
        if (
            overflow !== 0 &&
            overflow === phpIntOverflow(rightInt) &&
            Number(a) === Number(b)
        ) {
            return compareStrings(a, b);
        }

        return leftInt < rightInt ? -1 : leftInt > rightInt ? 1 : 0;
    }

    const left = Number(a);
    const right = Number(b);

    if (left === right && !Number.isFinite(left)) {
        return compareStrings(a, b);
    }

    return left < right ? -1 : left > right ? 1 : 0;
}

/**
 * Cast a value the way PHP's `(bool)` does, for the rule of `<=>` and `==` that a
 * null or a boolean on either side compares both sides as booleans.
 *
 * @param value - The value to cast
 * @returns The value's PHP truthiness
 */
function toPhpBool(value: unknown): boolean {
    return !isPhpFalsy(value);
}

/** Two objects being compared, linked to the pair that holds them, so that a pair inside itself can be found. */
interface OpenPair {
    readonly a: object;
    readonly b: object;
    readonly outer: OpenPair | undefined;
}

/**
 * Order two values the way PHP 8's `<=>` does.
 *
 * Numeric operands compare numerically (`"9"` sorts below `"10"`), and any other text by its bytes. Null and a
 * boolean compare both sides as booleans. An array ranks above every number and text, and any other object above
 * every array. Two arrays take PHP's array rule: fewer entries first, then element-wise over the left operand's
 * keys. Two `Date`s compare by time value, as PHP compares two `DateTime` objects.
 *
 * A plain object, a `Map` and a `Set`, as the list of its values, stand for PHP arrays. A missing index of a list is no
 * item, as in a PHP array without that key, and an item that is `undefined` is one. An object with a `toString`
 * of its own, a `Date` too, compares with a text as its text, as one with `__toString` does in PHP. A function is an
 * object without text, as PHP's `Closure` is, and so is a symbol.
 *
 * Two objects compare by their fields, and by the text of each when those are strictly equal, as `looseEqual()` does. A
 * function, a symbol or a `Date` is in no order with an object of another kind, nor a function with another one: the
 * answer is 1 from either side.
 *
 * Faithful to PHP, this order is **not transitive** — `null` ties `0` and `""`,
 * yet `0 > ""`. The answer is 0 exactly where `looseEqual()` is true, except for two different values that contain
 * themselves in the same way: they tie here, and `looseEqual()` throws a `RangeError` for them.
 *
 * Three recorded differences from PHP:
 * - a cyclic pair ties, where PHP raises `Error: Nesting level too deep`;
 * - two objects of different classes compare by their fields, where PHP answers 1;
 * - an object against a number compares by its JavaScript number, such as a `Date`'s time, and ranks above it when the
 *   two are equal or the object has no number. PHP takes 1 for every object and raises a notice, which Laravel
 *   throws, so there is no answer to match.
 *
 * @param a - First value to compare
 * @param b - Second value to compare
 * @returns -1 if a < b, 1 if a > b, 0 if equal
 *
 * @example
 * compareValues(0, ""); -> 1
 * compareValues([1], [1, 2]); -> -1
 * compareValues([], "z"); -> 1
 */
/* @__NO_SIDE_EFFECTS__ */
export function compareValues(a: unknown, b: unknown): number {
    return comparePhpValues(a, b, undefined);
}

/**
 * `compareValues` carrying the recursion state PHP's array rule needs.
 *
 * @param a - First value to compare
 * @param b - Second value to compare
 * @param outer - The pair whose items these are
 * @returns -1 if a < b, 1 if a > b, 0 if equal
 */
function comparePhpValues(
    a: unknown,
    b: unknown,
    outer: OpenPair | undefined,
): number {
    // The usual pairs come first, and every other rule has a function of its own: V8 inlines this one into a sort
    // only while it is under 460 bytes of bytecode.
    if (typeof a === "number" && typeof b === "number") {
        return compareNumbers(a, b);
    }

    if (typeof a === "string" && typeof b === "string") {
        return isPhpNumeric(a) && isPhpNumeric(b)
            ? compareNumericStrings(a, b)
            : compareStrings(a, b);
    }

    if (
        typeof a === "object" &&
        typeof b === "object" &&
        a !== null &&
        b !== null
    ) {
        return comparePhpObjects(a, b, outer);
    }

    return compareTwoTypes(a, b, outer);
}

/**
 * Order two numbers as PHP does.
 *
 * @param a - First number
 * @param b - Second number
 * @returns -1 if a < b, 0 if equal, else 1, which is PHP's answer from either side when one of them is NAN
 */
function compareNumbers(a: number, b: number): number {
    return a < b ? -1 : a === b ? 0 : 1;
}

/**
 * Order two values that are neither two numbers nor two texts nor two objects, of which a function may be one.
 *
 * @param a - First value to compare
 * @param b - Second value to compare
 * @param outer - The pair whose items these are
 * @returns -1 if a < b, 1 if a > b, 0 if equal
 */
function compareTwoTypes(
    a: unknown,
    b: unknown,
    outer: OpenPair | undefined,
): number {
    // PHP takes the null-against-string arm before the boolean one, so null
    // compares as "" there and ends up below "0" rather than tying it.
    if (isNullish(a) && isString(b)) {
        return compareStrings("", b);
    }

    if (isString(a) && isNullish(b)) {
        return compareStrings(a, "");
    }

    if (isNullish(a) || isNullish(b) || isBoolean(a) || isBoolean(b)) {
        return Number(toPhpBool(a)) - Number(toPhpBool(b));
    }

    const isLeftObject = isNoScalar(a);
    const isRightObject = isNoScalar(b);

    if (isLeftObject !== isRightObject) {
        return compareWithObject(a, b);
    }

    if (isLeftObject && isRightObject) {
        return comparePhpObjects(a, b, outer);
    }

    // PHP's <=> answers 1 from either side when NAN meets a string.
    if (Number.isNaN(a) || Number.isNaN(b)) {
        return 1;
    }

    if (isPhpNumericOrBigint(a) && isPhpNumericOrBigint(b)) {
        return compareNumeric(a, b);
    }

    return compareStrings(toPhpKeyString(a), toPhpKeyString(b));
}

/**
 * Order two numeric values that are not both numbers, nor both text.
 *
 * @param a - First value to compare
 * @param b - Second value to compare
 * @returns -1 if a < b, 1 if a > b, 0 if equal
 */
function compareNumeric(a: Numeric, b: Numeric): number {
    const order = compareNumbers(Number(a), Number(b));

    // PHP compares two integers exactly, whatever their types, where two of them past 2**53 can round to one number.
    if (order === 0 && isPhpIntegral(a) && isPhpIntegral(b)) {
        const left = BigInt(a);
        const right = BigInt(b);

        return left < right ? -1 : left > right ? 1 : 0;
    }

    return order;
}

/**
 * Determine whether a value is an object to PHP or an array, which JavaScript's functions and symbols count as here.
 *
 * @param value - The value
 * @returns True if it is
 */
function isNoScalar(value: unknown): value is object | symbol {
    return (
        (typeof value === "object" && value !== null) ||
        typeof value === "function" ||
        typeof value === "symbol"
    );
}

/**
 * Order an object and a value that is none, neither of them null.
 *
 * @param a - First value to compare
 * @param b - Second value to compare
 * @returns -1 if a < b, 1 if a > b, 0 if the object's text is the other text
 */
function compareWithObject(a: unknown, b: unknown): number {
    const left = scalarOperand(a, b);

    if (isUndefined(left)) {
        return 1;
    }

    const right = scalarOperand(b, a);

    if (isUndefined(right)) {
        return -1;
    }

    const order = compareValues(left, right);

    if (order !== 0 || isString(left)) {
        return order;
    }

    // A tie with a number would let unique() drop the object without a word, where Laravel throws.
    return isNoScalar(a) ? 1 : -1;
}

/**
 * The text or the number an operand is compared as, where one of the two is an object.
 *
 * @param value - The operand
 * @param other - The operand on the other side, never an object when `value` is one
 * @returns The value itself when it is no object, and undefined for an object that ranks above every text and number
 */
function scalarOperand(value: unknown, other: unknown): unknown {
    if (!isNoScalar(value)) {
        return value;
    }

    if (isSymbol(value) || standsForArray(value)) {
        return undefined;
    }

    if (isString(other)) {
        return hasCustomToString(value) ? String(value) : undefined;
    }

    try {
        const number = Number(value);

        return Number.isNaN(number) ? undefined : number;
    } catch {
        // A Temporal date refuses to be a number, so it ranks as an object without one.
        return undefined;
    }
}

/**
 * Compare two objects: two dates by their time, two arrays as PHP does, an array below any other object, and two other
 * objects by their fields and their text.
 *
 * @param a - First operand
 * @param b - Second operand
 * @param outer - The pair whose items these are
 * @returns -1 if a < b, 1 if a > b, 0 if equal
 */
function comparePhpObjects(
    a: object | symbol,
    b: object | symbol,
    outer: OpenPair | undefined,
): number {
    // PHP too answers before it looks inside, where a NAN would differ from itself.
    if (a === b) {
        return 0;
    }

    // PHP compares two DateTime objects chronologically rather than by their
    // property tables, so a Date pair must not fall into the array rule below.
    // compareInstances() gives the same answer, but instanceof first keeps sorting dates of this realm fast.
    if (a instanceof Date && b instanceof Date) {
        return compareNumbers(a.getTime(), b.getTime());
    }

    const isLeftArray = standsForArray(a);
    const isRightArray = standsForArray(b);

    if (isLeftArray !== isRightArray) {
        return isLeftArray ? -1 : 1;
    }

    return isLeftArray && isRightArray
        ? comparePhpArrays({ a, b, outer })
        : compareInstances(a, b, outer);
}

/**
 * Compare two objects that stand for no array.
 *
 * @param a - First operand
 * @param b - Second operand
 * @param outer - The pair whose items these are
 * @returns -1 if a < b, 1 if a > b or if PHP has no order for the two, 0 if equal
 */
function compareInstances(
    a: unknown,
    b: unknown,
    outer: OpenPair | undefined,
): number {
    // A function or a symbol equals itself only, which the caller has answered.
    if (!isObject(a) || !isObject(b)) {
        return 1;
    }

    if (isDate(a) || isDate(b)) {
        return isDate(a) && isDate(b)
            ? compareNumbers(a.getTime(), b.getTime())
            : 1;
    }

    return comparePhpArrays({ a, b, outer }) || compareTexts(a, b);
}

/**
 * Order two objects whose fields tie by the text of each, which can show a private field that JavaScript hides. A
 * collection, a subclass included, is asked for no text.
 *
 * @param a - First object
 * @param b - Second object
 * @returns -1 if a < b, 1 if a > b, 0 if equal or if no text tells them apart
 */
function compareTexts(a: object, b: object): number {
    // The mark of packages/collection/src/collection.ts, on each copy and subclass, but not in versions 1.0.0 to 1.0.5.
    // A collection has its fields compared alone, as its JSON has an order of integer keys that PHP's == ignores.
    const mark = Symbol.for("@tolki/collection");

    if (mark in a || mark in b) {
        return 0;
    }

    try {
        // A getter under "toString" can throw, so it is read inside the try.
        if (!hasCustomToString(a) || !hasCustomToString(b)) {
            return 0;
        }

        const left = String(a);
        const right = String(b);

        // Fields that are only loosely equal explain two texts: PHP equates an object of 1 with one of "1".
        return left !== right && strictEqual({ ...a }, { ...b })
            ? compareValues(left, right)
            : 0;
    } catch {
        // PHP asks no text of two objects, so one that cannot give it, or a ring in a field, raises nothing here.
        return 0;
    }
}

/**
 * Determine whether a value is an array to PHP: an array, a plain object, a Map or a Set.
 *
 * @param value - The value
 * @returns True if it is, and false for a Date, a class instance, a function and every other built-in, which are
 *   objects to PHP
 */
function standsForArray(value: unknown): value is object {
    return isPhpAccessible(value) || isSet(value);
}

/** The items of a PHP array: an object of fields, or a Map under the keys PHP stores. */
type PhpItems = Record<PropertyKey, unknown> | ReadonlyMap<unknown, unknown>;

/**
 * Get the items of what stands for a PHP array.
 *
 * @param value - The object
 * @returns The object itself, or the items of a list, a Set or a Map under the keys PHP stores
 */
function phpItems(value: object): PhpItems {
    if (isArray(value) || isSet(value)) {
        // The entries leave out a missing index, and any property of a list beside its items.
        const entries = listEntries(isSet(value) ? [...value] : value);

        return new Map(entries.map(([index, item]) => [String(index), item]));
    }

    if (!isMap(value)) {
        return value as PhpItems;
    }

    const items = new Map<unknown, unknown>();

    for (const [key, item] of value) {
        // PHP has no array with a key that is an object or a symbol, so each stays its own.
        items.set(
            isIllegalOffset(key) || isSymbol(key)
                ? key
                : String(phpArrayKey(key)),
            item,
        );
    }

    return items;
}

/**
 * List the keys of a PHP array in order.
 *
 * @param items - The items
 * @returns The keys
 */
function itemKeys(items: PhpItems): readonly unknown[] {
    return isMap(items) ? [...items.keys()] : Object.keys(items);
}

/**
 * Determine whether a PHP array has a key.
 *
 * @param items - The items
 * @param key - A key that itemKeys() gave
 * @returns True if there is an item under the key
 */
function hasItem(items: PhpItems, key: unknown): boolean {
    // A Map can have an object or a symbol as its key, which no plain object has.
    return isMap(items)
        ? items.has(key)
        : isString(key) && Object.hasOwn(items, key);
}

/**
 * Get the item of a PHP array under a key.
 *
 * @param items - The items
 * @param key - A key that the array has
 * @returns The item
 */
function itemAt(items: PhpItems, key: unknown): unknown {
    return isMap(items)
        ? items.get(key)
        : (items as Record<PropertyKey, unknown>)[key as PropertyKey];
}

/**
 * PHP's `zend_hash_compare`: entry count first, then the left operand's keys in order.
 *
 * @param pair - The two operands, each modelling a PHP array
 * @returns -1 if a < b, 1 if a > b, 0 if equal or if the pair is inside itself
 */
function comparePhpArrays(pair: OpenPair): number {
    if (isOpen(pair)) {
        return 0;
    }

    const { a, b } = pair;

    if (isArray(a) && isArray(b) && !hasGap(a) && !hasGap(b)) {
        return compareLists(a, b, pair);
    }

    const left = phpItems(a);
    const right = phpItems(b);
    const keys = itemKeys(left);
    const count = itemKeys(right).length;

    if (keys.length !== count) {
        return keys.length < count ? -1 : 1;
    }

    for (const key of keys) {
        // PHP calls the pair uncomparable when the right side lacks a key, and
        // answers 1 for it whichever side the missing key is on.
        if (!hasItem(right, key)) {
            return 1;
        }

        const result = comparePhpValues(
            itemAt(left, key),
            itemAt(right, key),
            pair,
        );

        if (result !== 0) {
            return result;
        }
    }

    return 0;
}

/**
 * Order two lists that miss no index: the shorter one first, then item by item.
 *
 * @param a - First list
 * @param b - Second list
 * @param pair - The two lists, as the pair that holds their items
 * @returns -1 if a < b, 1 if a > b, 0 if equal
 */
function compareLists(
    a: readonly unknown[],
    b: readonly unknown[],
    pair: OpenPair,
): number {
    if (a.length !== b.length) {
        return a.length < b.length ? -1 : 1;
    }

    for (let index = 0; index < a.length; index++) {
        const result = comparePhpValues(a[index], b[index], pair);

        if (result !== 0) {
            return result;
        }
    }

    return 0;
}

/**
 * Determine whether a pair is inside itself.
 *
 * @param pair - The pair
 * @returns True if a pair that holds it is of the same two objects
 */
function isOpen(pair: OpenPair): boolean {
    for (let outer = pair.outer; outer; outer = outer.outer) {
        if (outer.a === pair.a && outer.b === pair.b) {
            return true;
        }
    }

    return false;
}

/**
 * PHP-like loose equality comparison, following PHP 8's `==` rules.
 *
 * A `null` against a string compares as `""`; a `null` or a boolean against
 * anything else compares both sides as booleans; two numeric operands compare
 * numerically; everything else scalar compares as strings. Arrays and objects
 * compare deeply: a `Map` by its entries, a `Set` by its values in order, and a
 * `Date` by its time, which equals no other object. A list equals a keyed array
 * of its items, whatever the order of the keys, where a missing index is no item.
 * An object with a `toString` of its own compares with a string as that text.
 *
 * An object never equals an array, and a function, a symbol or an invalid `Date`
 * equals itself only. Two other objects are equal when their fields are. If the
 * fields are strictly equal and both have a `toString` of their own, the texts
 * decide, as a text can show a private field, which JavaScript hides. Fields that
 * are only loosely equal explain two texts: an object that holds 1 equals one that
 * holds "1". A collection, a subclass included, compares by its fields alone.
 *
 * Four recorded differences from PHP:
 * - two different values that contain themselves in the same way throw a `RangeError`, where PHP raises
 *   `Nesting level too deep`;
 * - two class instances with equal fields are equal even when their classes differ;
 * - two objects that show no difference in fields or text are equal, such as two
 *   promises, or two instances with other private fields and no `toString`, or two
 *   collections of a subclass with other private fields, whatever text they give;
 * - so are two with other texts when an equal field holds an object of its own in
 *   each, such as a `Date`, since only one object is strictly equal to itself.
 *
 * @param a - First value to compare
 * @param b - Second value to compare
 * @returns True if values are loosely equal in PHP-like manner
 *
 * @example
 *
 * looseEqual(null, false); -> true
 * looseEqual(null, 0); -> true
 * looseEqual(null, ''); -> true
 * looseEqual(0, false); -> true
 * looseEqual(0, ''); -> false
 * looseEqual(1, '1'); -> true
 * looseEqual('1e1', '10'); -> true
 * looseEqual(['a'], ['a']); -> true
 * looseEqual(new Map([['a', 1]]), { a: '1' }); -> true
 * looseEqual([1, 2], { 1: 2, 0: 1 }); -> true
 * looseEqual(new URL('https://a.test'), new URL('https://b.test')); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function looseEqual(a: unknown, b: unknown): boolean {
    if (a === b) {
        return true;
    }

    // Two numbers are equal only when identical; answering here spares the BigInt casts below.
    if (isNumber(a) && isNumber(b)) {
        return false;
    }

    // Two strings compare numerically only when both are numeric, through zendi_smart_strcmp, whose overflow fallback
    // to a string compare is the only reason PHP says "1e999" == "1e1000" is false; otherwise byte for byte, as above.
    if (isString(a) && isString(b)) {
        return (
            isPhpNumeric(a) &&
            isPhpNumeric(b) &&
            compareNumericStrings(a, b) === 0
        );
    }

    // Two objects have no null, boolean or text to ask for, and those questions take longer than the first fields do.
    if (
        typeof a === "object" &&
        typeof b === "object" &&
        a !== null &&
        b !== null
    ) {
        return equalObjects(a, b);
    }

    const aIsNull = isNullish(a);
    const bIsNull = isNullish(b);

    if (aIsNull && bIsNull) {
        return true;
    }

    // PHP 8: null against a string compares "" with the string; null or a bool against anything else compares as bools.
    if (aIsNull || bIsNull) {
        const other = aIsNull ? b : a;

        return isString(other) ? other === "" : !toPhpBool(other);
    }

    if (isBoolean(a) || isBoolean(b)) {
        return toPhpBool(a) === toPhpBool(b);
    }

    // PHP refuses to compare NaN with anything, before any cast, so NAN == "NAN" is false too.
    if (isNaNValue(a) || isNaNValue(b)) {
        return false;
    }

    // PHP casts an object with __toString against a string operand. What stands for a PHP array is excluded, as
    // an array never casts, even one whose own "toString" key holds a closure. JS built-ins (Date, RegExp) do
    // carry a platform toString, where PHP's equivalents lacking one would not.
    if (isString(a) !== isString(b)) {
        const object = isString(a) ? b : a;

        if (!standsForArray(object) && hasCustomToString(object)) {
            return looseEqual(String(object), isString(a) ? a : b);
        }
    }

    const aScalar = isNumberLike(a) || isString(a);
    const bScalar = isNumberLike(b) || isString(b);

    if (aScalar && bScalar) {
        if (isPhpNumericOrBigint(a) && isPhpNumericOrBigint(b)) {
            return compareNumeric(a, b) === 0;
        }

        return phpScalarToString(a) === phpScalarToString(b);
    }

    return false;
}

/**
 * Determine whether two lists hold equal items under the same indexes, and miss the same ones.
 *
 * @param a - First list
 * @param b - Second list
 * @param isEqual - Whether two items are equal
 * @returns True if they do, where a gap after the last item counts for nothing
 */
function equalLists(
    a: readonly unknown[],
    b: readonly unknown[],
    isEqual: (a: unknown, b: unknown) => boolean,
): boolean {
    if (a.length !== b.length) {
        const longer = a.length > b.length ? a : b;

        return (
            isGap(longer.at(-1), longer.length - 1, longer) &&
            equalEntries(a, b, 0, isEqual)
        );
    }

    for (let index = 0; index < a.length; index++) {
        const left = a[index];
        const right = b[index];

        // The next item can be millions of indexes away, so the entries answer from here on.
        if (isGap(left, index, a) || isGap(right, index, b)) {
            return equalEntries(a, b, index, isEqual);
        }

        if (!isEqual(left, right)) {
            return false;
        }
    }

    return true;
}

/**
 * Determine whether two lists, of which one at least misses an index, hold equal items under the same indexes.
 *
 * @param a - First list
 * @param b - Second list
 * @param start - The number of items at the start of both that are known to be equal
 * @param isEqual - Whether two items are equal
 * @returns True if they do
 */
function equalEntries(
    a: readonly unknown[],
    b: readonly unknown[],
    start: number,
    isEqual: (a: unknown, b: unknown) => boolean,
): boolean {
    const left = listEntries(a).slice(start);
    const right = listEntries(b).slice(start);

    return (
        left.length === right.length &&
        left.every(([index, item], place) => {
            const [other, otherItem] = right[place] as [number, unknown];

            return index === other && isEqual(item, otherItem);
        })
    );
}

/**
 * Determine whether two objects are loosely equal.
 *
 * @param a - First object
 * @param b - Second object
 * @returns True for two dates of one time, for two arrays with the same items under the same keys, and for two other
 *   objects with the same fields that no text tells apart
 */
function equalObjects(a: unknown, b: unknown): boolean {
    // Two records or two lists are the usual pair, and the checks below would take a good part of their time.
    const isLeftRecord = isPlainObject(a);

    if (isLeftRecord && isPlainObject(b)) {
        return equalFields(a, b, looseEqual);
    }

    if (isArray(a) && isArray(b)) {
        return equalLists(a, b, looseEqual);
    }

    // instanceof alone knows nearly every date, and takes less time than the checks for an array.
    if (a instanceof Date && b instanceof Date) {
        return a.getTime() === b.getTime();
    }

    if (isOtherArray(a) || isOtherArray(b)) {
        return (
            standsForArray(a) &&
            standsForArray(b) &&
            equalItems(a, b, looseEqual)
        );
    }

    // An object never equals an array, and each of the two can hold itself, so no field is read.
    if (isLeftRecord || isPlainObject(b)) {
        return false;
    }

    if (isDate(a) || isDate(b)) {
        return isDate(a) && isDate(b) && a.getTime() === b.getTime();
    }

    return (
        isObject(a) &&
        isObject(b) &&
        equalFields(a, b, looseEqual) &&
        compareTexts(a, b) === 0
    );
}

/**
 * Determine whether a value stands for a PHP array and is no plain object.
 *
 * @param value - The value
 * @returns True for a list, a Map or a Set
 */
function isOtherArray(value: unknown): boolean {
    return isArray(value) || isMap(value) || isSet(value);
}

/**
 * Determine whether two objects hold loosely equal fields, in any order.
 *
 * @param a - First object
 * @param b - Second object
 * @param isEqual - Whether two fields are equal
 * @returns True if they do
 */
// isEqual is a parameter, as Rspack keeps an unused looseEqual() that a helper calls back.
function equalFields(
    a: Record<PropertyKey, unknown>,
    b: Record<PropertyKey, unknown>,
    isEqual: (a: unknown, b: unknown) => boolean,
): boolean {
    const keys = Object.keys(a);
    const others = Object.keys(b);

    if (keys.length !== others.length) {
        return false;
    }

    // An index loop, as destructuring entries() takes a good part of the time over records of one field.
    for (let index = 0; index < keys.length; index++) {
        const key = keys[index] as string;

        // Two records mostly have one order of keys, which spares the lookup.
        if (
            (others[index] !== key && !Object.hasOwn(b, key)) ||
            !isEqual(a[key], b[key])
        ) {
            return false;
        }
    }

    return true;
}

/**
 * Determine whether two PHP arrays, of which one at least is no plain object, hold loosely equal items under the same
 * keys, in any order.
 *
 * @param a - First array
 * @param b - Second array
 * @param isEqual - Whether two items are equal
 * @returns True if they do
 */
function equalItems(
    a: object,
    b: object,
    isEqual: (a: unknown, b: unknown) => boolean,
): boolean {
    const left = phpItems(a);
    const right = phpItems(b);
    const keys = itemKeys(left);

    return (
        keys.length === itemKeys(right).length &&
        keys.every((key) => {
            return (
                hasItem(right, key) &&
                isEqual(itemAt(left, key), itemAt(right, key))
            );
        })
    );
}

/**
 * Check whether a value is one of the two types PHP would treat as a number.
 *
 * @param value - The value to check
 * @returns True if the value is a number or a bigint
 */
function isNumberLike(value: unknown): value is number | bigint {
    return typeof value === "number" || typeof value === "bigint";
}

/** A value that PHP compares as a number: a number, numeric text or, beyond PHP, a bigint. */
type Numeric = number | bigint | string;

/**
 * Check whether a value takes `==`'s numeric arm, counting bigint as numeric.
 *
 * @param value - The value to check
 * @returns True if the value is a bigint or PHP-numeric
 */
function isPhpNumericOrBigint(value: unknown): value is Numeric {
    return typeof value === "bigint" || isPhpNumeric(value);
}

/**
 * Whether an operand is an exact integer PHP would hold as an `int`: an integral finite number, a
 * bigint, or a PHP integer string, in every case within `[PHP_INT_MIN, PHP_INT_MAX]`. `Infinity`,
 * `NaN` and anything out of range take the float path, where PHP compares two doubles as well.
 *
 * @param value - The numeric operand to check
 * @returns True if the value compares exactly as a bigint
 */
function isPhpIntegral(value: Numeric): boolean {
    // A bigint is not a spelling PHP could have produced, so it is always compared exactly;
    // collapsing a pair of them onto one double would lose the very digits they carry.
    if (typeof value === "bigint") {
        return true;
    }

    if (typeof value === "number") {
        return (
            Number.isInteger(value) &&
            value >= -PHP_INT_BOUND &&
            value < PHP_INT_BOUND
        );
    }

    return (
        PHP_INTEGER_STRING_PATTERN.test(value) &&
        phpIntOverflow(BigInt(value)) === 0
    );
}

/**
 * PHP treats NAN as uncomparable before any cast, so it needs a short-circuit of its own.
 *
 * @param value - The value to check
 * @returns True if the value is the number NaN
 */
function isNaNValue(value: unknown): boolean {
    return typeof value === "number" && Number.isNaN(value);
}

/**
 * The string PHP prints for a scalar on the non-numeric arm of `==`: INF by name, everything else as String().
 * NaN never reaches here; it short-circuits to false above.
 *
 * @param value - The scalar to print
 * @returns The value as PHP would render it in a string comparison
 */
function phpScalarToString(value: unknown): string {
    if (typeof value === "number") {
        if (value === Number.POSITIVE_INFINITY) {
            return "INF";
        }

        if (value === Number.NEGATIVE_INFINITY) {
            return "-INF";
        }
    }

    return String(value);
}

/**
 * PHP-like strict equality comparison (=== operator).
 * Performs strict type checking for primitives but value-based comparison for arrays and objects:
 * like PHP's `===` on arrays, two plain objects need the same key/value pairs in the same order.
 * Two lists need the same missing indexes too. PHP has one kind of array, but JavaScript's kinds count as types here:
 * a list never equals a plain object, not even one with its pairs.
 * Two different lists or plain objects that contain themselves in the same way throw a `RangeError`, where PHP raises
 * `Nesting level too deep`.
 * NOTE: an object that is not plain, such as a class instance or a Map, is equal only to itself.
 *
 * @param a - First value to compare
 * @param b - Second value to compare
 * @returns True if values are strictly equal in PHP-like manner
 *
 * @example
 *
 * strictEqual(1, 1); -> true
 * strictEqual(1, '1'); -> false (different types)
 * strictEqual(['a'], ['a']); -> true (same array content)
 * strictEqual({a: 1}, {a: 1}); -> true (same object content)
 * strictEqual({a: 1, b: 2}, {b: 2, a: 1}); -> false (same pairs, another order)
 */
/* @__NO_SIDE_EFFECTS__ */
export function strictEqual(a: unknown, b: unknown): boolean {
    // Use JavaScript's strict equality first (handles primitives and same reference)
    if (a === b) {
        return true;
    }

    // Handle deep comparison for arrays with strict element comparison
    if (isArray(a) && isArray(b)) {
        return equalLists(a, b, strictEqual);
    }

    // A plain object stands for a PHP array, so two match by value; any other object matches only itself, as above.
    if (!isPlainObject(a) || !isPlainObject(b)) {
        return false;
    }

    const keysA = Object.keys(a);
    const keysB = Object.keys(b);

    if (keysA.length !== keysB.length) {
        return false;
    }

    for (let index = 0; index < keysA.length; index++) {
        const key = keysA[index] as string;

        if (key !== keysB[index] || !strictEqual(a[key], b[key])) {
            return false;
        }
    }

    return true;
}

/**
 * Compare two values with one of PHP's `where()` operators, the way Laravel's
 * `EnumeratesValues::operatorForWhere()` does.
 *
 * An unrecognised operator falls through to `=`, as PHP's `switch` default does.
 * When exactly one side is an object and the pair holds fewer than two strings,
 * only the inequality operators answer true. That short-circuit is Laravel's own, ahead
 * of the switch; raw PHP does order such a pair, emitting `Notice: Object of class P
 * could not be converted to int` and comparing as if the object were 1. A plain
 * object, a `Map` and a `Set` are not among those objects, because they model a PHP
 * array here, and a function is, as PHP's `Closure` is, but not a class written with `class`, which stands for the
 * text `Panel::class`. `===` and `!==` take `strictEqual`, PHP's by-value rule for an array. Every other
 * relational operator orders through `compareValues`, PHP's own comparison rule, so
 * `null` is ordered rather than refused. `NaN` orders with no number and no string —
 * `<`, `>`, `<=` and `>=` are all false there and `<=>` still answers 1, as PHP's
 * `NAN <=> 1` does — but against a bool or null PHP casts both sides to bool and
 * orders normally, so `NAN <=> true` is 0 and `NAN <=> null` is 1. An array is above
 * `NaN`, as it is above every number. Two arrays of one size with other keys are in
 * no order either, so `<`, `>`, `<=` and `>=` are all false for them.
 *
 * @param retrieved - The value read from the item
 * @param operator - The comparison operator (`=`, `==`, `!=`, `<>`, `<`, `>`, `<=`, `>=`, `===`, `!==`, `<=>`)
 * @param value - The value to compare against
 * @returns True if the comparison holds
 *
 * @example
 *
 * operatorMatch(3, '>', 2); -> true
 * operatorMatch('4', '===', 4); -> false
 * operatorMatch(1, '>', null); -> true (PHP casts null to false and 1 to true)
 * operatorMatch(1, 'nonsense', '1'); -> true (unknown operators compare loosely)
 */
/* @__NO_SIDE_EFFECTS__ */
export function operatorMatch(
    retrieved: unknown,
    operator: string,
    value: unknown,
): boolean {
    const operands = [retrieved, value];
    // A plain object, a Map or a Set models a PHP ARRAY here, so `is_object` does not count it, and a class stands for
    // the text Panel::class. A class instance, a Date or another function counts
    // (docs/php-parity/Collection/contains.json, "r4-object-scalar-guard").
    const isPhpObject = (item: unknown): item is object | symbol =>
        isNoScalar(item) && !standsForArray(item) && !isClassConstructor(item);
    // PHP counts a string or a `\Stringable`: an own `toString` here, so a Date counts too, as in `looseEqual()`.
    // A class counts as the text it stands for, but has no name here to compare: beside such an object, `<` and `>`
    // answer false.
    const stringish = operands.filter(
        (item) =>
            isString(item) ||
            isClassConstructor(item) ||
            (isPhpObject(item) && hasCustomToString(item)),
    );

    if (stringish.length < 2 && operands.filter(isPhpObject).length === 1) {
        return ["!=", "<>", "!=="].includes(operator);
    }

    // compareValues is PHP's own order, in which null casts to a bool (or to "" against a string) and two numeric
    // strings compare numerically, so `-1 > null` and `"10" > "9"` both hold (docs/php-parity/Collection/contains.json,
    // "r3-operator-table" and, for NAN, "r4-nan-bool-null-table").
    switch (operator) {
        case "!=":
        case "<>":
            return !looseEqual(retrieved, value);
        case "<":
            return compareValues(retrieved, value) < 0;
        // PHP evaluates `a > b` as `b < a` and `a >= b` as `b <= a`. Both are false for a pair that `<=>` answers 1 for
        // from either side: NAN and a number, or two arrays of one size with other keys.
        case ">":
            return compareValues(value, retrieved) < 0;
        case "<=":
            return compareValues(retrieved, value) <= 0;
        case ">=":
            return compareValues(value, retrieved) <= 0;
        // PHP's `===` compares an array by value — same keys, same order, same types — and only a real object by
        // identity. strictEqual is that rule; JS's own `===` would call every pair of equal arrays unequal
        // (docs/php-parity/Collection/contains.json, "r4-strict-operators").
        case "===":
            return strictEqual(retrieved, value);
        case "!==":
            return !strictEqual(retrieved, value);
        // PHP's `<=>` is truthy for any non-zero result, so only an equal pair is
        // falsy; an uncomparable one answers 1, not 0, and so counts as unequal.
        case "<=>":
            return compareValues(retrieved, value) !== 0;
        default:
            return looseEqual(retrieved, value);
    }
}

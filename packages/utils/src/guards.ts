import type { DataItems } from "@tolki/types";

import { objectText } from "./date-text.js";

/**
 * Check if a value is an array.
 *
 * @param value - The value to check
 * @returns True if the value is an array
 */
/* @__NO_SIDE_EFFECTS__ */
export function isArray<T>(value: DataItems<T> | T[] | unknown): value is T[] {
    return Array.isArray(value);
}

/**
 * Check if a value is an object (not null, not array).
 *
 * @param value - The value to check
 * @returns True if the value is an object
 *
 * @example
 *
 * isObject({a: 1, b: 2}); -> true
 * isObject([1, 2, 3]); -> false
 * isObject(null); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isObject<T, K extends PropertyKey = PropertyKey>(
    value: DataItems<T, K> | unknown,
): value is Record<K, T> {
    return !isNull(value) && typeof value === "object" && !isArray(value);
}

/**
 * Check if a value is a plain object: one whose prototype is `Object.prototype`, of any realm,
 * or `null`, the shape this port models a PHP array with.
 *
 * @param value - The value to check
 * @returns True if the value is a plain object
 *
 * @example
 *
 * isPlainObject({ a: 1 }); -> true
 * isPlainObject(Object.create(null)); -> true
 * isPlainObject(new Date()); -> false
 * isPlainObject([1, 2]); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isPlainObject(
    value: unknown,
): value is Record<PropertyKey, unknown> {
    if (!isObject(value)) {
        return false;
    }

    const prototype: unknown = Object.getPrototypeOf(value);

    // An instance's prototype inherits Object.prototype, which instanceof tells faster than Object.getPrototypeOf().
    return (
        prototype === Object.prototype ||
        prototype === null ||
        (!(prototype instanceof Object) &&
            isObjectPrototype(prototype as object))
    );
}

/**
 * Check if a prototype is the `Object.prototype` of any realm, such as an iframe's or a Node `vm`'s.
 *
 * @param prototype - The prototype to check
 * @returns True if it is an `Object.prototype`
 */
function isObjectPrototype(prototype: { toString?: unknown }): boolean {
    // A class's prototype inherits Object.prototype, so an instance is answered by the first test alone.
    return (
        Object.getPrototypeOf(prototype) === null &&
        realmRoot(prototype.toString) === prototype
    );
}

/**
 * Get the `Object.prototype` of the realm that made a function.
 *
 * @param value - The function
 * @returns The prototype two steps up, or null when the value is no function or has no such prototype
 */
function realmRoot(value: unknown): unknown {
    // A function inherits its realm's Function.prototype, and that its realm's Object.prototype.
    const parent: unknown = isFunction(value)
        ? Object.getPrototypeOf(value)
        : null;

    return isNull(parent) ? null : Object.getPrototypeOf(parent);
}

/**
 * Check if a value is the `toString()` that every plain object of its realm inherits.
 *
 * @param value - The value to check
 * @returns True for the `Object.prototype.toString` of any realm
 *
 * @example
 *
 * isBuiltInToString({}.toString); -> true
 * isBuiltInToString(new Date().toString); -> false
 * isBuiltInToString(() => "a"); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isBuiltInToString(value: unknown): boolean {
    // The quick answer for this realm's objects, which are nearly all there are.
    if (value === Object.prototype.toString) {
        return true;
    }

    const root = realmRoot(value);

    return isObject(root) && root["toString"] === value;
}

/**
 * Check if a value is an object with a text of its own, as one with PHP's `__toString()` has. `objectText()` gives it.
 *
 * @param value - The value to check
 * @returns True for an object whose `toString()` is not the one that every plain object inherits. A `Date` has one, as
 * Laravel's Carbon does; a function has none, as a Closure
 *
 * @example
 *
 * hasOwnToString(new Date()); -> true
 * hasOwnToString({ a: 1 }); -> false
 * hasOwnToString([1]); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function hasOwnToString(
    value: unknown,
): value is { toString(): unknown } {
    return (
        isObject(value) &&
        isFunction(value["toString"]) &&
        !isBuiltInToString(value["toString"])
    );
}

/**
 * Check if a value is a `Stringable` of `@tolki/str`, the port of `Illuminate\Support\Stringable`, of any installed
 * copy of that package. PHP asks `instanceof` where the port asks this.
 *
 * @param value - The value to check
 * @returns True for a `Stringable`; false for a string and for any other object, whether it has a text or not
 *
 * @example
 *
 * isFluentString(of("a")); -> true
 * isFluentString("a"); -> false
 * isFluentString(new Date()); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isFluentString(value: unknown): boolean {
    // @tolki/str depends on this package, and a second copy of it has a class of its own. So its Stringable is known
    // by a toString and fluent members no other class carries.
    return (
        isObject(value) &&
        hasOwnToString(value) &&
        ["afterLast", "beforeLast", "squish"].every((member) =>
            isFunction(value[member]),
        )
    );
}

/**
 * Check if a value is a `Date` of any realm, such as an iframe's or a Node `vm`'s. Another realm's subclass that sets
 * its own `Symbol.toStringTag` is not recognised.
 *
 * @param value - The value to check
 * @returns True if the value is a `Date`
 *
 * @example
 *
 * isDate(new Date()); -> true
 * isDate("2026-01-01"); -> false
 * isDate({ [Symbol.toStringTag]: "Date" }); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isDate(value: unknown): value is Date {
    // Sorting dates asks this twice for each pair, so the rare case has a function of its own.
    return value instanceof Date || isForeignDate(value);
}

/**
 * Check if a value is a `Date` that `instanceof` does not know, as it comes from another realm.
 *
 * @param value - The value to check
 * @returns True if the value is a `Date`
 */
function isForeignDate(value: unknown): boolean {
    // The tag tells most objects apart without an exception, but any class can set it.
    if (
        !isObject(value) ||
        Object.prototype.toString.call(value) !== "[object Date]"
    ) {
        return false;
    }

    try {
        Date.prototype.getTime.call(value);

        return true;
    } catch {
        return false;
    }
}

/**
 * Check if a value is an `@tolki/enum` case, the shape `from()` and `cases()` build.
 *
 * @param value - The value to check
 * @returns True for a plain object with its own string `name` and its own string or number `value`
 *
 * @example
 *
 * isEnumCase({ value: 1, backed: true, name: "A" }); -> true
 * isEnumCase({ value: 1 }); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isEnumCase(
    value: unknown,
): value is Record<"name" | "value", string | number> {
    return (
        isPlainObject(value) &&
        Object.hasOwn(value, "name") &&
        isString(value["name"]) &&
        Object.hasOwn(value, "value") &&
        (isString(value["value"]) || isNumber(value["value"]))
    );
}

/**
 * Check if a value is any object (including arrays, null).
 *
 * @param value - The value to check
 * @returns True if the value is any object
 *
 * @example
 *
 * isObjectAny({a: 1, b: 2}); -> true
 * isObjectAny([1, 2, 3]); -> true
 * isObjectAny(null); -> true
 */
/* @__NO_SIDE_EFFECTS__ */
export function isObjectAny(value: unknown): value is object {
    return typeof value === "object";
}

/**
 * Check if a value is a truthy object (not null, not undefined, and an object).
 *
 * @param value - The value to check
 * @returns True if the value is a truthy object
 *
 * @example
 *
 * isTruthyObject({a: 1, b: 2}); -> true
 * isTruthyObject([1, 2, 3]); -> true
 * isTruthyObject(null); -> false
 * isTruthyObject(undefined); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isTruthyObject(value: unknown): value is object {
    return !isNull(value) && !isUndefined(value) && isObjectAny(value);
}

/**
 * Check if a value is a prototype object: the `prototype` of the constructor it
 * carries as an own property. True for `Object.prototype`, `Array.prototype`,
 * `Function.prototype` and every class prototype.
 *
 * Detects only prototypes carrying an own *function* `constructor`, so
 * `%IteratorPrototype%` and friends -- whose `constructor` is an accessor or
 * absent -- are not detected, and neither is a `Proxy` wrapping a prototype.
 *
 * @param value - The value to check
 * @returns True if the value is some function's prototype object
 *
 * @example
 *
 * isPrototypeObject(Object.prototype); -> true
 * isPrototypeObject(Array.prototype); -> true
 * isPrototypeObject({ constructor: Object }); -> false
 * isPrototypeObject({ a: 1 }); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isPrototypeObject(value: unknown): boolean {
    if (!isTruthyObject(value) && !isFunction(value)) {
        return false;
    }

    const constructor = Object.getOwnPropertyDescriptor(
        value as object,
        "constructor",
    )?.value;

    return (
        isFunction(constructor) &&
        (constructor as { prototype?: unknown }).prototype === value
    );
}

/**
 * Check if a value is a string.
 *
 * @param value - The value to check
 * @returns True if the value is a string
 *
 * @example
 *
 * isString("hello"); -> true
 * isString(123); -> false
 * isString(null); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isString(value: unknown): value is string {
    return typeof value === "string";
}

/**
 * Check if a value is stringable (can be converted to a string).
 *
 * @param value - The value to check
 * @returns True if the value is stringable
 *
 * @example
 *
 * isStringable("hello"); -> true
 * isStringable(new Stringable('test')); -> true
 * isStringable({ toString: () => "world" }); -> true
 * isStringable(123); -> false
 * isStringable(null); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isStringable(
    value: unknown,
): value is string | { toString(): string } {
    if (isString(value)) {
        return true;
    }

    if (isNumber(value)) {
        return true;
    }

    if (objectToString(value)) {
        return true;
    }

    return false;
}

/**
 * Check if a value is an object with a toString method.
 *
 * @param value - The value to check
 * @returns True if the value is an object with a toString method
 */
/* @__NO_SIDE_EFFECTS__ */
export function objectToString(
    value: unknown,
): value is { toString(): string } {
    if (
        isObject(value) &&
        isFunction((value as Record<string, unknown>).toString)
    ) {
        return true;
    }

    return false;
}

/**
 * Check if a value is a number (and not NaN).
 *
 * @param value - The value to check
 * @returns True if the value is a valid number
 *
 * @example
 *
 * isNumber(123); -> true
 * isNumber(3.14); -> true
 * isNumber(NaN); -> false
 * isNumber("123"); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isNumber(value: unknown): value is number {
    return typeof value === "number" && !isNaN(value);
}

/**
 * Check if a value is an integer.
 *
 * @param value - The value to check
 * @returns True if the value is an integer
 */
/* @__NO_SIDE_EFFECTS__ */
export function isInteger(value: unknown): value is number {
    return isNumber(value) && Number.isInteger(value);
}

/**
 * Check if a value is an integer a JavaScript number holds exactly: a whole number from -(2^53 - 1) to 2^53 - 1.
 *
 * @param value - The value to check
 * @returns True if the value is a safe integer, false past `Number.MAX_SAFE_INTEGER`, where integers lose digits
 *
 * @example
 *
 * isSafeInteger(2 ** 53 - 1); -> true
 * isSafeInteger(2 ** 53); -> false
 * isSafeInteger(1.5); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isSafeInteger(value: unknown): value is number {
    return Number.isSafeInteger(value);
}

/**
 * Check if a value is a float.
 *
 * @param value - The value to check
 * @returns True if the value is a float
 */
/* @__NO_SIDE_EFFECTS__ */
export function isFloat(value: unknown): value is number {
    return isNumber(value) && !Number.isInteger(value);
}

/**
 * Check if a value is a number PHP holds as an int: an integer within its 64-bit range, and never -0.
 *
 * @param value - The value to check
 * @returns True if PHP would hold the number as an int, false for a float PHP holds, such as 1.5, 1e19 or -0.0
 *
 * @example
 *
 * isPhpInt(2 ** 62); -> true
 * isPhpInt(1e19); -> false
 * isPhpInt(-0); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isPhpInt(value: unknown): value is number {
    // PHP_INT_MAX (2^63 - 1) rounds up to 2^63 as a double, so the upper bound is exclusive; PHP has no integer -0.
    return (
        isInteger(value) &&
        value >= -(2 ** 63) &&
        value < 2 ** 63 &&
        !Object.is(value, -0)
    );
}

/**
 * Check if a value is a positive number.
 *
 * @param value - The value to check
 * @returns True if the value is a positive number
 */
/* @__NO_SIDE_EFFECTS__ */
export function isPositiveNumber(value: unknown): value is number {
    return isNumber(value) && value >= 0;
}

/**
 * Check if a value is a negative number.
 *
 * @param value - The value to check
 * @returns True if the value is a negative number
 */
/* @__NO_SIDE_EFFECTS__ */
export function isNegativeNumber(value: unknown): value is number {
    return isNumber(value) && value < 0;
}

/**
 * Check if a value is a boolean.
 *
 * @param value - The value to check
 * @returns True if the value is a boolean
 *
 * @example
 *
 * isBoolean(true); -> true
 * isBoolean(false); -> true
 * isBoolean(0); -> false
 * isBoolean("true"); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isBoolean(value: unknown): value is boolean {
    return typeof value === "boolean";
}

/**
 * Check if a value is a function.
 *
 * @param value - The value to check
 * @returns True if the value is a function
 *
 * @example
 *
 * isFunction(() => {}); -> true
 * isFunction(Math.max); -> true
 * isFunction("function"); -> false
 * isFunction({}); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isFunction<T extends (...args: unknown[]) => unknown>(
    value: unknown,
): value is T {
    return typeof value === "function";
}

/**
 * Check if a value is undefined.
 *
 * @param value - The value to check
 * @returns True if the value is undefined
 *
 * @example
 *
 * isUndefined(undefined); -> true
 * isUndefined(null); -> false
 * isUndefined(""); -> false
 * isUndefined(0); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isUndefined(value: unknown): value is undefined {
    return typeof value === "undefined";
}

/**
 * Check if a value is a symbol.
 *
 * @param value - The value to check
 * @returns True if the value is a symbol
 *
 * @example
 *
 * isSymbol(Symbol('test')); -> true
 * isSymbol(Symbol.iterator); -> true
 * isSymbol("symbol"); -> false
 * isSymbol({}); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isSymbol(value: unknown): value is symbol {
    return typeof value === "symbol";
}

/**
 * Check if a value is null.
 *
 * @param value - The value to check
 * @returns True if the value is null
 *
 * @example
 *
 * isNull(null); -> true
 * isNull(undefined); -> false
 * isNull(""); -> false
 * isNull(0); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isNull(value: unknown): value is null {
    return value === null;
}

/**
 * Check if a value is a Map.
 *
 * @param value - The value to check
 * @returns True if the value is a Map
 *
 * @example
 *
 * isMap(new Map()); -> true
 * isMap({}); -> false
 * isMap([]); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isMap<K, V>(value: unknown): value is Map<K, V> {
    return value instanceof Map;
}

/**
 * Check if a value is a Set.
 *
 * @param value - The value to check
 * @returns True if the value is a Set
 *
 * @example
 *
 * isSet(new Set()); -> true
 * isSet({}); -> false
 * isSet([]); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isSet<T>(value: unknown): value is Set<T> {
    return value instanceof Set;
}

/**
 * Check if a value is iterable, meaning it implements the iterator protocol.
 *
 * Strings are excluded on purpose because they are treated as scalar values
 * rather than collections, which mirrors how PHP treats strings when a
 * function accepts an `iterable`.
 *
 * @param value - The value to check
 * @returns True if the value can be iterated over with `for...of`
 *
 * @example
 *
 * isIterable([1, 2, 3]); -> true
 * isIterable(new Set([1, 2])); -> true
 * isIterable(new Map()); -> true
 * isIterable("abc"); -> false
 * isIterable({ a: 1 }); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isIterable<T>(value: unknown): value is Iterable<T> {
    if (isNull(value) || isUndefined(value) || isString(value)) {
        return false;
    }

    return isFunction(
        (value as { [Symbol.iterator]?: unknown })[Symbol.iterator],
    );
}

/**
 * Check if a value is a WeakMap.
 *
 * @param value - The value to check
 * @returns True if the value is a WeakMap
 */
/* @__NO_SIDE_EFFECTS__ */
export function isWeakMap<K extends object, V>(
    value: unknown,
): value is WeakMap<K, V> {
    return value instanceof WeakMap;
}

/**
 * Check if a value is a WeakSet.
 *
 * @param value - The value to check
 * @returns True if the value is a WeakSet
 */
/* @__NO_SIDE_EFFECTS__ */
export function isWeakSet<T extends object>(
    value: unknown,
): value is WeakSet<T> {
    return value instanceof WeakSet;
}

/**
 * Check if a value is falsy (undefined, null, false, 0, "", empty array/object).
 *
 * @param value - The value to check
 * @returns True if the value is falsy
 *
 * @example
 *
 * isFalsy(undefined); -> true
 * isFalsy(null); -> true
 * isFalsy(false); -> true
 * isFalsy(0); -> true
 * isFalsy(""); -> true
 * isFalsy([]); -> true
 * isFalsy({}); -> true
 * isFalsy("hello"); -> false
 * isFalsy([1, 2, 3]); -> false
 * isFalsy({ a: 1 }); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isFalsy<TValue = unknown>(value: TValue): boolean {
    if (Number.isNaN(value as number)) {
        return true;
    }

    if (isNumber(value)) {
        return value === 0;
    }

    if (isUndefined(value) || isNull(value)) {
        return true;
    }

    if (isBoolean(value)) {
        return value === false;
    }

    if (isString(value)) {
        return value.trim() === "";
    }

    if (isMap(value)) {
        return value.size === 0;
    }

    if (isSet(value)) {
        return value.size === 0;
    }

    if (isArray(value)) {
        // No item, whatever the length says, and found without a walk to an item far past a missing index.
        return isPhpFalsy(value);
    }

    if (isObject(value)) {
        return Object.keys(value).length === 0;
    }

    return false;
}

/**
 * Check if a value is truthy (not falsy).
 *
 * @param value - The value to check
 * @returns True if the value is truthy
 *
 * @example
 *
 * isTruthy(1); -> true
 * isTruthy("hello"); -> true
 * isTruthy([1, 2, 3]); -> true
 * isTruthy({ a: 1 }); -> true
 * isTruthy(0); -> false
 * isTruthy(""); -> false
 * isTruthy([]); -> false
 * isTruthy({}); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isTruthy(value: unknown): boolean {
    return !isFalsy(value);
}

/**
 * Count a value that stands for a PHP array: an array, a Map, a Set or a plain object.
 *
 * @param value - The value to count
 * @returns The number of entries, without the missing indexes of a list, or undefined when the value does not stand
 *   for a PHP array
 *
 * @example
 *
 * phpArrayCount([1, 2]); -> 2
 * phpArrayCount(new Array(3)); -> 0
 * phpArrayCount(new Map()); -> 0
 * phpArrayCount(new Date()); -> undefined
 */
/* @__NO_SIDE_EFFECTS__ */
export function phpArrayCount(value: unknown): number | undefined {
    if (isArray(value)) {
        return listItems(value).length;
    }

    // A Map or a Set stands in for a PHP array here, so only its entries decide.
    if (isMap(value) || isSet(value)) {
        return value.size;
    }

    return isPlainObject(value) ? Object.keys(value).length : undefined;
}

/**
 * Determine whether a value is falsy the way PHP's `array_filter()` (no
 * callback) treats it — PHP's own truthiness, not JS's.
 *
 * Drops `false`, `null`/`undefined`, `0`, `0n`, `""`, `"0"`, and an empty array,
 * plain object, `Map` or `Set`; keeps `"00"`, `"0.0"`, `NaN` and every other
 * object, however empty, as PHP keeps every object.
 *
 * @param value - The value to check
 * @returns True if the value is falsy under PHP's rules
 *
 * @example
 *
 * isPhpFalsy("0"); -> true
 * isPhpFalsy("00"); -> false
 * isPhpFalsy(new Date(0)); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isPhpFalsy(value: unknown): boolean {
    if (
        value === false ||
        value === null ||
        isUndefined(value) ||
        value === 0 ||
        value === 0n ||
        value === "" ||
        value === "0"
    ) {
        return true;
    }

    // A list with a first item holds one, and a count would read all of them. An empty one can still inherit an item.
    if (isArray(value) && value.length > 0 && !isGap(value[0], 0, value)) {
        return false;
    }

    // Every PHP object is truthy; only an empty value that stands for a PHP array is falsy.
    return phpArrayCount(value) === 0;
}

/**
 * A precompiled matcher for PHP's numeric-string grammar: optional whitespace,
 * an optional sign, digits with an optional decimal point, and an optional
 * exponent. No nested/overlapping quantifiers, so this cannot backtrack
 * catastrophically (CodeQL ReDoS).
 */
const PHP_NUMERIC_STRING_PATTERN =
    /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/;

/**
 * Determine whether a value is numeric the way PHP's `is_numeric()` treats
 * it, using PHP's numeric-string grammar rather than JS's `Number()`.
 *
 * `Number("")`, `Number(" ")`, `Number("0x10")`, and `Number("Infinity")` are
 * all numeric to JS but not to PHP.
 *
 * @param value - The value to check
 * @returns True if the value is numeric under PHP's rules
 *
 * @example
 *
 * isPhpNumeric("0x10"); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isPhpNumeric(value: unknown): boolean {
    // typeof, not isNumber: PHP's is_numeric(NAN) and is_numeric(INF) are
    // both true (NAN/INF are still floats), but isNumber excludes NaN.
    if (typeof value === "number") {
        return true;
    }

    if (!isString(value)) {
        return false;
    }

    return PHP_NUMERIC_STRING_PATTERN.test(value);
}

/**
 * Check if a value is a primitive type (null, boolean, number, string, symbol, undefined).
 *
 * @param value - The value to check
 * @returns True if the value is a primitive
 *
 * @example
 *
 * isPrimitive(123); -> true
 * isPrimitive("hello"); -> true
 * isPrimitive(null); -> true
 * isPrimitive({}); -> false
 * isPrimitive([]); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isPrimitive(value: unknown): boolean {
    return (
        isNull(value) ||
        isBoolean(value) ||
        isNumber(value) ||
        isString(value) ||
        isSymbol(value) ||
        isUndefined(value)
    );
}

/**
 * Check if a value is a non-primitive type (object, array, function, etc.).
 *
 * @param value - The value to check
 * @returns True if the value is a non-primitive
 *
 * @example
 *
 * isNonPrimitive({}); -> true
 * isNonPrimitive([]); -> true
 * isNonPrimitive(() => {}); -> true
 * isNonPrimitive(123); -> false
 * isNonPrimitive("hello"); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isNonPrimitive(value: unknown): boolean {
    return !isPrimitive(value);
}

/**
 * Check if a value is a finite number.
 *
 * @param value - The value to check
 * @returns True if the value is a finite number
 *
 * @example
 *
 * isFiniteNumber(123); -> true
 * isFiniteNumber(3.14); -> true
 * isFiniteNumber(Infinity); -> false
 * isFiniteNumber(NaN); -> false
 * isFiniteNumber("123"); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isFiniteNumber(value: unknown): value is number {
    return isNumber(value) && Number.isFinite(value);
}

/**
 * Helper function to check if data is accessible (array only).
 *
 * @param data - The data to check
 * @returns True if data is an array
 *
 * @example
 * isAccessibleData([1, 2, 3]); -> true
 * isAccessibleData('hello'); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isAccessibleData(data: unknown): boolean {
    return Array.isArray(data);
}

/**
 * Check whether a value is one PHP's `Arr::accessible` would walk: a value that
 * carries array entries rather than object state.
 *
 * An array and a plain object both model a PHP array; a `Map` is the JavaScript
 * shape for a PHP array with non-string keys. A `Date`, a `Set`, a class instance
 * or any other exotic object keeps its state somewhere other than its own
 * enumerable keys, so walking it reads nothing — PHP rejects a `DateTime` the
 * same way, because it does not implement `ArrayAccess`.
 *
 * @param value - The value to check
 * @returns True if the value's own entries are its data
 *
 * @example
 *
 * isPhpAccessible({ a: 1 }); -> true
 * isPhpAccessible([1, 2]); -> true
 * isPhpAccessible(new Map()); -> true
 * isPhpAccessible(new Date()); -> false
 * isPhpAccessible(new Set()); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isPhpAccessible(value: unknown): value is object {
    return isArray(value) || isPlainObject(value) || isMap(value);
}

/**
 * Determine whether a value is an array to PHP: an array, a plain object, a Map or a Set.
 *
 * @param value - The value
 * @returns True if it is, and false for a Date, a class instance, a function and every other built-in, which are
 *   objects to PHP
 *
 * @example
 *
 * standsForArray(new Set()); -> true
 * standsForArray(new Date()); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function standsForArray(value: unknown): value is object {
    return isPhpAccessible(value) || isSet(value);
}

/**
 * Cast a value the way PHP's `(string)` operator does, but only for types that
 * have a text in PHP: a scalar, or an object with a `toString()` of its own.
 * Returns `null` (the "no cast" sentinel) for anything else, including an
 * object whose `toString()` throws, NaN/Infinity and floats `String()` would
 * render in exponential notation — PHP's `precision=14` formatting is not ported.
 *
 * @param value - The value to cast.
 * @returns The PHP-style string cast, or null if the value has no text.
 */
function toPhpScalarString(value: unknown): string | null {
    if (isString(value)) {
        return value;
    }

    if (isBoolean(value)) {
        return value ? "1" : "";
    }

    if (isNull(value)) {
        return "";
    }

    if (isFiniteNumber(value)) {
        // ECMA-262's Number::toString always lowercases the exponent marker,
        // so checking for "E" here would be dead code — no JS number produces it.
        const cast = String(value);
        return cast.includes("e") ? null : cast;
    }

    // What stands for an array has no text to compare, whatever it has under "toString".
    if (standsForArray(value)) {
        return null;
    }

    try {
        // A getter under "toString" can throw, so it is read inside the try.
        return hasOwnToString(value) ? objectText(value) : null;
    } catch {
        // A collection that JSON cannot write, or a proxy of an object with a private text, matches itself only.
        return null;
    }
}

/**
 * Determine whether two values match the way PHP's `array_diff`/`array_intersect`
 * do: `(string) $a === (string) $b`. Only `string`, `boolean`, `null`, plain
 * finite numbers and an object with a text of its own cast this way; everything
 * else falls back to SameValueZero identity, and so does an object whose
 * `toString()` throws, where PHP throws too. A high-precision float still casts
 * (JS keeps every digit; PHP's `precision=14` rounds) — a real divergence, not a
 * fallback.
 *
 * @param a - First value to compare
 * @param b - Second value to compare
 * @returns True if the values match under PHP's string-cast comparison, or are identical
 *
 * @example
 *
 * phpValueMatch(0, "0"); -> true
 * phpValueMatch(new Date(0), new Date(500)); -> true
 */
/* @__NO_SIDE_EFFECTS__ */
export function phpValueMatch(a: unknown, b: unknown): boolean {
    const castA = toPhpScalarString(a);
    const castB = toPhpScalarString(b);

    if (castA !== null && castB !== null) {
        return castA === castB;
    }

    return (
        a === b ||
        (typeof a === "number" &&
            typeof b === "number" &&
            Number.isNaN(a) &&
            Number.isNaN(b))
    );
}

/**
 * Build a reusable membership test with the same semantics as `phpValueMatch`,
 * without its O(n) rescan per call: cast operands go into a `Set`, so `diff`/
 * `intersect` can test each item in O(1) instead of scanning `others` per item.
 * It keeps the text that each object of `others` has now, whatever changes later.
 *
 * @param others - The values to test membership against.
 * @returns A predicate that is true when a value matches any of them.
 */
/* @__NO_SIDE_EFFECTS__ */
export function phpValueMatcher(
    others: readonly unknown[],
): (value: unknown) => boolean {
    const cast = new Set<string>();
    const residual = new Set<unknown>();

    for (const other of others) {
        const key = toPhpScalarString(other);

        if (isNull(key)) {
            residual.add(other);
        } else {
            cast.add(key);
        }
    }

    return (value) => {
        const key = toPhpScalarString(value);

        // Without a text only identity is left, and a Set finds NAN too.
        return isNull(key) ? residual.has(value) : cast.has(key);
    };
}

/**
 * Get PHP's `count()` of a `Countable`, reading `count` once.
 *
 * @param value - The value to count
 * @returns What `count()` returns, called with `value` as the receiver, or undefined when `value` is not a class
 *   instance with a callable `count`
 *
 * @example
 *
 * countableCount(new (class { count() { return 2; } })()); -> 2
 * countableCount({ count: () => 2 }); -> undefined
 * countableCount(null); -> undefined
 */
/* @__NO_SIDE_EFFECTS__ */
export function countableCount(value: unknown): number | undefined {
    // A plain object stands in for a PHP array, so its `count` is an entry, not a method.
    if (!isTruthyObject(value) || isPlainObject(value)) {
        return undefined;
    }

    const counter = Reflect.get(value, "count");

    if (!isFunction(counter)) {
        return undefined;
    }

    return Reflect.apply(counter, value, []) as number;
}

/**
 * Tell whether a value is a `class`, which cannot be called without `new`.
 *
 * A function whose own `prototype` is missing or writable is not a class, so it is decided without `toString`. Only a
 * non-writable `prototype` (a class or a built-in) reaches the source test, so `Map` and `Array` stay called. A `Proxy`
 * around a class is still called, since its source reads as native code.
 *
 * @param value - The value to test
 * @returns True for a `class`, including one from another realm; an arrow, a `function`, a bound class and a
 *   built-in constructor are not
 *
 * @example
 *
 * isClassConstructor(class {}); -> true
 * isClassConstructor(() => 1); -> false
 * isClassConstructor(Map); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isClassConstructor(value: unknown): boolean {
    if (!isFunction(value)) {
        return false;
    }

    if (
        Object.getOwnPropertyDescriptor(value, "prototype")?.writable !== false
    ) {
        return false;
    }

    return /^class[\s{/]/.test(Function.prototype.toString.call(value));
}

/**
 * Check if a value read from a list is a missing index, as 1 is in `[1, , 3]`, and not an item that is `undefined`.
 *
 * @param item - The value the list gives at the index
 * @param index - The index it was read at
 * @param list - The list it was read from
 * @returns True when the list has no item there, as past its end
 *
 * @example
 *
 * isGap(undefined, 1, new Array(3)); -> true
 * isGap(undefined, 1, [1, undefined, 3]); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isGap(
    item: unknown,
    index: number,
    list: readonly unknown[],
): boolean {
    // The lookup is slow on a long list, and Vue records each one, so only a value that is undefined asks for it. The
    // caller reads that value and no guard is called here, which lets an engine inline this in every loop.
    return item === undefined && !(index in list);
}

/**
 * Check if a list misses an index below its length, as `[1, , 3]` does; an index that holds `undefined` is there.
 *
 * @param list - The list to check
 * @returns True when at least one index is missing
 *
 * @example
 *
 * hasGap(new Array(3)); -> true
 * hasGap([1, undefined, 3]); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function hasGap(list: readonly unknown[]): boolean {
    // includes() reads a missing index as undefined, and rules out most lists ten times faster than the loop.
    if (!list.includes(undefined)) {
        return false;
    }

    // An index loop, because some() and every() pass over a missing index.
    for (let index = 0; index < list.length; index++) {
        if (isGap(list[index], index, list)) {
            return true;
        }
    }

    return false;
}

/**
 * Get the items of a list with their own indexes, leaving out each missing index.
 *
 * @param list - The list to read
 * @returns Each item that is there, after its index
 *
 * @example
 *
 * listEntries(["a", undefined]); -> [[0, "a"], [1, undefined]]
 * listEntries(new Array(3)); -> []
 */
/* @__NO_SIDE_EFFECTS__ */
export function listEntries<T>(list: readonly T[]): Array<[number, T]> {
    const entries: Array<[number, T]> = [];

    if (!hasGap(list)) {
        list.forEach((item, index) => {
            entries.push([index, item]);
        });

        return entries;
    }

    let missing = 0;

    for (let index = 0; index < list.length; index++) {
        const item = list[index] as T;

        if (!isGap(item, index, list)) {
            entries.push([index, item]);
        } else if (++missing > entries.length + 1000) {
            return namedEntries(list);
        }
    }

    return entries;
}

/**
 * Get the items of a list by the names of the indexes that are there.
 *
 * A walk to an item at index 50,000,000 takes seconds. For a list that misses few indexes, the names take longer.
 *
 * @param list - The list to read
 * @returns Each item that is there, after its index
 */
function namedEntries<T>(list: readonly T[]): Array<[number, T]> {
    const entries: Array<[number, T]> = [];

    // The indexes come in order and before any text key. Object.keys() would leave out one that is not enumerable.
    for (const key of Object.getOwnPropertyNames(list)) {
        const index = Number(key) >>> 0;

        // Only the name of an index is the same again after it is read as a 32-bit number, and below the length.
        if (index >= list.length || String(index) !== key) {
            break;
        }

        entries.push([index, list[index] as T]);
    }

    return entries;
}

/**
 * Get the items of a list without its missing indexes, which number the items after them again.
 *
 * @param list - The list to read
 * @returns The list itself when it misses no index, otherwise a new one
 *
 * @example
 *
 * listItems(["a", undefined]); -> ["a", undefined]
 * listItems(new Array(3)); -> []
 */
export function listItems<T>(list: T[]): T[];
export function listItems<T>(list: readonly T[]): readonly T[];
/* @__NO_SIDE_EFFECTS__ */
export function listItems<T>(list: readonly T[]): readonly T[] {
    return hasGap(list) ? listEntries(list).map(([, item]) => item) : list;
}

/**
 * Cut off the missing indexes after a list's last item, which no PHP array has, and keep those before it.
 *
 * @sideEffects mutates - Shortens the given list.
 * @param list - The list to shorten
 * @returns The same list
 *
 * @example
 *
 * dropTrailingGaps(new Array(3)); -> []
 * dropTrailingGaps([1, undefined]); -> [1, undefined]
 */
export function dropTrailingGaps<T>(list: T[]): T[] {
    // One at a time is the fastest for a few, and a loop of pop() calls meets only a few at each call.
    for (let step = 0; step < 1000; step++) {
        const last = list.length - 1;

        if (last < 0 || !isGap(list[last], last, list)) {
            return list;
        }

        list.length = last;
    }

    // The last item may be millions of indexes away, and listEntries() reads only those that are there.
    list.length = (listEntries(list).at(-1)?.[0] ?? -1) + 1;

    return list;
}

/**
 * Move the items of a list together over its missing indexes, as PHP numbers an array again.
 *
 * @sideEffects mutates - Moves the items of the given list.
 * @param list - The list to close
 * @returns Nothing
 *
 * @example
 *
 * closeGaps(new Array(3)); -> the list is []
 * closeGaps([1, undefined, 3]); -> the list is [1, undefined, 3]
 */
export function closeGaps(list: unknown[]): void {
    const items = listItems(list);

    if (items === list) {
        return;
    }

    // One item at a time, as a spread into splice() overflows the stack on a long list.
    items.forEach((item, index) => {
        list[index] = item;
    });
    list.length = items.length;
}

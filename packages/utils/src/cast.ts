import { objectText } from "./date-text.js";
import {
    hasOwnToString,
    isArray,
    isBoolean,
    isClassConstructor,
    isFiniteNumber,
    isFunction,
    isIterable,
    isMap,
    isNull,
    isNumber,
    isObject,
    isPhpAccessible,
    isPlainObject,
    isString,
    isUndefined,
    isWeakMap,
    isWeakSet,
    listItems,
} from "./guards.js";
import { defineKey, isPhpArrayKey, keyedEntries } from "./keys.js";
import { phpDebugType } from "./reflect.js";

/** PHP's default `precision` ini setting: the significant digits its `(string)` cast prints for a float. */
const PHP_FLOAT_PRECISION = 14;

/**
 * Cast a value to the string key PHP's `array_combine` stores it under:
 * `null`, `undefined` and `false` become `""`, `true` becomes `"1"`, a number prints the way PHP's
 * `(string)` cast prints it (`INF`, `-0`, `1.0E+21`, 14 significant digits), an object with a text of its own gives
 * its `objectText()`, and anything else is stringified.
 *
 * A whole-number JS number always prints as an integer: JS has one number type, so it can't tell
 * PHP's float `123456789012345.0` from the integer `123456789012345`.
 *
 * @param value - The value to use as a key
 * @returns The key string
 *
 * @example
 * toPhpKeyString(true); -> "1"
 * toPhpKeyString(0.1 + 0.2); -> "0.3"
 */
/* @__NO_SIDE_EFFECTS__ */
export function toPhpKeyString(value: unknown): string {
    if (isNull(value) || isUndefined(value) || value === false) {
        return "";
    }

    if (value === true) {
        return "1";
    }

    if (isNumber(value) || Number.isNaN(value)) {
        return phpNumberToString(value as number);
    }

    return hasOwnToString(value) ? objectText(value) : String(value);
}

/**
 * Print a number the way PHP 8's `(string)` cast does. An integer in PHP's int range prints exactly;
 * any other number is a float there, printed by `zend_gcvt` with 14 significant digits.
 *
 * @param value - The number to print
 * @returns The string PHP would produce
 */
function phpNumberToString(value: number): string {
    if (Number.isNaN(value)) {
        return "NAN";
    }

    if (!Number.isFinite(value)) {
        return value > 0 ? "INF" : "-INF";
    }

    // PHP has no integer -0, so -0 can only be the float -0.0.
    if (isPhpArrayKey(value) && !Object.is(value, -0)) {
        // String() alone rounds an integer above 2^53, as 2 ** 60, and is quicker for the rest.
        return String(Number.isSafeInteger(value) ? value : BigInt(value));
    }

    const [digits, point] = phpFloatDigits(Math.abs(value));
    const sign = value < 0 || Object.is(value, -0) ? "-" : "";

    if (point < -3 || point > PHP_FLOAT_PRECISION) {
        const exponent = point - 1;
        const mantissa = `${digits.charAt(0)}.${digits.slice(1) || "0"}`;

        return `${sign}${mantissa}E${exponent < 0 ? "-" : "+"}${Math.abs(exponent)}`;
    }

    if (point <= 0) {
        return `${sign}0.${"0".repeat(-point)}${digits}`;
    }

    const whole = digits.slice(0, point).padEnd(point, "0");
    const fraction = digits.slice(point);

    return fraction === "" ? `${sign}${whole}` : `${sign}${whole}.${fraction}`;
}

/**
 * The significant digits PHP prints for a non-negative finite float, and where the decimal point falls in them:
 * the exact value rounded to 14 digits, half to even as `zend_dtoa` rounds, without trailing zeros.
 *
 * @param value - The float's magnitude
 * @returns The digits, and how many of them come before the decimal point (negative for leading zeros)
 */
function phpFloatDigits(value: number): [digits: string, point: number] {
    if (value === 0) {
        return ["0", 1];
    }

    // Doubling is exact, so the value is scaled / 2^places, whose exact decimal digits are scaled * 5^places.
    let scaled = value;
    let places = 0;

    while (!Number.isInteger(scaled)) {
        scaled *= 2;
        places++;
    }

    const exact = (BigInt(scaled) * 5n ** BigInt(places)).toString();
    const rest = exact.slice(PHP_FLOAT_PRECISION);
    const half = "5".padEnd(rest.length, "0");
    let digits = exact.slice(0, PHP_FLOAT_PRECISION);
    let point = exact.length - places;

    if (rest > half || (rest === half && Number(digits.at(-1)) % 2 === 1)) {
        const rounded = String(BigInt(digits) + 1n);

        // A carry out of the last digit (99…9 + 1) moves the decimal point one place right.
        point += rounded.length - digits.length;
        digits = rounded;
    }

    while (digits.endsWith("0")) {
        digits = digits.slice(0, -1);
    }

    return [digits, point];
}

/**
 * Check if a value is arrayable (has a toArray method).
 *
 * @param value - The value to check
 * @returns True if the value is arrayable
 *
 * @example
 *
 * isArrayable({ toArray: () => [1, 2, 3] }); -> true
 * isArrayable([1, 2, 3]); -> false
 * isArrayable("hello"); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function toArrayable<T>(value: unknown): value is { toArray(): T[] } {
    return (
        isObject(value) &&
        !isNull(value) &&
        isFunction((value as { toArray: () => T[] }).toArray)
    );
}

/**
 * Check if a value is jsonable (has a toJSON method).
 *
 * @param value - The value to check
 * @returns True if the value is jsonable
 *
 * @example
 *
 * isJsonable({ toJSON: () => ({ a: 1 }) }); -> true
 * isJsonable("hello"); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function toJsonable<T>(
    value: unknown,
): value is { toJson(): T } | { toJSON(): T } {
    if (!isObject(value) || isNull(value)) {
        return false;
    }

    const hasToJson = isFunction((value as { toJson: () => T }).toJson);
    const hasToJSON = isFunction((value as { toJSON: () => T }).toJSON);

    return hasToJson || hasToJSON;
}

/**
 * Check if a value is json serializable (has a jsonSerialize method).
 *
 * @param value - The value to check
 * @returns True if the value is json serializable
 *
 * @example
 *
 * isJsonSerializable({ jsonSerialize: () => ({ a: 1 }) }); -> true
 * isJsonSerializable("hello"); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function toJsonSerializable<T>(
    value: unknown,
): value is { jsonSerialize(): T } {
    return (
        isObject(value) &&
        !isNull(value) &&
        isFunction((value as { jsonSerialize: () => T }).jsonSerialize)
    );
}

/**
 * Convert a value to an array if it's already an array, otherwise return null.
 * Used internally for safe array conversion without coercion.
 *
 * @param {unknown} value - The value to convert.
 * @returns {unknown[] | null} The array if value is an array, null otherwise.
 * @example
 * Convert to array
 * toArray([1, 2, 3]); -> [1, 2, 3]
 * toArray("hello"); -> null
 * toArray({}); -> null
 */
/* @__NO_SIDE_EFFECTS__ */
export function castableToArray<T>(value: unknown): T[] | null {
    if (isArray(value)) return value as T[];
    return null;
}

/**
 * Helper function to normalize data to an array format.
 * Handles arrays only now.
 *
 * @param data - The data to normalize (array or other)
 * @returns An array representation of the data, or null if not accessible
 *
 * @example
 * normalizeToArray([1, 2, 3]); -> [1, 2, 3]
 * normalizeToArray('hello'); -> null
 */
/* @__NO_SIDE_EFFECTS__ */
export function normalizeToArray<T>(
    data: ReadonlyArray<T> | unknown,
): T[] | null {
    if (Array.isArray(data)) {
        return data.slice() as T[];
    }
    return null;
}

/**
 * Helper function to get normalized values from data.
 * Returns array values or empty array if data is not accessible.
 *
 * @param data - The data to get values from
 * @returns Array of values or empty array
 *
 * @example
 * getAccessibleValues([1, 2, 3]); -> [1, 2, 3]
 * getAccessibleValues('hello'); -> []
 */
/* @__NO_SIDE_EFFECTS__ */
export function getAccessibleValues<T>(data: ReadonlyArray<T> | unknown): T[] {
    const normalized = normalizeToArray<T>(data);
    return normalized || [];
}

/**
 * Unwrap an Enumerable/Arrayable-like operand the way Laravel's `getArrayableItems()` does:
 * call `all()`, else `toArray()`, else `toJSON()`, and repeat on the result.
 *
 * @param items - The operand to unwrap
 * @returns The first value in the chain that is not a class instance exposing one of those methods
 *
 * @example
 *
 * unwrapArrayable(collect([1, 2])); -> [1, 2]
 * unwrapArrayable({ all: 1 }); -> { all: 1 }
 */
/* @__NO_SIDE_EFFECTS__ */
export function unwrapArrayable(items: unknown): unknown {
    // A plain object models a PHP array, so an `all`, `toArray` or `toJSON` member is data, not an interface.
    if (isPlainObject(items) || !isObject(items)) {
        return items;
    }

    for (const method of ["all", "toArray", "toJSON"] as const) {
        if (isFunction(items[method])) {
            return unwrapArrayable((items[method] as () => unknown)());
        }
    }

    return items;
}

/**
 * Normalize a set-operation operand the way Laravel's
 * `EnumeratesValues::getArrayableItems()` does: nullish becomes an empty array,
 * an Enumerable/Arrayable-like class instance unwraps via `all()`/`toArray()`/`toJSON()`,
 * an iterable spreads, a plain object contributes its values whatever members it
 * has, anything else becomes a one-element array.
 *
 * @param items - The operand to normalize
 * @returns The operand's values, in iteration order; a missing index of a list gives none
 *
 * @example
 * arrayableValues({ x: 20 }); -> [20]
 * arrayableValues(collect([20])); -> [20]
 */
/* @__NO_SIDE_EFFECTS__ */
export function arrayableValues<T>(items: unknown): T[] {
    const unwrapped = unwrapArrayable(items);

    if (isNull(unwrapped) || isUndefined(unwrapped)) {
        return [];
    }

    if (isArray(unwrapped)) {
        return listItems(unwrapped.slice() as T[]);
    }

    if (isObject(unwrapped)) {
        // A Map stands for a PHP array, so keys PHP stores as one (1 and "1") give one value.
        if (isMap(unwrapped)) {
            return keyedEntries<T>(unwrapped).map(([, value]) => value);
        }

        if (isIterable(unwrapped)) {
            return [...(unwrapped as Iterable<T>)];
        }

        return Object.values(unwrapped) as T[];
    }

    return [unwrapped as T];
}

/**
 * Normalize a keyed operand the way Laravel's `getArrayableItems()` does:
 * nullish becomes `{}`, an Enumerable/Arrayable-like class instance unwraps via `all()`/`toArray()`/`toJSON()`,
 * a Map or other iterable becomes an object, a list becomes an index-keyed object, and a WeakMap or
 * WeakSet, whose entries can't be read, becomes `{}`. A Map's keys are cast as PHP casts an array key.
 * A plain object is returned as it is, whatever members it has.
 *
 * @param items - The operand to normalize
 * @returns The operand's entries as a plain object
 *
 * @example
 * arrayableItems(collect({ a: 1 })); -> { a: 1 }
 * arrayableItems(new Map([[1, "a"], ["1", "b"]])); -> { 1: "b" }
 */
/* @__NO_SIDE_EFFECTS__ */
export function arrayableItems(items: unknown): Record<string, unknown> {
    const unwrapped = unwrapArrayable(items);

    if (isNull(unwrapped) || isUndefined(unwrapped)) {
        return {};
    }

    if (isArray(unwrapped)) {
        return { ...unwrapped };
    }

    if (isObject(unwrapped)) {
        if (isMap(unwrapped)) {
            const out: Record<string, unknown> = {};

            for (const [key, value] of keyedEntries(unwrapped)) {
                defineKey(out, key, value);
            }

            return out;
        }

        if (isWeakMap(unwrapped) || isWeakSet(unwrapped)) {
            return {};
        }

        if (isIterable(unwrapped)) {
            return { ...[...(unwrapped as Iterable<unknown>)] };
        }

        return unwrapped;
    }

    return { 0: unwrapped };
}

/**
 * Cast a CSS-list value the way PHP casts it when pushed raw into
 * `implode()`/`Str::finish()`: `null` becomes `""`, a boolean becomes
 * `"1"`/`""`, an object with a text of its own gives its `objectText()`, and
 * everything else goes through `String()`.
 *
 * @param value - The CSS class or style fragment to cast.
 * @returns The string PHP would have interpolated.
 */
/* @__NO_SIDE_EFFECTS__ */
export function cssListItemToString(value: unknown): string {
    if (isNull(value) || isUndefined(value)) {
        return "";
    }

    if (isBoolean(value)) {
        return value ? "1" : "";
    }

    return hasOwnToString(value) ? objectText(value) : String(value);
}

/**
 * Read a number PHP passes to an int parameter, which drops a fraction as PHP's coercion does.
 *
 * @param value - The number passed where PHP declares an int
 * @param message - The TypeError message PHP gives for a number no int can hold
 * @returns The number without its fraction
 * @throws TypeError when the number is NAN, infinite or outside PHP's 64-bit int range
 *
 * @example
 * phpIntArgument(7.5, "array_pad(): Argument #2 ($length) must be of type int, float given"); -> 7
 * phpIntArgument(NaN, "array_pad(): Argument #2 ($length) must be of type int, float given"); -> throws TypeError
 */
/* @__NO_SIDE_EFFECTS__ */
export function phpIntArgument(value: number, message: string): number {
    // PHP_INT_MAX (2^63 - 1) rounds up to 2^63 as a double, so the upper bound is exclusive.
    if (!isFiniteNumber(value) || value < -(2 ** 63) || value >= 2 ** 63) {
        throw new TypeError(message);
    }

    return Math.trunc(value);
}

/**
 * Cast a number to an int as PHP's `(int)` cast does, as it also reads a comparator's answer and the operands of `%`.
 *
 * @param value - The number to cast
 * @returns The number without its fraction; past PHP's 64-bit int range its low 64 bits as PHP 8 keeps them, and 0 for
 * NAN or an infinity
 *
 * @example
 * phpIntCast(2.7); -> 2
 * phpIntCast(1e19); -> -8446744073709551616
 * phpIntCast(NaN); -> 0
 */
/* @__NO_SIDE_EFFECTS__ */
export function phpIntCast(value: number): number {
    if (!isFiniteNumber(value)) {
        return 0;
    }

    const truncated = Math.trunc(value);

    if (truncated >= -(2 ** 63) && truncated < 2 ** 63) {
        return truncated === 0 ? 0 : truncated;
    }

    // A double past 2^63 is a multiple of 2^11, so its low 64 bits fit a double exactly.
    return Number(BigInt.asIntN(64, BigInt(truncated)));
}

/**
 * Cast a value to a string as PHP's `(string)` cast does, as `implode()` casts each piece and `.` its operands.
 *
 * @param value - The value to cast
 * @returns "Array" for an array or what stands for one, objectText() for an object with a text of its own, else
 * toPhpKeyString()'s cast of a scalar: true to "1", false and null to "", a float to 14 digits
 * @throws Error `Object of class X could not be converted to string` for any other object and for a closure
 *
 * @example
 * phpStringCast([1, 2]); -> "Array"
 * phpStringCast(true); -> "1"
 * phpStringCast(() => 1); -> throws Error("Object of class Closure could not be converted to string")
 */
/* @__NO_SIDE_EFFECTS__ */
export function phpStringCast(value: unknown): string {
    // PHP prints an array as "Array", with a warning the port cannot raise.
    if (isPhpAccessible(value)) {
        return "Array";
    }

    if (hasOwnToString(value)) {
        return objectText(value);
    }

    if (isObject(value) || isFunction(value)) {
        throw new Error(
            `Object of class ${phpDebugType(value)} could not be converted to string`,
        );
    }

    return toPhpKeyString(value);
}

/**
 * Cast a value to its text as PHP's `(string)` cast does, except that a class becomes its source.
 *
 * @param value - The value to cast
 * @returns The source of a class, else what phpStringCast() gives
 * @throws Error `Object of class X could not be converted to string` for any other function or object without a text
 *
 * @example
 * castToText(class {}); -> "class {}"
 * castToText(true); -> "1"
 * castToText(() => 1); -> throws Error("Object of class Closure could not be converted to string")
 */
/* @__NO_SIDE_EFFECTS__ */
export function castToText(value: unknown): string {
    // Most values are text already, and some callers cast the same one for each item of a list.
    if (isString(value)) {
        return value;
    }

    // PHP writes a class's name, which a minifier changes here, so a class is its source text.
    return isClassConstructor(value) ? String(value) : phpStringCast(value);
}

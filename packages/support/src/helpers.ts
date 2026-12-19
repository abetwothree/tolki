import type { BlankNarrow, FilledNarrow } from "@tolki/types";
import {
    hasOwnToString,
    isArray,
    isCountable,
    isMap,
    isPlainObject,
    isSet,
    phpTrim,
} from "@tolki/utils";

/**
 * Determine if the given value is "blank".
 *
 * @param value - The value to test
 * @returns True for null, undefined, a whitespace-only string, an empty array, plain object, Map, Set or Countable,
 *   and a Stringable that trims to nothing
 *
 * @example
 * blank("  "); -> true
 * blank(0); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function blank<T>(value: T): value is T & BlankNarrow<T> {
    if (value === null || value === undefined) {
        return true;
    }

    if (typeof value === "string") {
        return phpTrim(value) === "";
    }

    if (
        typeof value === "number" ||
        typeof value === "bigint" ||
        typeof value === "boolean"
    ) {
        return false;
    }

    if (isArray(value)) {
        return value.length === 0;
    }

    if (isMap(value) || isSet(value)) {
        return value.size === 0;
    }

    if (isPlainObject(value)) {
        return Object.keys(value).length === 0;
    }

    if (isCountable(value)) {
        return value.count() === 0;
    }

    if (hasOwnToString(value)) {
        return phpTrim(String(value.toString())) === "";
    }

    return false;
}

/**
 * Determine if a value is "filled".
 *
 * @param value - The value to test
 * @returns True when the value is not blank
 *
 * @example
 * filled("a"); -> true
 * filled(""); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function filled<T>(value: T): value is T & FilledNarrow<T> {
    return !blank(value);
}

import { hasOwnToString, isIterable, objectText } from "@tolki/utils";

/**
 * Get the text of an object that a caller without types gives for a string, as PHP does for a string parameter.
 *
 * @param value - The value given for a string, or for a string or a list of them
 * @returns The text of an object that has one, such as a date; a list, a collection or any other value as it is
 *
 * @example
 * textOrSelf(new Date(2026, 0, 1)); -> "2026-01-01 00:00:00"
 * textOrSelf("a"); -> "a"
 * textOrSelf(["a"]); -> ["a"]
 */
/* @__NO_SIDE_EFFECTS__ */
export function textOrSelf<TValue>(
    value: TValue,
): Exclude<TValue, Date> | string {
    // A collection has a text too, but Laravel reads anything it can iterate as a list. A date has a text and is no
    // list, so it is never given back as it is.
    return hasOwnToString(value) && !isIterable(value)
        ? objectText(value)
        : (value as Exclude<TValue, Date>);
}

/**
 * Join values as texts, as PHP's implode() joins what append() and prepend() get.
 *
 * @param values - The values
 * @returns The texts of the values, one after the other
 *
 * @example
 * joinTexts(["a", 1]); -> "a1"
 */
/* @__NO_SIDE_EFFECTS__ */
export function joinTexts(values: readonly (string | number)[]): string {
    return values.map((value) => String(textOrSelf(value))).join("");
}

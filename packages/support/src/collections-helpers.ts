import { isFunction, isPhpFalsy, value as resolveValue } from "@tolki/utils";

export { value } from "@tolki/utils";

/**
 * Return a value if the given condition is true.
 *
 * @param condition - The condition, or a function that returns it
 * @param value - The value, or a function that receives the condition and returns it
 * @param defaultValue - The default, or a function that receives the condition and returns it
 * @returns The value when the condition is truthy by PHP's rules, otherwise the default
 *
 * @example
 * when(true, "Hello"); -> "Hello"
 * when("0", "a", "b"); -> "b"
 */
export function when<TValue, TDefault = null>(
    condition: true,
    value: TValue | ((condition: unknown) => TValue),
    defaultValue?: TDefault | ((condition: unknown) => TDefault),
): TValue;
export function when<TValue, TDefault = null>(
    condition: false | null | undefined | 0 | "",
    value: TValue | ((condition: unknown) => TValue),
    defaultValue?: TDefault | ((condition: unknown) => TDefault),
): TDefault;
export function when<TValue, TDefault = null>(
    condition: unknown,
    value: TValue | ((condition: unknown) => TValue),
    defaultValue?: TDefault | ((condition: unknown) => TDefault),
): TValue | TDefault;
/* @__NO_SIDE_EFFECTS__ */
export function when<TValue, TDefault = null>(
    condition: unknown,
    value: TValue | ((condition: unknown) => TValue),
    defaultValue?: TDefault | ((condition: unknown) => TDefault),
): TValue | TDefault {
    const resolved = isFunction(condition) ? condition() : condition;

    if (!isPhpFalsy(resolved)) {
        return resolveValue(value, resolved);
    }

    return resolveValue(defaultValue ?? null, resolved) as TDefault;
}

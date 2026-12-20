import type { PhpFalsy, ResolvedDefault } from "@tolki/types";
import { isFunction, isPhpFalsy, value as resolveValue } from "@tolki/utils";

export { value } from "@tolki/utils";

type Resolvable<T> = T | ((condition: unknown) => T);

// Unlike ResolvedDefault, a value keeps undefined: only the default goes through `?? null`.
type ResolvedValue<T> = T extends (...args: never[]) => infer R ? R : T;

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
export function when<TValue>(
    condition: true,
    value: Resolvable<TValue>,
): TValue;
export function when<TValue>(
    condition: PhpFalsy,
    value: Resolvable<TValue>,
): null;
export function when<TValue>(
    condition: unknown,
    value: Resolvable<TValue>,
): TValue | null;
export function when<TValue>(
    condition: true,
    value: Resolvable<TValue>,
    defaultValue: unknown,
): TValue;
export function when<TValue, TDefault>(
    condition: PhpFalsy,
    value: Resolvable<TValue>,
    defaultValue: (condition: unknown) => TDefault,
): TDefault;
export function when<TValue, TDefault>(
    condition: PhpFalsy,
    value: Resolvable<TValue>,
    defaultValue: TDefault,
): ResolvedDefault<TDefault>;
export function when<TValue, TDefault>(
    condition: unknown,
    value: Resolvable<TValue>,
    defaultValue: (condition: unknown) => TDefault,
): TValue | TDefault;
export function when<TValue, TDefault>(
    condition: unknown,
    value: Resolvable<TValue>,
    defaultValue: TDefault,
): TValue | ResolvedDefault<TDefault>;
// Fallbacks for a value typed as a union of a plain value and a callback, which no overload above can split.
export function when<TValue>(
    condition: unknown,
    value: TValue,
): ResolvedValue<TValue> | null;
export function when<TValue, TDefault>(
    condition: unknown,
    value: TValue,
    defaultValue: TDefault,
): ResolvedValue<TValue> | ResolvedDefault<TDefault>;
/* @__NO_SIDE_EFFECTS__ */
export function when<TValue, TDefault>(
    condition: unknown,
    value: Resolvable<TValue>,
    defaultValue?: Resolvable<TDefault>,
): TValue | TDefault | ResolvedDefault<TDefault> | null {
    const resolved = isFunction(condition) ? condition() : condition;

    if (!isPhpFalsy(resolved)) {
        return resolveValue(value, resolved);
    }

    return resolveValue(defaultValue ?? null, resolved) as
        | TDefault
        | ResolvedDefault<TDefault>;
}

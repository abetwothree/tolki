import type {
    BlankNarrow,
    ErrorClass,
    FilledNarrow,
    NullIfUndefined,
    PhpFalsyNarrow,
    PhpTruthyNarrow,
    TapProxy,
    ThrowIfException,
} from "@tolki/types";
import {
    hasOwnToString,
    isArray,
    isCountable,
    isFunction,
    isMap,
    isPhpFalsy,
    isPlainObject,
    isSet,
    phpTrim,
} from "@tolki/utils";

import { RuntimeException } from "./exceptions.js";
import { higherOrderTapProxy } from "./higher-order-tap-proxy.js";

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

/**
 * Provide access to optional objects.
 *
 * Only the callback form is ported: it runs when the value is not null or undefined.
 *
 * @param value - The value
 * @param callback - Receives the value when it is not null
 * @returns The callback's result, or null when the value is null or undefined
 *
 * @example
 * optional(10, (n) => n * 2); -> 20
 * optional(null, (n) => n * 2); -> null
 */
/* @__NO_SIDE_EFFECTS__ */
export function optional<TValue, TReturn>(
    value: TValue,
    callback: (value: NonNullable<TValue>) => TReturn,
): TReturn | null {
    if (value === null || value === undefined) {
        return null;
    }

    return callback(value);
}

/**
 * Call the given callback with the given value then return the value.
 *
 * @sideEffects callback
 * @param value - The value
 * @param callback - Called with the value; its result is ignored. Omit it to get a proxy
 * @returns The value, or a proxy that returns the value from each method call
 *
 * @example
 * tap({ id: 1 }, (o) => { o.id = 2; }); -> { id: 2 }
 * tap(counter).increment(); -> counter
 */
export function tap<TValue extends object>(
    value: TValue,
    callback?: null,
): TapProxy<TValue>;
export function tap<TValue>(
    value: TValue,
    callback: (value: TValue) => unknown,
): TValue;
export function tap<TValue>(
    value: TValue,
    callback: ((value: TValue) => unknown) | null | undefined,
): TValue | TapProxy<TValue>;
export function tap<TValue>(
    value: TValue,
    callback?: ((value: TValue) => unknown) | null,
): TValue | TapProxy<TValue> {
    if (callback === null || callback === undefined) {
        return higherOrderTapProxy(
            value as TValue & object,
        ) as TapProxy<TValue>;
    }

    callback(value);

    return value;
}

/**
 * Throw the given exception if the given condition is truthy.
 *
 * @sideEffects asserts
 * @param condition - The condition, read with PHP's truthiness
 * @param exception - An error, a message, an error class (constructed with the parameters), or a function
 *   (called with the parameters, its result read again). Defaults to a `RuntimeException`
 * @param parameters - Passed to the error class or function
 * @throws The resolved error when the condition is truthy
 *
 * @example
 * throwIf(user === null, "No user"); -> throws RuntimeException("No user") for a null user
 * throwIf(true, ValidationError, "bad"); -> throws new ValidationError("bad")
 */
export function throwIf<T>(
    condition: T,
    exception: ThrowIfException = RuntimeException,
    ...parameters: unknown[]
): asserts condition is T & PhpFalsyNarrow<T> {
    if (!isPhpFalsy(condition)) {
        throw resolveThrowable(exception, parameters);
    }
}

/**
 * Throw the given exception unless the given condition is truthy.
 *
 * @sideEffects asserts
 * @param condition - The condition, read with PHP's truthiness
 * @param exception - An error, a message, an error class (constructed with the parameters), or a function
 *   (called with the parameters, its result read again). Defaults to a `RuntimeException`
 * @param parameters - Passed to the error class or function
 * @throws The resolved error when the condition is falsy
 *
 * @example
 * throwUnless(user, "No user"); -> throws RuntimeException("No user") for a null user
 */
export function throwUnless<T>(
    condition: T,
    exception: ThrowIfException = RuntimeException,
    ...parameters: unknown[]
): asserts condition is T & PhpTruthyNarrow<T> {
    if (isPhpFalsy(condition)) {
        throw resolveThrowable(exception, parameters);
    }
}

// Only a class has an Error prototype; an arrow function has none, so it is called.
function resolveThrowable(
    exception: ThrowIfException,
    parameters: unknown[],
): Error {
    if (typeof exception === "function") {
        if (exception === Error || exception.prototype instanceof Error) {
            return new (exception as new (...parameters: unknown[]) => Error)(
                ...parameters,
            );
        }

        return resolveThrowable(
            (
                exception as (
                    ...parameters: unknown[]
                ) => Error | string | ErrorClass
            )(...parameters),
            parameters,
        );
    }

    return typeof exception === "string"
        ? new RuntimeException(exception)
        : exception;
}

/**
 * Transform the given value if it is present.
 *
 * @param value - The value
 * @param callback - Receives the value when it is filled
 * @param defaultValue - The default, or a function that receives the value, for a blank value
 * @returns The callback's result for a filled value, otherwise the default
 *
 * @example
 * transform(5, (v) => v * 2); -> 10
 * transform("", (v) => v, "baz"); -> "baz"
 */
export function transform<TValue, TReturn>(
    value: TValue,
    callback: (value: FilledNarrow<TValue>) => TReturn,
): TReturn | null;
export function transform<TValue, TReturn, TDefault>(
    value: TValue,
    callback: (value: FilledNarrow<TValue>) => TReturn,
    defaultValue: TDefault | ((value: TValue) => TDefault),
): TReturn | NullIfUndefined<TDefault>;
/* @__NO_SIDE_EFFECTS__ */
export function transform<TValue, TReturn, TDefault>(
    value: TValue,
    callback: (value: FilledNarrow<TValue>) => TReturn,
    defaultValue?: TDefault | ((value: TValue) => TDefault),
): TReturn | NullIfUndefined<TDefault> | null {
    if (filled(value)) {
        return callback(value);
    }

    if (isFunction(defaultValue)) {
        return (defaultValue as (value: TValue) => NullIfUndefined<TDefault>)(
            value,
        );
    }

    return (defaultValue ?? null) as NullIfUndefined<TDefault>;
}

/**
 * Return the given value, optionally passed through the given callback.
 *
 * @param value - The value
 * @param callback - Receives the value
 * @returns The callback's result, or the value when there is no callback
 *
 * @example
 * withValue(5); -> 5
 * withValue(5, (n) => n * 2); -> 10
 */
export function withValue<TValue>(value: TValue, callback?: null): TValue;
export function withValue<TValue, TReturn>(
    value: TValue,
    callback: (value: TValue) => TReturn,
): TReturn;
export function withValue<TValue, TReturn>(
    value: TValue,
    callback: ((value: TValue) => TReturn) | null | undefined,
): TValue | TReturn;
/* @__NO_SIDE_EFFECTS__ */
export function withValue<TValue, TReturn>(
    value: TValue,
    callback?: ((value: TValue) => TReturn) | null,
): TValue | TReturn {
    return callback === null || callback === undefined
        ? value
        : callback(value);
}

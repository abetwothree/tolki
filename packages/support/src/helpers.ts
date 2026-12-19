import type {
    BlankNarrow,
    DeferringDisplayableValue,
    ErrorClass,
    FilledNarrow,
    Htmlable,
    NullIfUndefined,
    PhpFalsyNarrow,
    PhpTruthyNarrow,
    TapProxy,
    ThrowIfException,
} from "@tolki/types";
import {
    escapeHtml,
    hasOwnToString,
    isArray,
    isCountable,
    isEnumCase,
    isFunction,
    isMap,
    isObject,
    isPhpFalsy,
    isPlainObject,
    isSet,
    phpStringCast,
    phpTrim,
} from "@tolki/utils";

import { RuntimeException } from "./exceptions.js";
import { higherOrderTapProxy } from "./higher-order-tap-proxy.js";
import { HTML_ENTITY_NAMES } from "./html-entities.js";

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
 * Get the class "basename" of the given object / class.
 *
 * @param value - An object (named by its constructor) or a class name
 * @returns The last segment after `\` or `/`, as PHP's `basename()` reads it
 *
 * @example
 * classBasename("Foo\\Bar\\Baz"); -> "Baz"
 * classBasename(new Counter()); -> "Counter"
 */
/* @__NO_SIDE_EFFECTS__ */
export function classBasename(value: string | object): string {
    const name = typeof value === "object" ? value.constructor.name : value;
    const path = String(name).replaceAll("\\", "/");
    let end = path.length;

    while (end > 0 && path[end - 1] === "/") {
        end--;
    }

    return path.slice(path.lastIndexOf("/", end - 1) + 1, end);
}

const ENTITY = /&(?:#[xX][0-9a-fA-F]+|#[0-9]+|[A-Za-z][A-Za-z0-9]*);/g;

// A numeric reference is kept up to U+10FFFF, a name only when HTML 4.01 defines it.
function isKnownEntity(entity: string): boolean {
    const body = entity.slice(1, -1);

    if (!body.startsWith("#")) {
        return HTML_ENTITY_NAMES.has(body);
    }

    const hex = body[1] === "x" || body[1] === "X";

    return Number.parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10) <= 0x10ffff;
}

function escapeKeepingEntities(value: string): string {
    let result = "";
    let last = 0;

    for (const match of value.matchAll(ENTITY)) {
        if (isKnownEntity(match[0])) {
            result += escapeHtml(value.slice(last, match.index)) + match[0];
            last = match.index + match[0].length;
        }
    }

    return result + escapeHtml(value.slice(last));
}

/**
 * Encode HTML special characters in a string.
 *
 * @param value - Text to escape, an Htmlable (returned as is), a deferring value, or an enum case (its value)
 * @param doubleEncode - Whether an existing entity is escaped again
 * @returns The escaped text; null and undefined give ""
 *
 * @example
 * e("<b>"); -> "&lt;b&gt;"
 * e("&amp;", false); -> "&amp;"
 */
/* @__NO_SIDE_EFFECTS__ */
export function e(
    value:
        | Htmlable
        | DeferringDisplayableValue
        | Record<"name" | "value", string | number>
        | string
        | number
        | null
        | undefined,
    doubleEncode = true,
): string {
    let resolved: unknown = value;

    if (hasMethod(resolved, "resolveDisplayableValue")) {
        resolved = resolved.resolveDisplayableValue();
    }

    if (hasMethod(resolved, "toHtml")) {
        return phpStringCast(resolved.toHtml() ?? "");
    }

    if (isEnumCase(resolved)) {
        resolved = resolved.value;
    }

    const text = phpStringCast(resolved ?? "");

    return doubleEncode ? escapeHtml(text) : escapeKeepingEntities(text);
}

function hasMethod<K extends string>(
    value: unknown,
    name: K,
): value is Record<K, () => unknown> {
    return isObject(value) && isFunction(value[name]);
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
 * Replace a given pattern with each value in the array sequentially.
 *
 * @param pattern - The pattern; every match is replaced, whatever its flags or lastIndex
 * @param replacements - The values, cast as PHP casts them; a match past the last one becomes ""
 * @param subject - The text to search
 * @returns The subject with each match replaced
 *
 * @example
 * pregReplaceArray(/:\w+/, ["8:30", "9:00"], ":start to :end"); -> "8:30 to 9:00"
 */
/* @__NO_SIDE_EFFECTS__ */
export function pregReplaceArray(
    pattern: RegExp,
    replacements: readonly unknown[],
    subject: string,
): string {
    const remaining = [...replacements];
    const flags = pattern.flags.includes("g")
        ? pattern.flags
        : `${pattern.flags}g`;

    return subject.replace(new RegExp(pattern.source, flags), () => {
        return remaining.length === 0 ? "" : phpStringCast(remaining.shift());
    });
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
 * Throw the given exception if the given condition is true.
 *
 * @sideEffects asserts
 * @param condition - The condition, read with PHP's truthiness
 * @param exception - An error, a message, an error class (constructed with the parameters), or a function
 *   (called with the parameters, once). Defaults to a `RuntimeException`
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
 * Throw the given exception unless the given condition is true.
 *
 * @sideEffects asserts
 * @param condition - The condition, read with PHP's truthiness
 * @param exception - An error, a message, an error class (constructed with the parameters), or a function
 *   (called with the parameters, once). Defaults to a `RuntimeException`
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

// An arrow function has no prototype and a plain function's is not an Error, so only a class is constructed.
function isErrorClass(value: unknown): value is ErrorClass {
    return (
        typeof value === "function" &&
        (value === Error || value.prototype instanceof Error)
    );
}

function resolveThrowable(
    exception: ThrowIfException,
    parameters: unknown[],
): Error {
    let resolved: unknown = exception;

    if (typeof resolved === "function" && !isErrorClass(resolved)) {
        resolved = resolved(...parameters);
    }

    if (isErrorClass(resolved)) {
        return new (resolved as new (...parameters: unknown[]) => Error)(
            ...parameters,
        );
    }

    return typeof resolved === "string"
        ? new RuntimeException(resolved)
        : (resolved as Error);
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

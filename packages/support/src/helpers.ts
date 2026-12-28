import type {
    BlankNarrow,
    DeferringDisplayableValue,
    ErrorClass,
    FilledNarrow,
    Htmlable,
    PhpFalsyNarrow,
    PhpTruthyNarrow,
    ResolvedDefault,
    TapProxy,
    ThrowIfException,
    ThrowIfFactory,
} from "@tolki/types";
import {
    castToText,
    countableCount,
    escapeHtml,
    hasOwnToString,
    isClassConstructor,
    isEnumCase,
    isFunction,
    isObject,
    isPhpFalsy,
    objectText,
    phpStringCast,
    phpTrim,
    standsForArray,
    value as resolveValue,
} from "@tolki/utils";

import { RuntimeException } from "./exceptions.js";
import { higherOrderTapProxy } from "./higher-order-tap-proxy.js";
import { HTML_ENTITY_NAMES } from "./html-entities.js";

// `const` reads a literal as readonly; this undoes it for arrays and object literals, never for a class instance.
// A member typed `readonly T[]` (not a tuple) came from a declared type, so a mutable parameter still refuses it.
type Writable<T> = T extends readonly unknown[] | Record<PropertyKey, unknown>
    ? { -readonly [K in keyof T]: WritableMember<T[K]> }
    : T;
type WritableMember<T> = T extends readonly unknown[]
    ? number extends T["length"]
        ? T
        : Writable<T>
    : Writable<T>;

/**
 * Determine if the given value is "blank".
 *
 * @param value - The value to test
 * @returns True for null, undefined, a string that PHP's trim() empties (not a non-breaking space), an empty array,
 *   plain object, Map, Set or Countable, and a Stringable that trims to nothing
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

    return standsForArray(value) ? isPhpFalsy(value) : isBlankObject(value);
}

/**
 * Determine if a value that is neither a scalar nor what stands for an array is "blank".
 *
 * @param value - The value to test
 * @returns True for a Countable of nothing, and for a Stringable that trims to nothing
 */
function isBlankObject(value: unknown): boolean {
    const counted = countableCount(value);

    if (counted !== undefined) {
        return counted === 0;
    }

    return hasOwnToString(value) && phpTrim(objectText(value)) === "";
}

/**
 * Get the class "basename" of the given object / class.
 *
 * @param value - An object (named by its constructor), a class (named by its name) or a class name
 * @returns The last segment after `\` or `/`, as PHP's `basename()` reads it
 *
 * @example
 * classBasename("Foo\\Bar\\Baz"); -> "Baz"
 * classBasename(new Counter()); -> "Counter"
 * classBasename(Counter); -> "Counter"
 */
/* @__NO_SIDE_EFFECTS__ */
export function classBasename(value: string | object): string {
    let name: string;

    if (typeof value === "function") {
        // A class can redefine `name` as a method or a number; only a string names it, as an anonymous class has "".
        const own: unknown = value.name;

        name = typeof own === "string" ? own : "";
    } else if (typeof value === "object") {
        // The prototype's constructor, never an own `constructor` key, which is data an object may hold.
        const constructorName: unknown = (
            Object.getPrototypeOf(value) as {
                constructor?: { name?: unknown };
            } | null
        )?.constructor?.name;

        name =
            typeof constructorName === "string" && constructorName !== ""
                ? constructorName
                : "Object";
    } else {
        name = String(value);
    }

    const path = name.replaceAll("\\", "/");
    let end = path.length;

    while (end > 0 && path[end - 1] === "/") {
        end--;
    }

    return path.slice(path.lastIndexOf("/", end - 1) + 1, end);
}

const ENTITY =
    /&(?:#[xX](?:0[xX])?[0-9a-fA-F]+|#[0-9]+|[A-Za-z][A-Za-z0-9]*);/g;

/**
 * Determine if `htmlspecialchars` leaves the given entity alone when it is not double encoding.
 *
 * @param entity - A reference such as `&amp;` or `&#x27;`
 * @returns True for a numeric reference up to U+10FFFF, or a name HTML 4.01 defines
 */
function isKnownEntity(entity: string): boolean {
    const body = entity.slice(1, -1);

    if (!body.startsWith("#")) {
        return HTML_ENTITY_NAMES.has(body);
    }

    const hex = body[1] === "x" || body[1] === "X";

    return Number.parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10) <= 0x10ffff;
}

/**
 * Escape HTML's special characters, leaving every known entity as it is.
 *
 * @param value - The text to escape
 * @returns The text with &, <, >, " and ' written as entities, except inside a known entity
 */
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
 * @param value - Text to escape, an Htmlable (returned as is), a deferring value, an enum case (its value) or a date
 * (its text)
 * @param doubleEncode - Whether an existing entity is escaped again
 * @returns The escaped text; null and undefined give ""
 * @throws TypeError When a second deferring value resolves to an Htmlable whose toHtml() returns null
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
        | { readonly name: string; readonly value: string | number }
        | Date
        | string
        | number
        | null
        | undefined,
    doubleEncode = true,
): string {
    // PHP resolves a deferring value in e() and again in EncodedHtmlString::encode.
    const first = resolveDeferred(value);

    if (hasMethod(first, "toHtml")) {
        return phpStringCast(first.toHtml());
    }

    const second = resolveDeferred(unwrapEnum(first));

    if (hasMethod(second, "toHtml")) {
        const html = second.toHtml();

        // EncodedHtmlString::encode returns toHtml() unguarded, so e()'s string return type rejects null.
        if (html === null || html === undefined) {
            throw new TypeError(
                "e(): Return value must be of type string, null returned",
            );
        }

        return phpStringCast(html);
    }

    const text = phpStringCast(unwrapEnum(second));

    return doubleEncode ? escapeHtml(text) : escapeKeepingEntities(text);
}

/**
 * Resolve a deferring value once.
 *
 * @param value - Any value
 * @returns What `resolveDisplayableValue()` answers, or the value itself when it has no such method
 */
function resolveDeferred(value: unknown): unknown {
    return hasMethod(value, "resolveDisplayableValue")
        ? value.resolveDisplayableValue()
        : value;
}

/**
 * Read an enum case as its value.
 *
 * @param value - Any value
 * @returns The case's `value`, or the value itself when it is not an enum case
 */
function unwrapEnum(value: unknown): unknown {
    return isEnumCase(value) ? value.value : value;
}

/**
 * Determine if a value is an object with the named method.
 *
 * @param value - Any value
 * @param name - The method's name
 * @returns True when the value is an object and `name` is a function on it
 */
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
 * After an empty match PCRE retries a non-empty match at the same place, while JavaScript moves on.
 *
 * @param pattern - The pattern; its flags are kept and `g` is added, so a sticky `y` pattern stops at the first gap
 * @param replacements - The values, cast as PHP casts them, a class as its source; a match past the last one becomes ""
 * @param subject - The text to search
 * @returns The subject with each match replaced
 * @throws Error `Object of class X could not be converted to string` for a function other than a class
 *   or an object without a text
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
    // filter() skips the holes of a sparse array, as PHP takes the values in order whatever their keys.
    const remaining = replacements.filter(() => true);
    let next = 0;
    const flags = pattern.flags.includes("g")
        ? pattern.flags
        : `${pattern.flags}g`;

    return subject.replace(new RegExp(pattern.source, flags), () => {
        return next < remaining.length ? castToText(remaining[next++]) : "";
    });
}

// The largest delay setTimeout honours; a longer one fires after about 1 ms.
const MAX_TIMER_DELAY = 2_147_483_647;

/**
 * Wait the given milliseconds, in timers short enough for setTimeout to honour.
 *
 * @param milliseconds - How long to wait; zero or less still waits one timer turn
 * @returns A promise that resolves once the whole wait has passed
 */
async function wait(milliseconds: number): Promise<void> {
    let remaining = Math.max(milliseconds, 0);

    do {
        const slice = Math.min(remaining, MAX_TIMER_DELAY);

        await new Promise((resolve) => setTimeout(resolve, slice));
        remaining -= slice;
    } while (remaining > 0);
}

/**
 * Retry an operation a given number of times.
 *
 * @sideEffects callback
 * @param times - How many attempts to make, or a list of waits whose length plus one is the attempt count
 * @param callback - Called with the attempt number, starting at 1; may return a promise
 * @param sleepMilliseconds - Milliseconds to wait between attempts, or a function of the attempt and error
 * @param when - Decides from the error whether to retry; omit it to retry every error
 * @returns A promise of the callback's first successful result
 * @throws The last error once the attempts are spent, or the first error `when` refuses
 * @throws RangeError When `times` is NaN, or finite and above `Number.MAX_SAFE_INTEGER`, which would never stop
 *   retrying
 * @throws RangeError When a wait is, or converts to, `Infinity` or NaN, as Laravel throws for `INF` and `NAN`
 *
 * @example
 * await retry(3, (attempt) => fetchUser(attempt), 100); -> the user, after up to 3 attempts
 * await retry([50, 100], () => ping()); -> waits 50 then 100 ms between 3 attempts
 */
export async function retry<TValue>(
    times: number | readonly number[],
    callback: (attempt: number) => TValue | PromiseLike<TValue>,
    sleepMilliseconds:
        | number
        | ((attempt: number, error: unknown) => number) = 0,
    when: ((error: unknown) => boolean) | null = null,
): Promise<Awaited<TValue>> {
    let backoff: readonly number[] = [];
    // PHP counts this down before each attempt and stops below 1, so a fractional count rounds down.
    let remaining: number;

    // Array.isArray, not isArray: only it keeps a readonly list's element type.
    if (Array.isArray(times)) {
        backoff = times;
        remaining = times.length + 1;
    } else {
        remaining = Number(times);

        if (Number.isNaN(remaining)) {
            throw new RangeError(
                "retry() needs a number of attempts, not NaN.",
            );
        }

        // Past 2 ** 53 subtracting one rounds back to the same number, so the countdown would never end.
        if (Number.isFinite(remaining) && remaining > Number.MAX_SAFE_INTEGER) {
            throw new RangeError(
                "retry() needs at most Number.MAX_SAFE_INTEGER attempts.",
            );
        }
    }

    for (let attempt = 1; ; attempt++) {
        remaining--;

        try {
            return await callback(attempt);
        } catch (error) {
            if (remaining < 1 || (when !== null && !when(error))) {
                throw error;
            }

            const duration = resolveValue<number, [number, unknown]>(
                backoff[attempt - 1] ?? sleepMilliseconds,
                attempt,
                error,
            );

            // A string or object wait compares as the number it converts to, which is what wait() reads.
            const milliseconds = Number(duration ?? 0);

            // Laravel's Sleep throws on an INF or NAN wait; here it would never settle or silently skip.
            if (milliseconds === Infinity || Number.isNaN(milliseconds)) {
                throw new RangeError(
                    `retry() needs a finite wait, not ${milliseconds}.`,
                    { cause: error },
                );
            }

            // A zero or negative wait skips the timer; PHP still sleeps 0 for a negative wait or a closure answering 0.
            // An endless count still yields once, or a callback that always throws would starve the event loop.
            if (milliseconds > 0 || remaining === Infinity) {
                await wait(milliseconds);
            }
        }
    }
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
 * Only a variable passed directly narrows: `throwIf(user)` narrows `user`, `throwIf(user === null)` narrows nothing.
 * To narrow a comparison, use `throwUnless(user !== null)`.
 *
 * @sideEffects asserts
 * @param condition - The condition, read with PHP's truthiness
 * @param exception - An error, a message, an error class (constructed with the parameters), or a function
 *   (called with the parameters, once). Defaults to a `RuntimeException`
 * @param parameters - Passed to the error class or function
 * @throws The resolved error when the condition is truthy in PHP's sense
 *
 * @example
 * throwIf(user, "Already signed in"); -> throws RuntimeException("Already signed in") for a truthy user
 * throwIf(true, ValidationError, "bad"); -> throws new ValidationError("bad")
 */
export function throwIf<T>(
    condition: T,
    // Every kind that takes no parameters, as TypeScript never splits a union such as `string | typeof RangeError`.
    exception?: ThrowIfException<[]>,
): asserts condition is T & PhpFalsyNarrow<T>;
// P comes from the exception and the arguments, so a literal-typed parameter stays checkable. The NoInfer fallbacks
// read P from the arguments alone, for an overloaded constructor and a function that answers a class: the `const` one
// keeps a literal's type, and the plain one takes a mutable array that Writable would turn away.
export function throwIf<T, P extends unknown[]>(
    condition: T,
    exception: ThrowIfFactory<P>,
    ...parameters: P
): asserts condition is T & PhpFalsyNarrow<T>;
export function throwIf<T, const P extends readonly unknown[]>(
    condition: T,
    exception: ThrowIfFactory<NoInfer<Writable<P>>>,
    ...parameters: P
): asserts condition is T & PhpFalsyNarrow<T>;
export function throwIf<T, P extends unknown[]>(
    condition: T,
    exception: ThrowIfFactory<NoInfer<P>>,
    ...parameters: P
): asserts condition is T & PhpFalsyNarrow<T>;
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
 * Only a variable passed directly narrows, and a boolean expression narrows its operands: `throwUnless(user)` narrows
 * `user`, and `throwUnless(user !== null)` narrows `user` to non-null.
 *
 * @sideEffects asserts
 * @param condition - The condition, read with PHP's truthiness
 * @param exception - An error, a message, an error class (constructed with the parameters), or a function
 *   (called with the parameters, once). Defaults to a `RuntimeException`
 * @param parameters - Passed to the error class or function
 * @throws The resolved error when the condition is falsy in PHP's sense
 *
 * @example
 * throwUnless(user, "No user"); -> throws RuntimeException("No user") for a null user
 * throwUnless(user !== null, "No user"); -> same, and `user` is no longer null afterwards
 */
export function throwUnless(
    condition: boolean,
    exception?: ThrowIfException<[]>,
): asserts condition;
// Ordered and typed as throwIf's overloads, for the same reasons.
export function throwUnless<P extends unknown[]>(
    condition: boolean,
    exception: ThrowIfFactory<P>,
    ...parameters: P
): asserts condition;
export function throwUnless<const P extends readonly unknown[]>(
    condition: boolean,
    exception: ThrowIfFactory<NoInfer<Writable<P>>>,
    ...parameters: P
): asserts condition;
export function throwUnless<P extends unknown[]>(
    condition: boolean,
    exception: ThrowIfFactory<NoInfer<P>>,
    ...parameters: P
): asserts condition;
export function throwUnless<T>(
    condition: T,
    exception?: ThrowIfException<[]>,
): asserts condition is T & PhpTruthyNarrow<T>;
export function throwUnless<T, P extends unknown[]>(
    condition: T,
    exception: ThrowIfFactory<P>,
    ...parameters: P
): asserts condition is T & PhpTruthyNarrow<T>;
export function throwUnless<T, const P extends readonly unknown[]>(
    condition: T,
    exception: ThrowIfFactory<NoInfer<Writable<P>>>,
    ...parameters: P
): asserts condition is T & PhpTruthyNarrow<T>;
export function throwUnless<T, P extends unknown[]>(
    condition: T,
    exception: ThrowIfFactory<NoInfer<P>>,
    ...parameters: P
): asserts condition is T & PhpTruthyNarrow<T>;
export function throwUnless<T>(
    condition: T,
    exception: ThrowIfException = RuntimeException,
    ...parameters: unknown[]
): asserts condition is T & PhpTruthyNarrow<T> {
    if (isPhpFalsy(condition)) {
        throw resolveThrowable(exception, parameters);
    }
}

/**
 * Tell whether a value is `Error`, a subclass of it, or any `class`, so it is constructed rather than called.
 *
 * @param value - The value to test
 * @returns True for `Error`, its subclasses and any `class`, one from another realm included; an arrow function
 *   and a plain function are not
 */
function isErrorClass(value: unknown): value is ErrorClass<unknown[]> {
    return (
        typeof value === "function" &&
        (value === Error ||
            value.prototype instanceof Error ||
            isClassConstructor(value))
    );
}

/**
 * Turn the exception argument of `throwIf` and `throwUnless` into the error to throw.
 *
 * @param exception - An error, a message, an error class, or a function returning one of them
 * @param parameters - Passed to the error class or function
 * @returns The error to throw
 */
function resolveThrowable(
    exception: ThrowIfException,
    parameters: unknown[],
): Error {
    let resolved: unknown = exception;

    if (typeof resolved === "function" && !isErrorClass(resolved)) {
        resolved = resolved(...parameters);
    }

    if (isErrorClass(resolved)) {
        return new resolved(...parameters);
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
    defaultValue: (value: TValue) => TDefault,
): TReturn | TDefault;
export function transform<TValue, TReturn, TDefault>(
    value: TValue,
    callback: (value: FilledNarrow<TValue>) => TReturn,
    defaultValue: TDefault,
): TReturn | ResolvedDefault<TDefault>;
/* @__NO_SIDE_EFFECTS__ */
export function transform<TValue, TReturn, TDefault>(
    value: TValue,
    callback: (value: FilledNarrow<TValue>) => TReturn,
    defaultValue?: TDefault | ((value: TValue) => TDefault),
): TReturn | TDefault | ResolvedDefault<TDefault> | null {
    if (filled(value)) {
        return callback(value);
    }

    return resolveValue(
        defaultValue ?? null,
        value,
    ) as ResolvedDefault<TDefault>;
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

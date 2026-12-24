import { swap, ucfirst, upper } from "@tolki/str";
import type { Replacements, StringableHandlers } from "@tolki/types";
import {
    castToText,
    hasOwnToString,
    isBoolean,
    isClassConstructor,
    isDate,
    isEnumCase,
    isNull,
    isObject,
    isPlainObject,
    isString,
    isUndefined,
    phpDebugType,
    phpStringCast,
    typeOf,
    useAsCallable,
} from "@tolki/utils";

/**
 * Cast a replacement as PHP's string functions would.
 *
 * @param value - The replacement
 * @returns The string PHP would print
 * @throws TypeError when PHP cannot cast the value
 */
function castReplacement(value: unknown): string {
    if (isNull(value) || isUndefined(value)) {
        return "";
    }

    if (isString(value)) {
        return value;
    }

    // typeOf() keeps NaN, which PHP prints as NAN, where isNumber() would leave it to throw.
    if (
        typeOf(value) === "number" ||
        isBoolean(value) ||
        isClassConstructor(value) ||
        hasOwnToString(value)
    ) {
        return castToText(value);
    }

    throw new TypeError(
        `mb_ucfirst(): Argument #1 ($string) must be of type string, ${phpDebugType(value)} given`,
    );
}

/**
 * Get the handler that formats an object: the one of its exact class, or that of `Date` for a `Date` from another frame.
 *
 * @param value - The object
 * @param handlers - Handlers keyed by the exact class of an object value
 * @returns The handler, or undefined when there is none
 */
function handlerFor(
    value: object,
    handlers?: StringableHandlers,
): ((value: never) => unknown) | undefined {
    const prototype = Object.getPrototypeOf(value);
    const handler = handlers?.get(prototype?.constructor);

    // A plain Date of another realm counts as one: its prototype inherits Object's, where a subclass's inherits Date's.
    if (!handler && isDate(value) && isPlainObject(prototype)) {
        return handlers?.get(Date);
    }

    return handler;
}

/**
 * Make the place-holder replacements on a line.
 *
 * @param line - The translation line
 * @param replace - The placeholder values, or tag callbacks keyed by tag name
 * @param handlers - Handlers keyed by the exact class of an object value
 * @returns The line with every placeholder replaced
 * @throws TypeError when a value is an array or an object with no string form
 *
 * @example
 *
 * makeReplacements("Hello :name", { name: "ann" }); -> "Hello ann"
 * makeReplacements(":Name :NAME", { name: "ann" }); -> "Ann ANN"
 * makeReplacements("<b>hi</b>", { b: (c) => `[${c}]` }); -> "[hi]"
 */
/* @__NO_SIDE_EFFECTS__ */
export function makeReplacements(
    line: string,
    replace: Replacements,
    handlers?: StringableHandlers,
): string {
    const entries = Object.entries(replace);

    if (entries.length === 0) {
        return line;
    }

    let result = phpStringCast(line);
    const shouldReplace: Record<string, string> = Object.create(null) as Record<
        string,
        string
    >;

    for (const [key, entry] of entries) {
        if (useAsCallable(entry)) {
            // PCRE's dot stops only at a newline, and a key is literal text.
            const escaped = key.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

            result = result.replace(
                new RegExp(`<${escaped}>([^\\n]*?)</${escaped}>`, "g"),
                (_match, children: string) => castToText(entry(children)),
            );

            continue;
        }

        let value: unknown = entry;

        if (isObject(value)) {
            const handler = handlerFor(value, handlers);

            if (handler) {
                value = handler(value as never);
            } else if (isEnumCase(value)) {
                value = value.value;
            }
        }

        const cast = castReplacement(value);

        shouldReplace[":" + ucfirst(key)] = ucfirst(cast);
        shouldReplace[":" + upper(key)] = upper(cast);
        shouldReplace[":" + key] = cast;
    }

    return swap(shouldReplace, result);
}

import type { PathKey } from "@tolki/types";

import { phpTypeName } from "./reflect.js";

/**
 * Convert a string to lower-case.
 */
/* @__NO_SIDE_EFFECTS__ */
export function toLower(value: string): string {
    return value.toLowerCase();
}

/**
 * Convert a string to upper-case.
 */
/* @__NO_SIDE_EFFECTS__ */
export function toUpper(value: string): string {
    return value.toUpperCase();
}

/**
 * Convert the first character of a string to lower-case.
 */
/* @__NO_SIDE_EFFECTS__ */
export function lowerFirst(value: string): string {
    const chars = [...value];

    if (chars.length === 0) {
        return value;
    }

    chars[0] = (chars[0] as string).toLowerCase();

    return chars.join("");
}

/**
 * Convert the first character of a string to upper-case.
 */
/* @__NO_SIDE_EFFECTS__ */
export function upperFirst(value: string): string {
    const chars = [...value];

    if (chars.length === 0) {
        return value;
    }

    chars[0] = (chars[0] as string).toUpperCase();

    return chars.join("");
}

/** The units of a surrogate pair and those above them. */
const HIGH_UNIT = /[\uD800-\uFFFF]/;

/**
 * Check if a text holds a UTF-16 unit from U+D800 up, as an emoji and a full-width letter do.
 *
 * JavaScript orders text by unit and PHP by byte. The two orders can differ only for two texts that both hold one.
 *
 * @param text - The text to check
 * @returns True when it holds one
 *
 * @example
 * hasHighUnit("abc"); -> false
 * hasHighUnit("\u{1F600}"); -> true
 */
/* @__NO_SIDE_EFFECTS__ */
export function hasHighUnit(text: string): boolean {
    return HIGH_UNIT.test(text);
}

/**
 * Build Arr::array()'s exact "must be an array" message, shared by every
 * push/array guard so arr, obj, and the path leaf-check agree on one string.
 *
 * @param value - The resolved value that failed the array check.
 * @param key - The key or path used in the error message.
 * @returns The formatted error message.
 */
/* @__NO_SIDE_EFFECTS__ */
export function arrayValueMessage(value: unknown, key: PathKey): string {
    return `Array value for key [${String(key)}] must be an array, ${phpTypeName(value)} found.`;
}

const SHELL_SAFE = /^[\w@%+=:,./-]+$/;

/**
 * Escape a value for safe interpolation into a shell command string.
 *
 * Uses POSIX single-quote wrapping: the only character that requires
 * escaping inside single quotes is the single quote itself.
 *
 * @param value - The raw string to escape.
 * @returns A shell-safe string.
 */
/* @__NO_SIDE_EFFECTS__ */
export function escapeShellArg(value: string): string {
    if (value === "") {
        return "''";
    }

    if (SHELL_SAFE.test(value)) {
        return value;
    }

    return "'" + value.replace(/'/g, "'\\''") + "'";
}

/**
 * Escape a value for safe interpolation into a cmd.exe command string, the shell Node's `exec` runs on Windows.
 *
 * `%` cannot be escaped on a cmd.exe command line, so a `%NAME%` in the value still expands.
 *
 * @param value - The raw string to escape.
 * @returns The value bare when every character is safe, else double-quoted by the MSVCRT argv rules.
 */
/* @__NO_SIDE_EFFECTS__ */
export function escapeWindowsShellArg(value: string): string {
    if (value === "") {
        return '""';
    }

    if (SHELL_SAFE.test(value)) {
        return value;
    }

    let escaped = "";
    let backslashes = 0;

    for (const char of value) {
        if (char === "\\") {
            backslashes++;

            continue;
        }

        escaped +=
            char === '"'
                ? `${"\\".repeat(backslashes * 2 + 1)}"`
                : `${"\\".repeat(backslashes)}${char}`;
        backslashes = 0;
    }

    return `"${escaped}${"\\".repeat(backslashes * 2)}"`;
}

const PHP_TRIM_CHARACTERS = " \t\n\r\0\x0B\f";

/**
 * Trim the characters PHP's `trim()` strips by default; `String.prototype.trim` strips more.
 *
 * @param value - The string to trim.
 * @returns The string without its leading and trailing space, `\t`, `\n`, `\r`, `\0`, `\v` and `\f` characters.
 */
/* @__NO_SIDE_EFFECTS__ */
export function phpTrim(value: string): string {
    let start = 0;
    let end = value.length;

    while (start < end && PHP_TRIM_CHARACTERS.includes(value.charAt(start))) {
        start++;
    }

    while (end > start && PHP_TRIM_CHARACTERS.includes(value.charAt(end - 1))) {
        end--;
    }

    return value.slice(start, end);
}

/**
 * Trim the leading characters PHP's `ltrim()` strips by default; `String.prototype.trimStart` strips more.
 *
 * @param value - The string to trim.
 * @returns The string without its leading space, `\t`, `\n`, `\r`, `\0`, `\v` and `\f` characters.
 */
/* @__NO_SIDE_EFFECTS__ */
export function phpLtrim(value: string): string {
    let start = 0;

    while (
        start < value.length &&
        PHP_TRIM_CHARACTERS.includes(value.charAt(start))
    ) {
        start++;
    }

    return value.slice(start);
}

/**
 * Trim the trailing characters PHP's `rtrim()` strips by default; `String.prototype.trimEnd` strips more.
 *
 * @param value - The string to trim.
 * @returns The string without its trailing space, `\t`, `\n`, `\r`, `\0`, `\v` and `\f` characters.
 */
/* @__NO_SIDE_EFFECTS__ */
export function phpRtrim(value: string): string {
    let end = value.length;

    while (end > 0 && PHP_TRIM_CHARACTERS.includes(value.charAt(end - 1))) {
        end--;
    }

    return value.slice(0, end);
}

// Matches a pair or a lone surrogate, so a callback keeps pairs. No lookbehind, so Safari before 16.4 still parses it.
const SURROGATE = /[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDFFF]/g;

/**
 * Escape HTML's special characters as Laravel's `e()` does by default, an existing entity included.
 *
 * @param value - The text to escape
 * @returns The text with &, <, >, " and ' written as entities, a lone surrogate replaced by U+FFFD
 *
 * @example
 *
 * escapeHtml(`<a href="x">'&'</a>`); -> "&lt;a href=&quot;x&quot;&gt;&#039;&amp;&#039;&lt;/a&gt;"
 */
/* @__NO_SIDE_EFFECTS__ */
export function escapeHtml(value: string): string {
    return value
        .replace(SURROGATE, (match) => (match.length === 2 ? match : "\uFFFD"))
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

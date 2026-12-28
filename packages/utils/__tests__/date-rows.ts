/**
 * The date of the probes that show how Laravel reads a Carbon date as text. This file matches neither Vitest include
 * pattern, so it is never collected as a test.
 */

import { Text } from "./text-rows.js";
import { transcript } from "./transcript.js";

/** The date that `carbonDate()` of the probes gives, in every zone. */
export const carbon = new Date("2026-01-01T00:00:00Z");

const written = transcript("Php/carbon-text");

/** Each zone of the probes, the end of the labels of its rows, and the text that the date has in it. */
export const dateZones = [
    { timezone: "UTC", suffix: "utc" },
    { timezone: "America/New_York", suffix: "new-york" },
].map((zone) => {
    // docs/php-parity/Php/carbon-text.json, "string-utc" and "string-new-york"
    return { ...zone, text: written.get(`string-${zone.suffix}`) as string };
});

/** Each kind of key that `Arr::get()`, `pull()` and `prepend()` throw for, and the error, which names its type. */
export const refusedKeys = [
    // docs/php-parity/Arr/date-as-text.json, "prepend-date-key-utc" and "prepend-date-key-new-york"
    { kind: "a date", key: carbon, type: "Date" },
    // docs/php-parity/Arr/date-as-text.json, "prepend-stringable-key"
    { kind: "an object with a text", key: new Text("k"), type: "Text" },
    // docs/php-parity/Arr/date-as-text.json, "prepend-object-key"
    {
        kind: "an object without a text",
        key: new (class Point {})(),
        type: "Point",
    },
    // docs/php-parity/Arr/date-as-text.json, "prepend-array-key"
    { kind: "a list", key: [1], type: "array" },
    { kind: "a plain object", key: {}, type: "array" },
    { kind: "a Map", key: new Map(), type: "array" },
    // docs/php-parity/Arr/date-as-text.json, "prepend-closure-key"
    { kind: "a function", key: () => "k", type: "Closure" },
].map(({ kind, key, type }) => {
    const error = new TypeError(
        `Cannot access offset of type ${type} on array`,
    );

    return { kind, key, error };
});

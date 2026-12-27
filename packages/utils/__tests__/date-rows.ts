/**
 * The date of the probes that show how Laravel reads a Carbon date as text. This file matches neither Vitest include
 * pattern, so it is never collected as a test.
 */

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

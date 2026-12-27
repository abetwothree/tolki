/** The key of the zone on globalThis, so that two installed copies of this package share one setting. */
const TIMEZONE_KEY = /* @__PURE__ */ Symbol.for("@tolki/timezone");

/** The text that the language has every Date write. The UTCDate of @date-fns/utc writes the day without its zero. */
const DATE_FORMAT =
    /^[A-Z][a-z]{2} [A-Z][a-z]{2} \d\d? -?\d{4,6} \d\d:\d\d:\d\d GMT[+-]\d{4}(?: \(.*\))?$/;

/** The formatter of the last zone that needed one, as to make one takes far longer than to use it. */
let zoned: { timezone: string; formatter: Intl.DateTimeFormat } | undefined;

/** The last text of each date that needed a formatter, as sort() and where() ask for the same one again and again. */
const zonedTexts = /* @__PURE__ */ new WeakMap<
    Date,
    { time: number; timezone: string; text: string }
>();

/**
 * Get the text that Laravel's Carbon gives a date, in the zone that is set, else in the user's.
 *
 * @param date - The date, of any realm
 * @returns The text, without the milliseconds, or "Invalid Date" for a date without a time
 *
 * @example
 * dateText(new Date(2026, 0, 1)); -> "2026-01-01 00:00:00"
 * dateText(new Date(NaN)); -> "Invalid Date"
 */
/* @__NO_SIDE_EFFECTS__ */
export function dateText(date: Date): string {
    const time = date.getTime();

    if (Number.isNaN(time)) {
        return "Invalid Date";
    }

    const timezone = chosenTimezone();

    if (timezone === null) {
        return writeDate(
            date.getFullYear(),
            date.getMonth() + 1,
            date.getDate(),
            date.getHours(),
            date.getMinutes(),
            date.getSeconds(),
        );
    }

    // Far faster than a formatter, for the zone that Laravel has by default.
    if (timezone === "UTC") {
        return writeDate(
            date.getUTCFullYear(),
            date.getUTCMonth() + 1,
            date.getUTCDate(),
            date.getUTCHours(),
            date.getUTCMinutes(),
            date.getUTCSeconds(),
        );
    }

    const known = zonedTexts.get(date);

    // The date can have another time by now, and another copy of this package can have set the zone.
    if (known?.time === time && known.timezone === timezone) {
        return known.text;
    }

    const text = zonedText(time, timezone);

    zonedTexts.set(date, { time, timezone, text });

    return text;
}

/**
 * Get the zone that `setDateTimezone()` set.
 *
 * @returns Its name, or null when none is set and dates are written in the user's zone
 *
 * @example
 * chosenTimezone(); -> null
 */
/* @__NO_SIDE_EFFECTS__ */
export function chosenTimezone(): string | null {
    const timezone: unknown = Reflect.get(globalThis, TIMEZONE_KEY);

    return typeof timezone === "string" ? timezone : null;
}

/**
 * Get the zone that dates are written in.
 *
 * @returns The zone that is set, by the name it was set with, else the user's
 *
 * @example
 * dateTimezone(); -> "Europe/Madrid"
 */
/* @__NO_SIDE_EFFECTS__ */
export function dateTimezone(): string {
    return (
        chosenTimezone() ?? new Intl.DateTimeFormat().resolvedOptions().timeZone
    );
}

/**
 * Set the zone that dates are written in, for every installed copy of this package.
 *
 * @sideEffects state - Sets the zone on globalThis.
 * @param timezone - A name such as "UTC", "America/New_York" or "+02:00", or null to go back to the user's zone
 * @throws Error `Unknown or bad timezone (Nope)` for a name that the runtime does not know, and keeps the zone
 *
 * @example
 * setDateTimezone("UTC");
 * setDateTimezone(null);
 */
export function setDateTimezone(timezone: string | null): void {
    // A caller without types can pass undefined, and what Intl makes of it would depend on the formatter kept above.
    if (timezone === null || timezone === undefined) {
        Reflect.deleteProperty(globalThis, TIMEZONE_KEY);

        return;
    }

    try {
        zoneFormatter(timezone);
    } catch (cause) {
        throw new Error(`Unknown or bad timezone (${timezone})`, { cause });
    }

    Reflect.set(globalThis, TIMEZONE_KEY, timezone);
}

/**
 * Get the text of an object that has one of its own, as `hasOwnToString()` tells.
 *
 * @param value - The object
 * @returns What its `toString()` gives, or `dateText()` for a date that writes itself in the format of every `Date`
 *
 * @example
 * objectText(new URL("https://a.test")); -> "https://a.test/"
 * objectText(new Date(2026, 0, 1)); -> "2026-01-01 00:00:00"
 */
/* @__NO_SIDE_EFFECTS__ */
export function objectText(value: { toString(): unknown }): string {
    // Nearly every date has this method, and one look at it is far faster than the tag below.
    if (value.toString === Date.prototype.toString) {
        return dateText(value as Date);
    }

    const text = String(value.toString());

    // Such a toString() only copies the language's own, as Svelte's SvelteDate has it, or writes another zone in its
    // format, as the TZDate of @date-fns/tz does. The date's getters read that zone, so dateText() writes it too.
    return hasDateTag(value) && DATE_FORMAT.test(text) ? dateText(value) : text;
}

/**
 * Check if an object is a `Date` of any realm by its tag, which needs no exception for any other object.
 *
 * @param value - The object
 * @returns True if it is, and false for one that sets its own `Symbol.toStringTag`
 */
function hasDateTag(value: object): value is Date {
    return (
        Object.prototype.toString.call(value) === "[object Date]" &&
        !(Symbol.toStringTag in value)
    );
}

/**
 * Get the text of a time in a zone that JavaScript has no getters for.
 *
 * @param time - The time of a date
 * @param timezone - The name of the zone
 * @returns The text
 */
function zonedText(time: number, timezone: string): string {
    const parts = Object.fromEntries(
        zoneFormatter(timezone)
            .formatToParts(time)
            .map(({ type, value }) => [type, value]),
    );
    const year = Number(parts["year"]);

    // Intl counts the years before 1 from 1 BC on, which is the year 0 of PHP.
    return writeDate(
        parts["era"] === "BC" ? 1 - year : year,
        Number(parts["month"]),
        Number(parts["day"]),
        Number(parts["hour"]),
        Number(parts["minute"]),
        Number(parts["second"]),
    );
}

/**
 * Get the formatter that reads the parts of a date in a zone.
 *
 * @param timezone - The name of the zone
 * @returns The formatter, which is kept until another zone needs one
 * @throws RangeError for a zone that the runtime does not know
 */
function zoneFormatter(timezone: string): Intl.DateTimeFormat {
    // Another copy of this package can have set the zone, so the kept one may be of the zone before.
    if (zoned?.timezone !== timezone) {
        zoned = {
            timezone,
            formatter: new Intl.DateTimeFormat("en", {
                timeZone: timezone,
                calendar: "gregory",
                numberingSystem: "latn",
                hourCycle: "h23",
                era: "short",
                year: "numeric",
                month: "numeric",
                day: "numeric",
                hour: "numeric",
                minute: "numeric",
                second: "numeric",
            }),
        };
    }

    return zoned.formatter;
}

/**
 * Write a date as PHP's format "Y-m-d H:i:s" does.
 *
 * @param year - The year, where 0 is the one before 1
 * @param month - The month, from 1
 * @param day - The day of the month
 * @param hour - The hour, from 0 to 23
 * @param minute - The minute
 * @param second - The second
 * @returns The text, whose year has four digits at least, after a minus when it is below 0
 */
function writeDate(
    year: number,
    month: number,
    day: number,
    hour: number,
    minute: number,
    second: number,
): string {
    const sign = year < 0 ? "-" : "";
    const digits = String(Math.abs(year)).padStart(4, "0");

    return `${sign}${digits}-${two(month)}-${two(day)} ${two(hour)}:${two(minute)}:${two(second)}`;
}

/**
 * Write a number with two digits at least.
 *
 * @param number - The number, from 0
 * @returns Its digits, after a 0 when it has one
 */
function two(number: number): string {
    return number < 10 ? `0${number}` : `${number}`;
}

import { runInNewContext } from "node:vm";

import * as Utils from "@tolki/utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { carbon, dateZones } from "./date-rows.js";
import { transcript } from "./transcript.js";

const recorded = transcript("Php/carbon-text");
const readBack = transcript("Str/date-as-text");
const setting = Symbol.for("@tolki/timezone");

/**
 * Write a time as the rows of toDate() do: a year has four digits at least, where toISOString() gives some six.
 *
 * @param time - The time
 * @returns The ISO text in UTC
 */
function isoText(time: number): string {
    return new Date(time).toISOString().replace(/^[+-]\d{6}/, (year) => {
        const digits = String(Math.abs(Number(year))).padStart(4, "0");

        return Number(year) < 0 ? `-${digits}` : digits;
    });
}

/** A date whose text is a number, as Carbon's is with the format "U". */
class UnixDate extends Date {
    override toString(): string {
        return String(this.getTime() / 1000);
    }
}

/**
 * Make a class of dates as Svelte makes its SvelteDate, which writes the methods that read a date anew.
 *
 * @param Original - The Date of a realm
 * @returns The class
 */
function copyOf(Original: DateConstructor): DateConstructor {
    class Copy extends Original {}

    for (const method of Object.getOwnPropertyNames(Original.prototype)) {
        if (/^(get|to|valueOf)/.test(method)) {
            const original = Reflect.get(Original.prototype, method) as (
                ...args: unknown[]
            ) => unknown;

            Reflect.set(
                Copy.prototype,
                method,
                function (this: Date, ...args: unknown[]) {
                    return original.apply(this, args);
                },
            );
        }
    }

    return Copy as unknown as DateConstructor;
}

/**
 * Make the date of the probes in a class with a zone of its own, as the classes of date-fns are.
 *
 * @param hours - The hours that the zone is ahead of UTC
 * @param write - Writes the text of the date, given a date whose UTC getters read the zone
 * @returns The date
 */
function dateAt(hours: number, write: (local: Date) => string): Date {
    const localOf = (date: Date) => {
        return new Date(date.getTime() + hours * 3_600_000);
    };

    class Zoned extends Date {
        override toString(): string {
            return write(localOf(this));
        }
    }

    for (const part of [
        "FullYear",
        "Month",
        "Date",
        "Hours",
        "Minutes",
        "Seconds",
    ]) {
        const read = Reflect.get(Date.prototype, `getUTC${part}`) as () => void;

        Reflect.set(Zoned.prototype, `get${part}`, function (this: Date) {
            return read.call(localOf(this));
        });
    }

    return new Zoned(carbon);
}

/** The start of a year in UTC, which Date.UTC() cannot give for the years 0 to 99. */
function startOfYear(year: number): Date {
    const date = new Date(0);

    date.setUTCFullYear(year);

    return date;
}

/** Dates whose years are written with a sign, with zeros before them, and with four digits, with five and with six. */
const datesOfAnyYear = [
    -12345, -1, 0, 1, 31, 50, 99, 100, 9999, 12345, 123456,
].map(startOfYear);

/** The time that the text of a date is read back as, as the rows of toDate() write it. */
function readBackText(date: Date): string {
    return isoText(Utils.dateTextTime(Utils.dateText(date)));
}

/** The text that a date's local getters spell. */
function localText(date: Date): string {
    const [month, day, hours, minutes, seconds] = [
        date.getMonth() + 1,
        date.getDate(),
        date.getHours(),
        date.getMinutes(),
        date.getSeconds(),
    ].map((part) => String(part).padStart(2, "0"));

    return `${date.getFullYear()}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

// The tests of a worker share the setting.
afterEach(() => Utils.setDateTimezone(null));

describe("dateText", () => {
    it.each(dateZones)(
        "gives the text of Carbon in $timezone",
        ({ timezone, suffix }) => {
            Utils.setDateTimezone(timezone);

            // docs/php-parity/Php/carbon-text.json, "string-utc" and "string-new-york"
            expect(Utils.dateText(carbon)).toBe(
                recorded.get(`string-${suffix}`),
            );
            // The same file, "string-microseconds-utc" and "string-microseconds-new-york"
            expect(Utils.dateText(new Date("2026-01-01T00:00:00.123Z"))).toBe(
                recorded.get(`string-microseconds-${suffix}`),
            );
        },
    );

    // docs/php-parity/Php/carbon-text.json, the row of each year
    it.each([
        ["string-year-minus-1", -1],
        ["string-year-0", 0],
        ["string-year-99", 99],
        ["string-year-12345", 12345],
    ])("writes the year of %s as Carbon does", (label, year) => {
        // JS-only for the last two: each name stands for the zone UTC, but only "UTC" is read with the UTC getters.
        for (const timezone of ["UTC", "utc", "+00:00"]) {
            Utils.setDateTimezone(timezone);

            expect(Utils.dateText(startOfYear(year))).toBe(recorded.get(label));
        }
    });

    it.each([
        ["UTC", "2026-07-15 03:04:05"],
        ["utc", "2026-07-15 03:04:05"],
        ["America/New_York", "2026-07-14 23:04:05"],
    ])("writes each part of a date in its place in %s", (timezone, text) => {
        Utils.setDateTimezone(timezone);

        // No two parts are equal, so none can stand for another one, whatever the machine's zone is.
        expect(Utils.dateText(new Date("2026-07-15T03:04:05Z"))).toBe(text);
    });

    it("gives a date that changed its new text", () => {
        const date = new Date(carbon);

        // Only a zone other than the user's and "UTC" keeps the text of a date.
        Utils.setDateTimezone("America/New_York");

        // docs/php-parity/Php/carbon-text.json, "string-new-york" and "string-repeated-hour-first"
        expect(Utils.dateText(date)).toBe(recorded.get("string-new-york"));

        date.setTime(Date.parse("2026-11-01T05:30:00Z"));

        expect(Utils.dateText(date)).toBe(
            recorded.get("string-repeated-hour-first"),
        );
    });

    it("gives a date its new text once another zone is set", () => {
        // docs/php-parity/Php/carbon-text.json, the row of each label
        for (const label of [
            "setTimezone-offset",
            "setTimezone-lower-new-york",
            "setTimezone-offset",
        ]) {
            const [timezone, text] = recorded.get(label) as [string, string];

            Utils.setDateTimezone(timezone);

            expect(Utils.dateText(carbon)).toBe(text);
        }
    });

    it("gives two times one text in the hour that a clock change repeats", () => {
        Utils.setDateTimezone("America/New_York");

        // docs/php-parity/Php/carbon-text.json, "string-repeated-hour-first" and "string-repeated-hour-second"
        expect(Utils.dateText(new Date("2026-11-01T05:30:00Z"))).toBe(
            recorded.get("string-repeated-hour-first"),
        );
        expect(Utils.dateText(new Date("2026-11-01T06:30:00Z"))).toBe(
            recorded.get("string-repeated-hour-second"),
        );
    });

    // docs/php-parity/Php/carbon-text.json, the row of each label
    it.each([
        ["setTimezone-lower-utc", "utc"],
        ["setTimezone-utc", "UTC"],
        ["setTimezone-offset", "+02:00"],
        ["setTimezone-lower-new-york", "america/new_york"],
    ])("reads the zone of %s", (label, timezone) => {
        const [, text] = recorded.get(label) as [string, string];

        Utils.setDateTimezone(timezone);

        expect(Utils.dateText(carbon)).toBe(text);
    });

    it("writes the minutes of a zone that is set and has a half hour", () => {
        Utils.setDateTimezone("Asia/Kolkata");

        // docs/php-parity/Php/carbon-text.json, "string-half-hour-zone"
        expect(Utils.dateText(carbon)).toBe("2026-01-01 05:30:00");
    });

    it("uses the user's zone until one is set", () => {
        // JS-only: PHP has no zone of a user, only the one that its configuration names.
        for (const month of ["01", "07"]) {
            const date = new Date(`2026-${month}-15T03:04:05Z`);
            const text = Utils.dateText(date);

            expect(text).toBe(localText(date));

            Utils.setDateTimezone(Utils.dateTimezone());

            expect(Utils.dateText(date)).toBe(text);

            Utils.setDateTimezone(null);
        }
    });

    it.each([null, "UTC", "America/New_York"])(
        "keeps the text of an invalid date in the zone %s",
        (timezone) => {
            Utils.setDateTimezone(timezone);

            // JS-only: Carbon has no invalid date.
            expect(Utils.dateText(new Date(NaN))).toBe("Invalid Date");
        },
    );

    it("reads a date of another realm", () => {
        const date = runInNewContext(
            "new Date('2026-01-01T00:00:00Z')",
        ) as Date;

        // JS-only: PHP has no realms, so the date comes from Node's vm.
        for (const { timezone, text } of dateZones) {
            Utils.setDateTimezone(timezone);

            expect(Utils.dateText(date)).toBe(text);
        }
    });
});

describe("dateTextTime", () => {
    // docs/php-parity/Str/date-as-text.json, the row of each label
    it.each([
        ["toDate-round-trip-utc", "UTC", "2026-01-01 00:00:00"],
        [
            "toDate-round-trip-new-york",
            "America/New_York",
            "2025-12-31 19:00:00",
        ],
        ["toDate-day", "America/New_York", "2026-01-01"],
        ["toDate-minutes", "America/New_York", "2026-01-01 10:30"],
        ["toDate-minutes-t", "America/New_York", "2026-01-01T10:30"],
        ["toDate-seconds", "America/New_York", "2026-07-01T10:30:15"],
        ["toDate-fraction", "America/New_York", "2026-01-01 10:30:15.123456"],
        ["toDate-midnight-24", "America/New_York", "2026-01-01 24:00:00"],
        ["toDate-no-such-day", "America/New_York", "2026-02-31"],
        ["toDate-no-such-day-time", "America/New_York", "2026-02-31 10:30:00"],
        ["toDate-year-99", "America/New_York", "0099-01-01 00:00:00"],
        ["toDate-year-minus-1", "America/New_York", "-0001-01-01 00:00:00"],
        ["toDate-year-minus-1-day", "Asia/Kolkata", "-0001-01-01"],
        ["toDate-year-minus-1-no-such-day", "UTC", "-0001-02-29 10:30"],
        [
            "toDate-year-minus-12345",
            "America/New_York",
            "-12345-01-01 00:00:00",
        ],
        ["toDate-year-plus-12345", "America/New_York", "+12345-01-01 00:00:00"],
        [
            "toDate-year-plus-012345",
            "America/New_York",
            "+012345-01-01 00:00:00",
        ],
        ["toDate-own-zone-utc", "America/New_York", "2026-01-01T00:00:00Z"],
        [
            "toDate-own-zone-offset",
            "America/New_York",
            "2026-01-01 00:00:00+02:00",
        ],
        ["toDate-half-hour-zone", "Asia/Kolkata", "2026-01-01 05:30:00"],
        [
            "toDate-repeated-hour-new-york",
            "America/New_York",
            "2026-11-01 01:30:00",
        ],
        ["toDate-repeated-hour-berlin", "Europe/Berlin", "2026-10-25 02:30:00"],
        [
            "toDate-repeated-hour-lord-howe",
            "Australia/Lord_Howe",
            "2026-04-05 01:45:00",
        ],
        [
            "toDate-skipped-hour-new-york",
            "America/New_York",
            "2026-03-08 02:30:00",
        ],
        [
            "toDate-after-skipped-hour-new-york",
            "America/New_York",
            "2026-03-08 03:30:00",
        ],
        ["toDate-skipped-hour-berlin", "Europe/Berlin", "2026-03-29 02:30:00"],
        [
            "toDate-skipped-hour-lord-howe",
            "Australia/Lord_Howe",
            "2026-10-04 02:15:00",
        ],
    ])("reads the text of %s in the zone %s", (label, timezone, text) => {
        Utils.setDateTimezone(timezone);

        expect(isoText(Utils.dateTextTime(text))).toBe(readBack.get(label));
    });

    it.each([null, "UTC", "Asia/Kolkata", "America/New_York"])(
        "reads the text of a date back to its second in any year, in the zone %s",
        (timezone) => {
            Utils.setDateTimezone(timezone);

            // docs/php-parity/Str/date-as-text.json, "toDate-year-12345"
            // JS-only: PHP refuses the year 12345 without a sign, though it writes it so.
            expect(datesOfAnyYear.map(readBackText)).toEqual(
                datesOfAnyYear.map((date) => isoText(date.getTime())),
            );
        },
    );

    describe("without a zone set, on a machine in New York", () => {
        const { timeZone } = new Intl.DateTimeFormat().resolvedOptions();

        // The machines of CI are in UTC, where a text read in the wrong zone gives the same time.
        beforeEach(() => vi.stubEnv("TZ", "America/New_York"));

        afterEach(() => {
            // Node on Windows keeps the last zone when TZ goes, so the machine's own is set before that.
            vi.stubEnv("TZ", timeZone);
            vi.unstubAllEnvs();
        });

        it.each([
            ["2026-07-15 03:04:05", "2026-07-15T07:04:05.000Z"],
            ["2026-07-15", "2026-07-15T00:00:00.000Z"],
            ["0099-07-15 03:04:05", "0099-07-15T08:00:07.000Z"],
            ["0099-07-15", "0099-07-15T00:00:00.000Z"],
            ["-0001-01-01 00:00:00", "-0001-01-01T04:56:02.000Z"],
            ["-0001-01-01", "-0001-01-01T00:00:00.000Z"],
            ["12345-07-15 03:04:05", "12345-07-15T07:04:05.000Z"],
            ["12345-07-15", "12345-07-15T00:00:00.000Z"],
        ])(
            "reads '%s' in the zone of the machine, or a day in UTC",
            (text, iso) => {
                // JS-only: PHP always has a zone.
                expect(isoText(Utils.dateTextTime(text))).toBe(iso);
            },
        );

        it("reads the text of a date back to its second in any year", () => {
            // JS-only: PHP always has a zone.
            expect(datesOfAnyYear.map(readBackText)).toEqual(
                datesOfAnyYear.map((date) => isoText(date.getTime())),
            );
        });
    });

    it("reads a day before the year 0 as Date.parse() reads a day until a zone is set", () => {
        // JS-only: a day alone is in UTC, as "2026-01-01" is.
        expect(Utils.dateTextTime("-0001-01-01")).toBe(
            Date.parse("-000001-01-01"),
        );
    });

    it.each([
        ["America/New_York", "+275760-09-13 00:00:00"],
        ["Asia/Kolkata", "-271821-04-20 00:00:00"],
    ])(
        "gives NaN for a text past the last date in the zone %s",
        (timezone, text) => {
            Utils.setDateTimezone(timezone);

            // JS-only: PHP has no last date, where these have none left for the hours of their zone.
            expect(Utils.dateTextTime(text)).toBe(NaN);
        },
    );

    it.each([
        "2026-07-15 03:04:05",
        "2026-07-15 03:04",
        "2026-07-15T03:04:05.678",
        "2026-07-15",
        "2026-02-31",
        "2026-07-15T03:04:05Z",
        "July 15, 2026",
    ])("reads '%s' as Date.parse() does until a zone is set", (text) => {
        // JS-only: PHP always has a zone, where JavaScript reads a text in the user's, or a day alone in UTC.
        expect(Utils.dateTextTime(text)).toBe(Date.parse(text));
    });

    it("leaves a text of another format to Date.parse()", () => {
        Utils.setDateTimezone("Asia/Kolkata");

        // JS-only: Laravel reads each of these in its zone too.
        for (const text of [
            "July 15, 2026",
            "2026-07",
            "2026-7-15 03:04",
            "Wed 2026-07-15 03:04",
        ]) {
            expect(Utils.dateTextTime(text)).toBe(Date.parse(text));
        }
    });

    it.each([null, "UTC", "America/New_York"])(
        "gives NaN for a text without a time in the zone %s",
        (timezone) => {
            Utils.setDateTimezone(timezone);

            // JS-only: Laravel throws for each of these.
            for (const text of [
                "not a date",
                "2026-13-01",
                "2026-01-01 25:00",
            ]) {
                expect(Utils.dateTextTime(text)).toBe(NaN);
            }
        },
    );
});

describe("chosenTimezone", () => {
    it("gives the zone that is set, or null when none is", () => {
        // JS-only: PHP has no zone of a user, so one is always set there.
        expect(Utils.chosenTimezone()).toBe(null);

        Utils.setDateTimezone("+02:00");

        expect(Utils.chosenTimezone()).toBe("+02:00");

        Utils.setDateTimezone(null);

        expect(Utils.chosenTimezone()).toBe(null);
    });

    it.each([[5], [null], [{}], [["UTC"]]])(
        "gives null for %j under the global key",
        (value) => {
            // JS-only: any script can write to globalThis.
            Reflect.set(globalThis, setting, value);

            expect(Utils.chosenTimezone()).toBe(null);
        },
    );
});

describe("dateTimezone", () => {
    it("gives the user's zone until one is set", () => {
        // JS-only: PHP has no zone of a user, only the one that its configuration names.
        expect(Utils.dateTimezone()).toBe(
            new Intl.DateTimeFormat().resolvedOptions().timeZone,
        );
    });

    it("gives the zone that is set, by the name it was set with", () => {
        const [name] = recorded.get("setTimezone-lower-new-york") as [string];

        Utils.setDateTimezone("america/new_york");

        // docs/php-parity/Php/carbon-text.json, "setTimezone-lower-new-york"
        expect(Utils.dateTimezone()).toBe(name);
    });

    it.each([[5], [null], [{}], [["UTC"]]])(
        "takes %j under the global key for no setting",
        (value) => {
            const zone = Utils.dateTimezone();

            // JS-only: any script can write to globalThis.
            Reflect.set(globalThis, setting, value);

            expect(Utils.dateTimezone()).toBe(zone);
            expect(Utils.dateText(carbon)).toBe(localText(carbon));
        },
    );
});

describe("setDateTimezone", () => {
    it("goes back to the user's zone with null", () => {
        const zone = Utils.dateTimezone();

        Utils.setDateTimezone("+02:00");
        Utils.setDateTimezone(null);

        // JS-only: PHP has no zone of a user to go back to.
        expect(Utils.dateTimezone()).toBe(zone);
        expect(Utils.dateText(carbon)).toBe(localText(carbon));
        expect(setting in globalThis).toBe(false);
    });

    it.each([null, "America/New_York"])(
        "takes undefined for null after the zone %s",
        (timezone) => {
            Utils.setDateTimezone(timezone);
            Reflect.apply(Utils.setDateTimezone, undefined, [undefined]);

            // JS-only: PHP throws for null, and has no zone of a user to go back to.
            expect(Utils.chosenTimezone()).toBe(null);
            expect(setting in globalThis).toBe(false);
        },
    );

    it.each(["Nope", ""])(
        "refuses the unknown zone '%s' and keeps the one before it",
        (timezone) => {
            Utils.setDateTimezone("America/New_York");

            // docs/php-parity/Php/carbon-text.json, "setTimezone-unknown" and "setTimezone-empty"
            expect(() => Utils.setDateTimezone(timezone)).toThrow(
                new Error(`Unknown or bad timezone (${timezone})`),
            );
            expect(Utils.dateTimezone()).toBe("America/New_York");
            expect(Utils.dateText(carbon)).toBe("2025-12-31 19:00:00");
        },
    );

    it.each([
        ["number", 5],
        ["boolean", true],
        ["object", ["Asia/Tokyo"]],
        ["object", new String("Asia/Tokyo")],
        ["object", Object.create(null) as unknown],
        ["symbol", Symbol("Asia/Tokyo")],
    ])(
        "refuses a zone of the type %s and keeps the one before it",
        (type, timezone) => {
            Utils.setDateTimezone("America/New_York");

            // JS-only: Carbon takes a number, and an object by its text, which Intl would take too without a way back.
            expect(() =>
                Reflect.apply(Utils.setDateTimezone, undefined, [timezone]),
            ).toThrow(new Error(`Unknown or bad timezone (${type})`));
            expect(Utils.dateTimezone()).toBe("America/New_York");
            expect(Utils.dateText(carbon)).toBe("2025-12-31 19:00:00");
        },
    );

    it("makes no formatter for UTC, and keeps the one of another zone", () => {
        const made = vi.spyOn(Intl, "DateTimeFormat");

        try {
            // JS-only: PHP has no formatter, which takes far longer to make than to use. No other test names Chatham.
            for (const timezone of ["Pacific/Chatham", "UTC"]) {
                Utils.setDateTimezone(timezone);
                Utils.dateText(new Date(carbon));
                Utils.dateTextTime("2026-01-01 00:00:00");
            }

            Utils.setDateTimezone("Pacific/Chatham");

            expect(made).toHaveBeenCalledTimes(1);
        } finally {
            made.mockRestore();
        }
    });

    it("names the error of Intl as the cause", () => {
        let failure: unknown;

        try {
            Utils.setDateTimezone("Nope");
        } catch (error) {
            failure = error;
        }

        // JS-only: PHP has no Intl.
        expect((failure as Error).cause).toBeInstanceOf(RangeError);
    });

    it("sets the zone of every installed copy of this package", async () => {
        vi.resetModules();

        const copy = await import("@tolki/utils");

        // JS-only: npm can install two copies of a package, where PHP has one class of a name.
        expect(copy.dateText).not.toBe(Utils.dateText);

        Utils.setDateTimezone("America/New_York");

        expect(copy.dateTimezone()).toBe("America/New_York");
        expect(copy.dateText(carbon)).toBe("2025-12-31 19:00:00");

        copy.setDateTimezone("+02:00");

        expect(Utils.dateText(carbon)).toBe("2026-01-01 02:00:00");
    });
});

describe("objectText", () => {
    it.each(dateZones)(
        "gives a date the text of Carbon in $timezone",
        ({ timezone, text }) => {
            // JS-only for the tag: PHP has no Symbol.toStringTag for a class to set.
            class Stamp extends Date {
                readonly [Symbol.toStringTag] = "Stamp";
            }

            Utils.setDateTimezone(timezone);

            // docs/php-parity/Php/carbon-text.json, "string-utc" and "string-new-york"
            expect(Utils.objectText(carbon)).toBe(text);
            expect(Utils.objectText(new Stamp(carbon))).toBe(text);
        },
    );

    it("gives a date of another realm the same text", () => {
        const [date, stamp] = runInNewContext(`[
            new Date("2026-01-01T00:00:00Z"),
            new (class Stamp extends Date {})("2026-01-01T00:00:00Z"),
        ]`) as [Date, Date];

        Utils.setDateTimezone("UTC");

        // JS-only: PHP has no realms, so the dates come from Node's vm.
        expect(Utils.objectText(date)).toBe("2026-01-01 00:00:00");
        expect(Utils.objectText(stamp)).toBe("2026-01-01 00:00:00");
    });

    it("gives a class that only copies the methods of Date the same text", () => {
        // JS-only: PHP has no class that writes the methods of its parent anew. Its text is still that of every Date.
        const copies = [
            copyOf(Date),
            copyOf(runInNewContext("Date") as DateConstructor),
        ];

        for (const { timezone, text } of dateZones) {
            Utils.setDateTimezone(timezone);

            for (const Copy of copies) {
                expect(Utils.objectText(new Copy(carbon.getTime()))).toBe(text);
            }
        }

        expect(copies.map((Copy) => Utils.objectText(new Copy(NaN)))).toEqual([
            "Invalid Date",
            "Invalid Date",
        ]);
    });

    it("reads each date that a copied toString() can write", () => {
        const Copy = copyOf(Date);

        Utils.setDateTimezone("UTC");

        // JS-only for the first and the last time that a Date can have. docs/php-parity/Php/carbon-text.json has the
        // third, "string-year-minus-1".
        expect(Utils.objectText(new Copy(-8.64e15))).toBe(
            "-271821-04-20 00:00:00",
        );
        expect(Utils.objectText(new Copy(8.64e15))).toBe(
            "275760-09-13 00:00:00",
        );
        expect(Utils.objectText(new Copy(startOfYear(-1)))).toBe(
            recorded.get("string-year-minus-1"),
        );
    });

    it("gives a date with a zone of its own its time there until a zone is set", () => {
        // JS-only: made as the TZDate of @date-fns/tz, as a Date itself has no zone where a Carbon has one.
        const date = dateAt(-5, (local) => {
            const [day, number, month, year, time] = local
                .toUTCString()
                .replace(",", "")
                .split(" ");

            return `${day} ${month} ${number} ${year} ${time} GMT-0500 (Eastern Standard Time)`;
        });

        expect(date.toString()).toBe(
            "Wed Dec 31 2025 19:00:00 GMT-0500 (Eastern Standard Time)",
        );
        expect(Utils.objectText(date)).toBe(recorded.get("string-new-york"));

        for (const { timezone, text } of dateZones) {
            Utils.setDateTimezone(timezone);

            expect(Utils.objectText(date)).toBe(text);
        }
    });

    it("gives a date in a zone of its own with a half hour the minutes there", () => {
        const date = dateAt(5.5, () => {
            return "Thu Jan 01 2026 05:30:00 GMT+0530 (India Standard Time)";
        });

        // JS-only: a Date itself has no zone, so only the zone of its class is the same on every machine.
        expect(Utils.objectText(date)).toBe("2026-01-01 05:30:00");
    });

    it("gives a date that writes its day without a zero the text of Carbon", () => {
        // JS-only: made as the UTCDate of @date-fns/utc, which writes no zero where the language does.
        const date = dateAt(0, () => {
            return "Thu Jan 1 2026 00:00:00 GMT+0000 (Coordinated Universal Time)";
        });

        expect(Utils.objectText(date)).toBe(recorded.get("string-utc"));

        for (const { timezone, text } of dateZones) {
            Utils.setDateTimezone(timezone);

            expect(Utils.objectText(date)).toBe(text);
        }
    });

    it("knows the format of a Date without the name of a zone", () => {
        const text = "Thu Jan 01 2026 00:00:00 GMT+0000";

        Utils.setDateTimezone("UTC");

        // JS-only: the language lets a runtime leave the name out.
        expect(Utils.objectText(dateAt(0, () => text))).toBe(
            recorded.get("string-utc"),
        );
    });

    it.each([
        "2026-01-01T00:00:00.000Z",
        "Thu, 01 Jan 2026 00:00:00 GMT",
        "Thu Jan 01 2026",
        "Thu Jan 01 2026 00:00:00 GMT+0000 (UTC), a holiday",
        "On Thu Jan 01 2026 00:00:00 GMT+0000 (UTC)",
    ])("keeps '%s', which is no text of every Date", (text) => {
        Utils.setDateTimezone("UTC");

        // JS-only: Carbon changes its text with a format, not with a method.
        expect(Utils.objectText(dateAt(0, () => text))).toBe(text);
    });

    it("keeps the text of a class of dates with a toString() of its own", () => {
        const [stamp, labelled] = runInNewContext(`[
            new (class extends Date { toString() { return "stamp"; } })(0),
            Object.assign(new Date(0), { toString: () => "label" }),
        ]`) as [Date, Date];

        // JS-only: Carbon changes its text with a format, not with a method.
        expect(Utils.objectText(new UnixDate(5000))).toBe("5");
        expect(Utils.objectText(stamp)).toBe("stamp");
        expect(Utils.objectText(labelled)).toBe("label");
    });

    it("gives any other object the text of its toString()", () => {
        class Label {
            readonly [Symbol.toStringTag] = "Date";

            constructor(private readonly text: unknown) {}

            toString(): unknown {
                return this.text;
            }
        }

        // docs/php-parity/Collection/implode.json, "C32-H-implode-object-pieces"
        expect(Utils.objectText(new Label("S:T"))).toBe("S:T");
        // JS-only: PHP's __toString() gives a string, and PHP has no RegExp, no realms and no Symbol.toStringTag.
        expect(Utils.objectText(new Label(5))).toBe("5");
        expect(Utils.objectText(/a/)).toBe("/a/");
        expect(
            Utils.objectText(
                runInNewContext(`new (class {
                    get [Symbol.toStringTag]() { return "Date"; }
                    toString() { return "a"; }
                })()`) as object,
            ),
        ).toBe("a");
        expect(
            Utils.objectText(
                Object.assign(Object.create(null) as object, {
                    toString: () => "b",
                }),
            ),
        ).toBe("b");
    });

    it.each([undefined, "Date"])(
        "keeps the format of a Date in an object that is none, with the tag %s",
        (tag) => {
            class Moment {
                toString(): string {
                    return "Thu Jan 01 2026 00:00:00 GMT+0000";
                }
            }

            if (tag) {
                Reflect.set(Moment.prototype, Symbol.toStringTag, tag);
            }

            // JS-only: such an object has no getters of a Date to read, and Carbon is a date.
            expect(Utils.objectText(new Moment())).toBe(
                "Thu Jan 01 2026 00:00:00 GMT+0000",
            );
        },
    );

    it("never reads the tag of an object that sets one", () => {
        const value = {
            get [Symbol.toStringTag](): string {
                throw new Error("read");
            },
            toString: () => "a",
        };

        // JS-only: PHP has no Symbol.toStringTag, so nothing of an object is read but its __toString().
        expect(Utils.objectText(value)).toBe("a");
    });

    it("throws what a toString() throws, as PHP passes on an exception", () => {
        // JS-only: a Proxy has no time to read, where PHP has no Proxy.
        expect(() => Utils.objectText(new Proxy(new Date(0), {}))).toThrow(
            TypeError,
        );
    });
});

describe("the zone that is set", () => {
    const text = "2026-01-01 00:00:00";
    const isNew = () => {
        const test = Utils.newValueTest(false);

        return [carbon, text].map((value) => test(value));
    };

    // JS-only: PHP keeps the zone in each date, where a JavaScript date has none, so one setting serves all.
    it.each<[string, () => unknown, utc: unknown, newYork: unknown]>([
        ["looseEqual", () => Utils.looseEqual(carbon, text), true, false],
        ["compareValues", () => Utils.compareValues(carbon, text), 0, -1],
        ["phpValueMatch", () => Utils.phpValueMatch(carbon, text), true, false],
        [
            "phpValueMatcher",
            () => Utils.phpValueMatcher([carbon])(text),
            true,
            false,
        ],
        [
            "phpUniqueIndexes",
            () => Utils.phpUniqueIndexes([carbon, text]),
            [0],
            [0, 1],
        ],
        [
            "phpSortBy",
            () => Utils.phpSortBy([1, 2], [text, carbon]),
            [1, 2],
            [2, 1],
        ],
        ["newValueTest", isNew, [true, false], [true, true]],
        [
            "phpItemKey",
            () => Utils.phpItemKey(carbon),
            text,
            "2025-12-31 19:00:00",
        ],
    ])("changes the next answer of %s()", (_name, call, utc, newYork) => {
        for (const [timezone, answer] of [
            ["UTC", utc],
            ["America/New_York", newYork],
            ["UTC", utc],
        ] as const) {
            Utils.setDateTimezone(timezone);

            expect(call()).toEqual(answer);
        }
    });
});

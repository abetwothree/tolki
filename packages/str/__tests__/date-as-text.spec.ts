import * as Str from "@tolki/str";
import { setDateTimezone } from "@tolki/utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { carbon, dateZones } from "../../utils/__tests__/date-rows.js";

const text = "2026-01-01 00:00:00";

// The types take a string, where a caller without types may hand over a date.
const apply = (
    method: (...args: never[]) => unknown,
    ...args: unknown[]
): unknown => Reflect.apply(method, undefined, args);

/** Call a method of Str.of(value) that the types keep a date from, and read its text. */
const fluent = (value: string, method: keyof Str.Stringable, arg: unknown) => {
    const stringable = Str.of(value);

    return String(
        Reflect.apply(stringable[method] as () => unknown, stringable, [arg]),
    );
};

beforeEach(() => setDateTimezone("UTC"));
afterEach(() => setDateTimezone(null));

describe("of", () => {
    it.each(dateZones)(
        "takes the text a date has in $timezone",
        ({ timezone, text }) => {
            setDateTimezone(timezone);

            // docs/php-parity/Str/date-as-text.json, "of-utc" and "of-new-york"
            expect(String(apply(Str.of, carbon))).toBe(text);
        },
    );

    it("keeps the text it took when the zone changes", () => {
        const stringable = apply(Str.of, carbon) as Str.Stringable;

        setDateTimezone("America/New_York");

        // docs/php-parity/Str/date-as-text.json, "of-utc" and "upper-utc"
        expect(stringable.toString()).toBe(text);
        expect(stringable.upper().toString()).toBe(text);
    });
});

describe("str", () => {
    it("takes the text of a date", () => {
        // docs/php-parity/Helpers/date-as-text.json, "str-utc"
        expect(String(apply(Str.str, carbon))).toBe(text);
    });
});

describe("contains", () => {
    it("finds the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "contains-utc"
        expect(apply(Str.contains, text, [carbon])).toBe(true);
        expect(apply(Str.contains, text, carbon)).toBe(true);
        expect(apply(Str.contains, "2027", [carbon])).toBe(false);
    });

    it("finds the text of a date, whatever the case", () => {
        expect(apply(Str.contains, text, [carbon], true)).toBe(true);
    });
});

describe("startsWith", () => {
    it("finds the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "startsWith-utc"
        expect(apply(Str.startsWith, text, carbon)).toBe(true);
        expect(apply(Str.startsWith, "2027", carbon)).toBe(false);
    });
});

describe("is", () => {
    it("matches the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "is-utc"
        expect(apply(Str.is, carbon, text)).toBe(true);
        expect(apply(Str.is, [carbon], text)).toBe(true);
        expect(apply(Str.is, carbon, "2027")).toBe(false);
    });
});

describe("replace", () => {
    it.each(dateZones)(
        "writes the text a date has in $timezone",
        ({ timezone, text }) => {
            setDateTimezone(timezone);

            // docs/php-parity/Str/date-as-text.json, "replace-utc" and "replace-new-york"
            expect(apply(Str.replace, "x", carbon, "a x")).toBe(`a ${text}`);
        },
    );

    it("writes the text of a date in a list", () => {
        // docs/php-parity/Str/replace-items.json, "replace-replacement-items": PHP casts each item to its text
        expect(apply(Str.replace, ["x"], [carbon], "a x")).toBe(`a ${text}`);
    });

    it("searches for the text of a date", () => {
        // docs/php-parity/Str/replace-items.json, "replace-search-items": PHP casts each item to its text
        expect(apply(Str.replace, carbon, "now", `at ${text}`)).toBe("at now");
    });

    it("reads a date as the subject by its text", () => {
        // docs/php-parity/Str/replace-items.json, "replace-items": an object with a text gives it
        expect(apply(Str.replace, "-", "/", carbon)).toBe(
            "2026/01/01 00:00:00",
        );
        expect(apply(Str.replace, "-", "/", [carbon])).toEqual([
            "2026/01/01 00:00:00",
        ]);
    });
});

describe("remove", () => {
    it("reads a date as the subject by its text", () => {
        // docs/php-parity/Str/remove.json, "remove-stringable-subjects": an object with a text gives it
        expect(apply(Str.remove, "-", carbon)).toBe("20260101 00:00:00");
    });
});

describe("replaceArray", () => {
    it("writes the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "replaceArray-utc"
        expect(apply(Str.replaceArray, "?", [carbon], "a ?")).toBe(`a ${text}`);
    });
});

describe("replaceMatches", () => {
    it("writes the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "replaceMatches-utc"
        expect(apply(Str.replaceMatches, "/x/", carbon, "a x")).toBe(
            `a ${text}`,
        );
    });

    it("writes the text of the date a callback gives", () => {
        // docs/php-parity/Str/date-as-text.json, "replaceMatches-callback-utc"
        expect(apply(Str.replaceMatches, "/x/", () => carbon, "a x")).toBe(
            `a ${text}`,
        );
    });

    it("reads a date as the subject by its text", () => {
        // docs/php-parity/Str/replaceMatches.json, "subject-items-of-other-types": an object with a text gives it
        expect(apply(Str.replaceMatches, "/-/", "/", carbon)).toBe(
            "2026/01/01 00:00:00",
        );
    });
});

describe("swap", () => {
    it("writes the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "swap-utc"
        expect(apply(Str.swap, { x: carbon }, "a x")).toBe(`a ${text}`);
    });
});

describe("replaceFirst", () => {
    it("writes the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "replaceFirst-utc"
        expect(apply(Str.replaceFirst, "x", carbon, "a x x")).toBe(
            `a ${text} x`,
        );
    });
});

describe("replaceLast", () => {
    it("writes the text of a date, as replaceFirst() does", () => {
        expect(apply(Str.replaceLast, "x", carbon, "a x x")).toBe(
            `a x ${text}`,
        );
    });
});

describe("finish", () => {
    it("ends with the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "finish-utc"
        expect(apply(Str.finish, "a", carbon)).toBe(`a${text}`);
    });
});

describe("toStringOr", () => {
    it("gives the text of a date", () => {
        // JS-only: toStringOr() is private in Laravel, whose (string) cast it stands for.
        expect(Str.toStringOr(carbon, "none")).toBe(text);
    });
});

describe("Stringable", () => {
    it("appends and prepends the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "of-append-utc"
        expect(fluent("a ", "append", carbon)).toBe(`a ${text}`);
        expect(fluent(" a", "prepend", carbon)).toBe(`${text} a`);
    });

    it("is not exactly a date, whose text it holds", () => {
        // docs/php-parity/Str/date-as-text.json, "of-exactly-utc"
        expect(fluent(text, "exactly", carbon)).toBe("false");
    });

    it("replaces with the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "of-replace-utc"
        const stringable = Str.of("x");

        expect(
            String(
                Reflect.apply(stringable.replace, stringable, ["x", carbon]),
            ),
        ).toBe(text);
    });

    it("takes the text of the date that a pipe callback gives", () => {
        // docs/php-parity/Str/date-as-text.json, "of-utc", as pipe() makes a Stringable of the answer
        expect(
            Str.of("a")
                .pipe(() => carbon)
                .toString(),
        ).toBe(text);
    });
});

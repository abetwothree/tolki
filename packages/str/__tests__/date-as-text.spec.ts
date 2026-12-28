import * as Str from "@tolki/str";
import { setDateTimezone } from "@tolki/utils";
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    expectTypeOf,
    it,
    vi,
} from "vitest";

import { carbon, dateZones } from "../../utils/__tests__/date-rows.js";
import { Text } from "../../utils/__tests__/text-rows.js";
import { transcript } from "../../utils/__tests__/transcript.js";

const recorded = transcript("Str/date-as-text");
const text = "2026-01-01 00:00:00";
const twice = `at ${text} or ${text} on`;

// The types of these functions take a string, where a caller without types may hand over a date.
const apply = (
    method: (...args: never[]) => unknown,
    ...args: unknown[]
): unknown => Reflect.apply(method, undefined, args);

/** Call a method of Str.of(value) with arguments that its types refuse, and read its text. */
const fluent = (
    value: string,
    method: keyof Str.Stringable,
    ...args: unknown[]
) => {
    const stringable = Str.of(value);

    return String(
        Reflect.apply(stringable[method] as () => unknown, stringable, args),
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
            expect(Str.of(carbon).toString()).toBe(text);
        },
    );

    it("keeps the text it took when the zone changes", () => {
        const stringable = Str.of(carbon);

        setDateTimezone("America/New_York");

        // docs/php-parity/Str/date-as-text.json, "of-utc" and "upper-utc"
        expect(stringable.toString()).toBe(text);
        expect(stringable.upper().toString()).toBe(text);
    });

    it("is typed to take a date, and no other object", () => {
        type Value = string | Date | undefined;

        expectTypeOf(Str.of).parameter(0).toEqualTypeOf<Value>();
        expectTypeOf(Str.str).parameter(0).toEqualTypeOf<Value>();
        expectTypeOf(Str.Stringable).constructorParameters.toEqualTypeOf<
            [value?: Value]
        >();
        // The control: a method that takes a string takes no date.
        expectTypeOf(Str.upper).parameter(0).not.toEqualTypeOf<Value>();
    });
});

describe("str", () => {
    it("takes the text of a date", () => {
        // docs/php-parity/Helpers/date-as-text.json, "str-utc"
        expect(Str.str(carbon).toString()).toBe(text);
    });
});

describe("contains", () => {
    it("finds the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "contains-utc"
        expect(apply(Str.contains, text, [carbon])).toBe(true);
        expect(apply(Str.contains, "2027", [carbon])).toBe(false);
    });

    it("finds the text of a date outside a list", () => {
        // JS-only: Laravel loops over (array) $date, the fields of the object, so even contains("abc", $date) is true.
        expect(apply(Str.contains, text, carbon)).toBe(true);
        expect(apply(Str.contains, "abc", carbon)).toBe(false);
    });

    it("finds the text of a date, whatever the case", () => {
        // docs/php-parity/Str/date-as-text.json, "contains-ignoreCase"
        expect(apply(Str.contains, text, [carbon], true)).toBe(true);
    });
});

describe("startsWith", () => {
    it("finds the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "startsWith-utc"
        expect(apply(Str.startsWith, text, carbon)).toBe(true);
        expect(apply(Str.startsWith, "2027", carbon)).toBe(false);
    });

    it("reads a date as the haystack by its text", () => {
        // docs/php-parity/Str/date-as-text.json, "startsWith-haystack"
        expect(apply(Str.startsWith, carbon, "2026-01-01")).toBe(true);
        expect(apply(Str.startsWith, carbon, carbon)).toBe(true);
    });
});

describe("doesntStartWith", () => {
    it("reads a date as the haystack by its text", () => {
        // docs/php-parity/Str/date-as-text.json, "doesntStartWith"
        expect(apply(Str.doesntStartWith, carbon, "2026-01-01")).toBe(false);
    });
});

describe("endsWith", () => {
    it("finds the text of a date in a list", () => {
        // docs/php-parity/Str/date-as-text.json, "endsWith-list"
        expect(apply(Str.endsWith, `at ${text}`, [carbon])).toBe(true);
        expect(apply(Str.endsWith, "2027", [carbon])).toBe(false);
    });

    it("finds the text of a date outside a list", () => {
        // JS-only: Laravel loops over (array) $date, the fields of the object, and throws for the first list in them.
        expect(apply(Str.endsWith, `at ${text}`, carbon)).toBe(true);
    });

    it("reads a date as the haystack by its text", () => {
        // docs/php-parity/Str/date-as-text.json, "endsWith-haystack"
        expect(apply(Str.endsWith, carbon, "01 00:00:00")).toBe(true);
    });
});

describe("doesntEndWith", () => {
    it("reads a date by its text", () => {
        // docs/php-parity/Str/date-as-text.json, "doesntEndWith-list"
        expect(apply(Str.doesntEndWith, `at ${text}`, [carbon])).toBe(false);
    });
});

describe("after", () => {
    it("searches for the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "after"
        expect(apply(Str.after, twice, carbon)).toBe(` or ${text} on`);
    });
});

describe("afterLast", () => {
    it("searches for the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "afterLast"
        expect(apply(Str.afterLast, twice, carbon)).toBe(" on");
    });
});

describe("before", () => {
    it("searches for the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "before"
        expect(apply(Str.before, twice, carbon)).toBe("at ");
    });
});

describe("beforeLast", () => {
    it("searches for the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "beforeLast"
        expect(apply(Str.beforeLast, twice, carbon)).toBe(`at ${text} or `);
    });
});

describe("between", () => {
    it("searches for the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "between"
        expect(apply(Str.between, twice, carbon, "on")).toBe(` or ${text} `);
        expect(apply(Str.between, twice, "at", carbon)).toBe(` ${text} or `);
    });
});

describe("betweenFirst", () => {
    it("searches for the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "betweenFirst"
        expect(apply(Str.betweenFirst, twice, carbon, "on")).toBe(
            ` or ${text} `,
        );
        expect(apply(Str.betweenFirst, twice, "at", carbon)).toBe(" ");
    });
});

describe("chopStart", () => {
    it("removes the text of a date in a list", () => {
        // docs/php-parity/Str/date-as-text.json, "chopStart-list"
        expect(apply(Str.chopStart, `${text} on`, [carbon])).toBe(" on");
    });

    it("removes the text of a date outside a list", () => {
        // JS-only: Laravel loops over (array) $date, the fields of the object, so it removes nothing here.
        expect(apply(Str.chopStart, `${text} on`, carbon)).toBe(" on");
    });
});

describe("chopEnd", () => {
    it("removes the text of a date in a list", () => {
        // docs/php-parity/Str/date-as-text.json, "chopEnd-list"
        expect(apply(Str.chopEnd, `at ${text}`, [carbon])).toBe("at ");
    });

    it("removes the text of a date outside a list", () => {
        // JS-only: Laravel loops over (array) $date, the fields of the object, so it gives "" here.
        expect(apply(Str.chopEnd, `at ${text}`, carbon)).toBe("at ");
    });
});

describe("excerpt", () => {
    it("reads a date as the text by its own", () => {
        // docs/php-parity/Str/date-as-text.json, "excerpt-text"
        expect(apply(Str.excerpt, carbon, "01-01", { radius: 2 })).toBe(
            "...6-01-01 0...",
        );
    });

    it("searches for the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "excerpt-phrase"
        expect(apply(Str.excerpt, twice, carbon, { radius: 2 })).toBe(
            `...t ${text} o...`,
        );
    });

    it("writes the text of a date where it cut", () => {
        // docs/php-parity/Str/date-as-text.json, "excerpt-omission"
        expect(
            apply(Str.excerpt, "a long text here", "text", {
                radius: 2,
                omission: carbon,
            }),
        ).toBe(`${text}g text h${text}`);
    });
});

describe("deduplicate", () => {
    it("reads a date by its text, and one in a list too", () => {
        // docs/php-parity/Str/date-as-text.json, "deduplicate"
        expect(apply(Str.deduplicate, `${text}00`, carbon)).toBe(text);
        expect(apply(Str.deduplicate, `${text}00--`, [carbon, "-"])).toBe(
            `${text}-`,
        );
    });
});

describe("wrap", () => {
    it("writes the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "wrap"
        expect(apply(Str.wrap, carbon, "<", ">")).toBe(`<${text}>`);
        expect(apply(Str.wrap, "a", carbon)).toBe(`${text}a${text}`);
        expect(apply(Str.wrap, "a", "<", carbon)).toBe(`<a${text}`);
    });
});

describe("unwrap", () => {
    it("reads a date as the value by its text", () => {
        // docs/php-parity/Str/date-as-text.json, "unwrap-value"
        expect(apply(Str.unwrap, carbon, "2026", "00")).toBe("-01-01 00:00:");
    });

    it("takes only the end from the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "unwrap-value-end-only"
        expect(apply(Str.unwrap, carbon, "x", "00")).toBe("2026-01-01 00:00:");
    });

    it("gives a date it takes nothing from as it is", () => {
        // docs/php-parity/Str/date-as-text.json, "unwrap-value-unchanged"
        expect(apply(Str.unwrap, carbon, "x")).toBe(carbon);
    });

    it("removes the text of a date", () => {
        // JS-only: Laravel's endsWith() throws for a date outside a list.
        expect(apply(Str.unwrap, `${text}a${text}`, carbon)).toBe("a");
        expect(apply(Str.unwrap, `xa${text}`, "x", carbon)).toBe("a");
    });
});

describe("mask", () => {
    it("repeats the first character of the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "mask"
        expect(apply(Str.mask, "abcdef", carbon, 2)).toBe("ab2222");
    });
});

describe("padBoth", () => {
    it("pads with the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "padBoth"
        expect(apply(Str.padBoth, "a", 5, carbon)).toBe("20a20");
    });
});

describe("padLeft", () => {
    it("pads with the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "padLeft"
        expect(apply(Str.padLeft, "a", 5, carbon)).toBe("2026a");
    });
});

describe("padRight", () => {
    it("pads with the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "padRight"
        expect(apply(Str.padRight, "a", 5, carbon)).toBe("a2026");
    });
});

describe("position", () => {
    it("finds the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "position"
        expect(apply(Str.position, twice, carbon)).toBe(3);
        expect(apply(Str.position, twice, carbon, 4)).toBe(26);
        expect(apply(Str.position, "2027", carbon)).toBe(false);
    });
});

describe("isMatch", () => {
    it("reads a date as the value by its text", () => {
        // docs/php-parity/Str/date-as-text.json, "isMatch-value"
        expect(apply(Str.isMatch, "/^2026-01/", carbon)).toBe(true);
    });

    it("reads a date as the pattern by its text", () => {
        // JS-only: PHP gives false for a pattern without delimiters, which a pattern here may leave out.
        expect(apply(Str.isMatch, carbon, twice)).toBe(true);
        expect(apply(Str.isMatch, ["/x/", carbon], twice)).toBe(true);
    });

    it("reads a Stringable as the pattern by its text", () => {
        // docs/php-parity/Str/date-as-text.json, "isMatch-stringable-pattern"
        const pattern = Str.of("/BAR/i");

        expect(apply(Str.isMatch, pattern, "foo bar")).toBe(true);
        expect(apply(Str.isMatch, ["/x/", pattern], "foo bar")).toBe(true);
    });

    it("keeps the flags of a RegExp", () => {
        // JS-only: PHP has no object for a pattern.
        expect(apply(Str.isMatch, /BAR/i, "foo bar")).toBe(true);
        expect(apply(Str.isMatch, /BAR/, "foo bar")).toBe(false);
        expect(apply(Str.isMatch, [/x/, /BAR/i], "foo bar")).toBe(true);
    });
});

describe("match", () => {
    it("reads a date as the subject by its text", () => {
        // docs/php-parity/Str/date-as-text.json, "match-subject"
        expect(apply(Str.match, "/^\\d+/", carbon)).toBe("2026");
    });

    it("reads a date as the pattern by its text", () => {
        // JS-only: PHP gives "" for a pattern without delimiters, which a pattern here may leave out.
        expect(apply(Str.match, carbon, twice)).toBe(text);
    });
});

describe("matchAll", () => {
    it("reads a date as the subject by its text", () => {
        // docs/php-parity/Str/date-as-text.json, "matchAll-subject"
        expect(apply(Str.matchAll, "/\\d+/", carbon)).toEqual([
            "2026",
            "01",
            "01",
            "00",
            "00",
            "00",
        ]);
    });

    it("reads a date as the pattern by its text", () => {
        // JS-only: PHP gives nothing for a pattern without delimiters, which a pattern here may leave out.
        expect(apply(Str.matchAll, carbon, twice)).toEqual([text, text]);
    });
});

describe("limit", () => {
    it("ends with the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "limit"
        expect(apply(Str.limit, "abc", 1, carbon)).toBe(`a${text}`);
        expect(apply(Str.limit, "ab cd ef", 4, carbon, true)).toBe(`ab${text}`);
        expect(apply(Str.limit, "ab cd", 2, carbon, true)).toBe(`ab${text}`);
    });
});

describe("words", () => {
    it("ends with the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "words"
        expect(apply(Str.words, "ab cd", 1, carbon)).toBe(`ab${text}`);
    });
});

describe("wordWrap", () => {
    it("breaks with the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "wordWrap"
        expect(apply(Str.wordWrap, "ab cd", 2, carbon)).toBe(`ab${text}cd`);
    });
});

describe("random", () => {
    afterEach(() => Str.createRandomStringsNormally());

    it("gives the text of a date in the sequence", () => {
        // JS-only: Laravel gives the date itself, where random() here answers a string.
        apply(Str.createRandomStringsUsingSequence, [carbon]);

        expect(Str.random()).toBe(text);
    });
});

describe("snake", () => {
    it("writes the text of a date as the delimiter", () => {
        // JS-only: Laravel throws, as its cache takes no object as a key.
        expect(apply(Str.snake, "aB", carbon)).toBe(`a${text}b`);
    });
});

describe("camel", () => {
    afterEach(() => Str.flushCache());

    it("reads a date by its text", () => {
        // JS-only: Laravel throws, as its cache takes no object as a key.
        expect(apply(Str.camel, carbon)).toBe("2026010100:00:00");
    });

    it("keeps no date in its cache", () => {
        const date = new Date(carbon);

        apply(Str.camel, date);
        date.setUTCFullYear(2027);

        expect(apply(Str.camel, date)).toMatch(/^2027/);
    });
});

describe("studly", () => {
    afterEach(() => Str.flushCache());

    it("reads a date by its text", () => {
        // JS-only: Laravel throws, as its cache takes no object as a key.
        expect(apply(Str.studly, carbon)).toBe("2026010100:00:00");
    });

    it("reads a date by its text when it normalizes", () => {
        // docs/php-parity/Str/date-as-text.json, "studly-normalize"
        expect(apply(Str.studly, carbon, true)).toBe("2026010100:00:00");
    });
});

describe("pascal", () => {
    it("reads a date by its text", () => {
        // JS-only: Laravel throws, as its cache takes no object as a key.
        expect(apply(Str.pascal, carbon)).toBe("2026010100:00:00");
    });
});

describe("headline", () => {
    it("reads a date by its text", () => {
        // docs/php-parity/Str/date-as-text.json, "headline"
        expect(apply(Str.headline, carbon)).toBe("2026 01 01 00:00:00");
    });
});

describe("ascii", () => {
    it("reads a date by its text", () => {
        // docs/php-parity/Str/date-as-text.json, "ascii"
        expect(apply(Str.ascii, carbon)).toBe(text);
    });
});

describe("slug", () => {
    it("separates with the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "slug-separator"
        expect(apply(Str.slug, "a b", carbon)).toBe(`a${text}b`);
    });

    it("writes the text of a date in the dictionary", () => {
        // docs/php-parity/Str/date-as-text.json, "slug-dictionary"
        expect(apply(Str.slug, "a@b", "-", { "@": carbon })).toBe(
            "a-2026-01-01-000000-b",
        );
    });
});

describe.each(["trim", "ltrim", "rtrim"] as const)("%s", (name) => {
    it("throws for a date as the characters", () => {
        // docs/php-parity/Str/date-as-text.json, "trim", "ltrim" and "rtrim"
        // JS-only: Laravel removes the characters of the date's text, where a date here is no string.
        expect(() => apply(Str[name], `${text}a`, carbon)).toThrow(TypeError);
    });
});

describe("toBase64", () => {
    it("encodes the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "toBase64"
        expect(apply(Str.toBase64, carbon)).toBe(
            "MjAyNi0wMS0wMSAwMDowMDowMA==",
        );
    });
});

describe("fromBase64", () => {
    it("decodes the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "fromBase64"
        expect(apply(Str.fromBase64, carbon)).toBe(Str.fromBase64(text));
        expect(apply(Str.fromBase64, carbon, true)).toBe(false);
    });
});

describe("plural", () => {
    it("reads a date by its text", () => {
        // docs/php-parity/Str/date-as-text.json, "plural"
        expect(apply(Str.plural, carbon)).toBe(`${text}s`);
        expect(apply(Str.plural, carbon, 1, true)).toBe(`1 ${text}`);
    });
});

describe("counted", () => {
    it("reads a date by its text", () => {
        // docs/php-parity/Str/date-as-text.json, "counted"
        expect(apply(Str.counted, carbon, 1)).toBe(`1 ${text}`);
    });
});

describe("substrCount", () => {
    it("counts the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "substrCount" and "substrCount-number"
        expect(apply(Str.substrCount, twice, carbon)).toBe(2);
        expect(apply(Str.substrCount, "a1b1", 1)).toBe(2);
    });

    it("counts the text PHP gives a needle that is no text", () => {
        // docs/php-parity/Str/date-as-text.json, "substrCount-true" and "substrCount-stringable"
        expect(apply(Str.substrCount, "a1b1 true", true)).toBe(2);
        expect(apply(Str.substrCount, "a1b1", Str.of("1"))).toBe(2);
    });

    it.each([null, false])("throws for %s, whose text is empty", (needle) => {
        // docs/php-parity/Str/date-as-text.json, "substrCount-null" and "substrCount-false"
        expect(() => apply(Str.substrCount, "null or false", needle)).toThrow(
            "substr_count(): Argument #2 ($needle) must not be empty",
        );
    });
});

describe("substrReplace", () => {
    it("writes the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "substrReplace"
        expect(apply(Str.substrReplace, "abc", carbon, 1, 1)).toBe(`a${text}c`);
    });

    it("writes the text of a date in a list", () => {
        // docs/php-parity/Str/date-as-text.json, "substrReplace-list"
        expect(apply(Str.substrReplace, ["abc"], [carbon], 1, 1)).toEqual([
            `a${text}c`,
        ]);
        expect(apply(Str.substrReplace, "abc", [carbon], 1, 1)).toBe(
            `a${text}c`,
        );
        expect(apply(Str.substrReplace, { a: "abc" }, carbon, 1, 1)).toEqual({
            a: `a${text}c`,
        });
    });
});

describe("ucwords", () => {
    it("separates at the characters in the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "ucwords"
        expect(apply(Str.ucwords, "a-b", carbon)).toBe("A-B");
    });

    it("separates at the characters in the text of a date in a list", () => {
        // JS-only: Laravel takes its separators in one string, never in a list.
        expect(apply(Str.ucwords, "a-b", [carbon])).toBe("A-B");
    });
});

describe("wordCount", () => {
    it("counts the characters in the text of a date as part of a word", () => {
        // docs/php-parity/Str/date-as-text.json, "wordCount"
        expect(apply(Str.wordCount, "aaa bbb", carbon)).toBe(1);
    });
});

describe("is", () => {
    it("matches the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "is-utc"
        expect(apply(Str.is, carbon, text)).toBe(true);
        expect(apply(Str.is, [carbon], text)).toBe(true);
        expect(apply(Str.is, carbon, "2027")).toBe(false);
    });

    it("reads a date as the value by its text", () => {
        // docs/php-parity/Str/date-as-text.json, "is-value"
        expect(apply(Str.is, "2026-*", carbon)).toBe(true);
        expect(apply(Str.is, text, carbon)).toBe(true);
        expect(apply(Str.is, carbon, carbon)).toBe(true);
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

    it("searches for the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "replaceArray-search"
        expect(apply(Str.replaceArray, carbon, ["x"], twice)).toBe(
            `at x or ${text} on`,
        );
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

    it("searches for the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "replaceFirst-search"
        expect(apply(Str.replaceFirst, carbon, "x", twice)).toBe(
            `at x or ${text} on`,
        );
    });
});

describe("replaceStart", () => {
    it("searches for the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "replaceStart-search"
        expect(apply(Str.replaceStart, carbon, "x", `${text} on`)).toBe("x on");
    });

    it("reads a date as the subject by its text", () => {
        // docs/php-parity/Str/date-as-text.json, "replaceStart-subject"
        expect(apply(Str.replaceStart, "2026", "x", carbon)).toBe(
            "x-01-01 00:00:00",
        );
    });

    it("gives a date without the search text as it is", () => {
        // docs/php-parity/Str/date-as-text.json, "replaceStart-subject-unchanged"
        expect(apply(Str.replaceStart, "x", "y", carbon)).toBe(carbon);
    });
});

describe("replaceLast", () => {
    it("writes the text of a date, as replaceFirst() does", () => {
        // docs/php-parity/Str/date-as-text.json, "replaceLast"
        expect(apply(Str.replaceLast, "x", carbon, "a x x")).toBe(
            `a x ${text}`,
        );
    });

    it("searches for the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "replaceLast-search"
        expect(apply(Str.replaceLast, carbon, "x", twice)).toBe(
            `at ${text} or x on`,
        );
    });
});

describe("replaceEnd", () => {
    it("searches for the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "replaceEnd-search"
        expect(apply(Str.replaceEnd, carbon, "x", `at ${text}`)).toBe("at x");
    });

    it("reads a date as the subject by its text", () => {
        // docs/php-parity/Str/date-as-text.json, "replaceEnd-subject"
        expect(apply(Str.replaceEnd, "00", "x", carbon)).toBe(
            "2026-01-01 00:00:x",
        );
    });

    it("gives a date without the search text as it is", () => {
        // docs/php-parity/Str/date-as-text.json, "replaceEnd-subject-unchanged"
        expect(apply(Str.replaceEnd, "x", "y", carbon)).toBe(carbon);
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
        // docs/php-parity/Str/date-as-text.json, "of-exactly-javascript-text"
        expect(fluent(String(carbon), "exactly", carbon)).toBe("false");
    });

    it("is not exactly a number, whose text it holds", () => {
        // docs/php-parity/Str/date-as-text.json, "of-exactly-number"
        expect(fluent("5", "exactly", 5)).toBe("false");
        expect(fluent("5", "exactly", "5")).toBe("true");
    });

    it("is exactly an equal Stringable of a second installed copy", async () => {
        vi.resetModules();

        const copy = await import("@tolki/str");
        const equal = copy.of("a");
        const upper = (value: Str.Stringable) => value.upper();

        // JS-only: npm can install two copies of a package, where PHP has one class of a name.
        expect(copy.Stringable).not.toBe(Str.Stringable);
        expect(Str.of("a").exactly(equal)).toBe(true);
        expect(Str.of("b").exactly(equal)).toBe(false);
        expect(fluent("a", "whenExactly", equal, upper)).toBe("A");
        expect(fluent("a", "whenNotExactly", equal, upper)).toBe("a");
    });

    it("is not exactly another object, whose text it holds", () => {
        // docs/php-parity/Str/date-as-text.json, "of-exactly-object"
        expect(fluent("a", "exactly", new Text("a"))).toBe("false");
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

    it("masks, pads and searches with the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "of-mask-pad-position"
        expect(fluent("abcdef", "mask", carbon, 2)).toBe("ab2222");
        expect(fluent("a", "padLeft", 5, carbon)).toBe("2026a");
        expect(fluent(twice, "position", carbon)).toBe("3");
    });

    it("explodes at the text of a date", () => {
        // docs/php-parity/Str/date-as-text.json, "of-explode"
        const stringable = Str.of(twice);

        expect(Reflect.apply(stringable.explode, stringable, [carbon])).toEqual(
            ["at ", " or ", " on"],
        );
        expect(
            Reflect.apply(stringable.explode, stringable, [carbon, 2]),
        ).toEqual(["at ", ` or ${text} on`]);
    });

    it.each(dateZones)(
        "reads the text of a date back in $timezone",
        ({ timezone, suffix }) => {
            setDateTimezone(timezone);

            const stringable = Str.of(carbon);

            // docs/php-parity/Str/date-as-text.json, "toDate-round-trip-utc" and "toDate-round-trip-new-york"
            expect(stringable.toDate()?.toISOString()).toBe(
                recorded.get(`toDate-round-trip-${suffix}`),
            );
        },
    );

    it("reads a text without a zone in the zone that is set", () => {
        setDateTimezone("America/New_York");

        // docs/php-parity/Str/date-as-text.json, "toDate-day", "toDate-minutes" and "toDate-own-zone-utc"
        expect(Str.of("2026-01-01").toDate()?.toISOString()).toBe(
            recorded.get("toDate-day"),
        );
        expect(Str.of("2026-01-01 10:30").toDate()?.toISOString()).toBe(
            recorded.get("toDate-minutes"),
        );
        expect(Str.of("2026-01-01T00:00:00Z").toDate()?.toISOString()).toBe(
            recorded.get("toDate-own-zone-utc"),
        );
    });

    it("splits at the text of a date", () => {
        // JS-only: PHP gives a warning and an empty collection for a pattern without delimiters.
        const stringable = Str.of(twice);

        expect(Reflect.apply(stringable.split, stringable, [carbon])).toEqual([
            "at ",
            " or ",
            " on",
        ]);
    });

    it("removes the text of a date from the end of a basename", () => {
        // docs/php-parity/Str/date-as-text.json, "of-basename"
        expect(fluent(`a/b${text}`, "basename", carbon)).toBe("b");
    });

    it("reads a date by its text in the methods it shares with Str", () => {
        // docs/php-parity/Str/date-as-text.json, "of-before-wrap"
        expect(fluent(twice, "before", carbon)).toBe("at ");
        expect(fluent("a", "wrap", carbon)).toBe(`${text}a${text}`);
    });
});

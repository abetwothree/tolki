import { Translator } from "@tolki/lang";
import { setDateTimezone } from "@tolki/utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { carbon, dateZones } from "../../utils/__tests__/date-rows.js";

const text = "2026-01-01 00:00:00";

/** A translator with the lines of the probes. */
const translator = () => {
    const m = {
        d: "at :d",
        D: "at :D",
        Dd: "at :Dd",
        count: "{0} none|[1,*] :count :d",
    };

    return new Translator({ en: { m } }, "en");
};

beforeEach(() => setDateTimezone("UTC"));
afterEach(() => setDateTimezone(null));

describe("get", () => {
    it.each(dateZones)(
        "writes the text a date has in $timezone for a placeholder",
        ({ timezone, text }) => {
            setDateTimezone(timezone);

            // docs/php-parity/Translator/date-as-text.json, "get-placeholder-utc" and "get-placeholder-new-york"
            expect(translator().get("m.d", { d: carbon })).toBe(`at ${text}`);
        },
    );

    it("changes the case of the text, which has no letter", () => {
        // docs/php-parity/Translator/date-as-text.json, "get-upper-case-placeholder-utc",
        //   "get-upper-first-placeholder-utc"
        expect(translator().get("m.D", { d: carbon })).toBe(`at ${text}`);
        expect(translator().get("m.Dd", { dd: carbon })).toBe(`at ${text}`);
    });
});

describe("choice", () => {
    it("writes the text of a date for a placeholder", () => {
        // docs/php-parity/Translator/date-as-text.json, "choice-placeholder-utc"
        expect(translator().choice("m.count", 2, { d: carbon })).toBe(
            `2 ${text}`,
        );
    });
});

describe("stringable", () => {
    it("formats a date with its handler, not as its text", () => {
        const handled = translator();

        handled.stringable(Date, (date) => {
            return `handled ${date.getUTCFullYear()}`;
        });

        // docs/php-parity/Translator/date-as-text.json, "stringable-handler-utc", "stringable-handler-upper-case-utc"
        expect(handled.get("m.d", { d: carbon })).toBe("at handled 2026");
        expect(handled.get("m.D", { d: carbon })).toBe("at HANDLED 2026");
    });
});

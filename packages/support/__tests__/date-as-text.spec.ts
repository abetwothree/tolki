import { setDateTimezone } from "@tolki/utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { carbon, dateZones } from "../../utils/__tests__/date-rows.js";
import {
    blank,
    e,
    filled,
    pregReplaceArray,
    RuntimeException,
    throwIf,
    throwUnless,
} from "../src/index.js";

const text = "2026-01-01 00:00:00";

/** A date class whose own text is blank. */
class BlankDate extends Date {
    override toString(): string {
        return " ";
    }
}

beforeEach(() => setDateTimezone("UTC"));
afterEach(() => setDateTimezone(null));

describe("e", () => {
    it.each(dateZones)(
        "writes the text a date has in $timezone",
        ({ timezone, text }) => {
            setDateTimezone(timezone);

            // docs/php-parity/Helpers/date-as-text.json, "e-utc" and "e-new-york"
            expect(e(carbon)).toBe(text);
        },
    );
});

describe("blank", () => {
    it("is false for a date, whose text is not blank", () => {
        // docs/php-parity/Helpers/date-as-text.json, "blank-utc"
        expect(blank(carbon)).toBe(false);
        // docs/php-parity/Helpers/blank.json, "blank-to-string-spaces": a text of its own counts, as here
        expect(blank(new BlankDate(0))).toBe(true);
    });
});

describe("filled", () => {
    it("is true for a date", () => {
        // docs/php-parity/Helpers/date-as-text.json, "filled-utc"
        expect(filled(carbon)).toBe(true);
    });
});

describe("pregReplaceArray", () => {
    it("writes the text of a date", () => {
        // docs/php-parity/Helpers/date-as-text.json, "preg_replace_array-replacement-utc"
        expect(pregReplaceArray(/x/, [carbon], "a x")).toBe(`a ${text}`);
    });
});

describe("throwIf", () => {
    it("throws with the text of a date as the message", () => {
        // docs/php-parity/Helpers/date-as-text.json, "throw_if-message"
        expect(() => {
            Reflect.apply(throwIf, undefined, [true, RuntimeException, carbon]);
        }).toThrow(new RuntimeException(text));
    });
});

describe("throwUnless", () => {
    it("throws with the text of a date as the message", () => {
        // docs/php-parity/Helpers/date-as-text.json, "throw_unless-message"
        expect(() => {
            Reflect.apply(throwUnless, undefined, [
                false,
                RuntimeException,
                carbon,
            ]);
        }).toThrow(new RuntimeException(text));
    });
});

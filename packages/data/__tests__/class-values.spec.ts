import * as Data from "@tolki/data";
import { describe, expect, it } from "vitest";

class Panel {}

/** `gh196Values()`: a list holding the class as a plain value. */
const values = [1, Panel, 2];

describe("dataSearch", () => {
    it("compares a class as a value", () => {
        // docs/php-parity/Collection/class-values.json, "search-class-value"
        expect(Data.dataSearch(values, Panel)).toBe(1);
    });

    it("still calls an arrow", () => {
        expect(Data.dataSearch(values, (value) => value === 2)).toBe(2);
    });
});

describe("dataBefore", () => {
    it("compares a class as a value", () => {
        // docs/php-parity/Collection/class-values.json, "before-class-value"
        expect(Data.dataBefore(values, Panel)).toBe(1);
    });

    it("still calls an arrow", () => {
        expect(Data.dataBefore(values, (value) => value === 2)).toBe(Panel);
    });
});

describe("dataAfter", () => {
    it("compares a class as a value", () => {
        // docs/php-parity/Collection/class-values.json, "after-class-value"
        expect(Data.dataAfter(values, Panel)).toBe(2);
    });

    it("still calls an arrow", () => {
        expect(Data.dataAfter(values, (value) => value === 1)).toBe(Panel);
    });
});

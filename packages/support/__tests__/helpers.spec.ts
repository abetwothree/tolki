import { collect } from "@tolki/collection";
import { str } from "@tolki/str";
import { describe, expect, it } from "vitest";

import { blank, filled } from "../src/index.js";

class CountableFixture {
    constructor(private readonly size: number) {}

    count(): number {
        return this.size;
    }
}

class StringableFixture {
    constructor(private readonly text: string) {}

    toString(): string {
        return this.text;
    }
}

const blankInputs: unknown[] = [
    null,
    undefined,
    "",
    "   ",
    "\n\t",
    "\0",
    "\v\f",
    [],
    {},
    Object.create(null),
    new Map(),
    new Set(),
    new CountableFixture(0),
    new StringableFixture("  "),
    collect([]),
    str("  "),
];

const filledInputs: unknown[] = [
    "\u00A0",
    "\u2003",
    "0",
    "a",
    " a ",
    0,
    -1,
    -0,
    Number.NaN,
    Infinity,
    0n,
    true,
    false,
    [0],
    [null],
    { a: null },
    { count: () => 0 },
    new Map([["a", 1]]),
    new Set([1]),
    new CountableFixture(2),
    new StringableFixture(" x "),
    collect([0]),
    str(" x "),
    () => 1,
    new Date(0),
    Symbol("s"),
    new (class {})(),
    new WeakMap(),
    { name: "A", value: "a" },
];

describe("blank", () => {
    it("treats null and undefined as blank", () => {
        // docs/php-parity/Helpers/blank.json, "blank-null"
        expect(blank(null)).toBe(true);
        // JS-only: undefined reads as PHP's null
        expect(blank(undefined)).toBe(true);
    });

    it("trims only the characters PHP's trim() strips", () => {
        // docs/php-parity/Helpers/blank.json, "blank-empty-string", "blank-spaces", "blank-newline-tab", "blank-nul",
        // "blank-vertical-tab-form-feed"
        for (const value of ["", "   ", "\n\t", "\0", "\v\f"]) {
            expect(blank(value)).toBe(true);
        }

        // docs/php-parity/Helpers/blank.json, "blank-nbsp", "blank-em-space", "blank-zero-string", "blank-a",
        // "blank-padded-a"
        for (const value of ["\u00A0", "\u2003", "0", "a", " a "]) {
            expect(blank(value)).toBe(false);
        }
    });

    it("never treats a number, bigint or boolean as blank", () => {
        // docs/php-parity/Helpers/blank.json, "blank-zero", "blank-minus-one", "blank-zero-float", "blank-minus-zero",
        // "blank-nan", "blank-inf", "blank-true", "blank-false"
        for (const value of [0, -1, -0, Number.NaN, Infinity, true, false]) {
            expect(blank(value)).toBe(false);
        }

        // JS-only: a bigint is a PHP int
        expect(blank(0n)).toBe(false);
    });

    it("counts the entries of an array, a plain object, a Map or a Set", () => {
        // docs/php-parity/Helpers/blank.json, "blank-empty-array", "blank-empty-array-object"
        for (const value of [[], {}, Object.create(null)]) {
            expect(blank(value)).toBe(true);
        }

        // JS-only: PHP has no Map or Set; they count their size as an array does
        expect(blank(new Map())).toBe(true);
        expect(blank(new Set())).toBe(true);

        // docs/php-parity/Helpers/blank.json, "blank-list-of-zero", "blank-list-of-null", "blank-keyed-null"
        for (const value of [[0], [null], { a: null }]) {
            expect(blank(value)).toBe(false);
        }

        // JS-only: a plain object stands for a PHP array, so its `count` key is an entry, not a count() method
        expect(blank({ count: () => 0 })).toBe(false);
        // JS-only: a plain object's own `toString` key is an entry too, never a Stringable
        expect(blank({ toString: () => "  " })).toBe(false);
        // JS-only: PHP has no Map or Set; they count their size as an array does
        expect(blank(new Map([["a", 1]]))).toBe(false);
        expect(blank(new Set([1]))).toBe(false);
    });

    it("counts a Countable and trims a Stringable", () => {
        // docs/php-parity/Helpers/blank.json, "blank-countable-zero"
        expect(blank(new CountableFixture(0))).toBe(true);
        // JS-only: the probe has no non-empty Countable; the "blank-collection-of-zero" row shows the same rule
        expect(blank(new CountableFixture(2))).toBe(false);
        // docs/php-parity/Helpers/blank.json, "blank-to-string-spaces"
        expect(blank(new StringableFixture("  "))).toBe(true);
        // JS-only: the probe has no non-blank __toString class; "blank-filled-stringable" shows the same rule
        expect(blank(new StringableFixture(" x "))).toBe(false);
    });

    it("reads an empty Collection and a blank Stringable as blank", () => {
        // docs/php-parity/Helpers/blank.json, "blank-empty-collection", "blank-collection-of-zero"
        expect(blank(collect([]))).toBe(true);
        expect(blank(collect([0]))).toBe(false);
        // docs/php-parity/Helpers/blank.json, "blank-blank-stringable", "blank-filled-stringable"
        expect(blank(str("  "))).toBe(true);
        expect(blank(str(" x "))).toBe(false);
    });

    it("never treats a function, Date, symbol or other object as blank", () => {
        // docs/php-parity/Helpers/blank.json, "blank-closure", "blank-datetime", "blank-std-class", "blank-enum-case"
        for (const value of [
            () => 1,
            new Date(0),
            new (class {})(),
            new WeakMap(),
            { name: "A", value: "a" },
        ]) {
            expect(blank(value)).toBe(false);
        }

        // JS-only: PHP has no symbol
        expect(blank(Symbol("s"))).toBe(false);
    });
});

describe("filled", () => {
    it("is the negation of blank", () => {
        // docs/php-parity/Helpers/filled.json, every "filled-*" row is the negation of its "blank-*" row
        // JS-only: the undefined, 0n, Symbol, Map, Set and Countable inputs have no probe row (see the blank tests)
        for (const value of blankInputs) {
            expect(filled(value)).toBe(false);
        }

        for (const value of filledInputs) {
            expect(filled(value)).toBe(true);
        }
    });
});

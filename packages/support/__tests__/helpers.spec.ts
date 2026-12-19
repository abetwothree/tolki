import { collect } from "@tolki/collection";
import { str } from "@tolki/str";
import { describe, expect, it, vi } from "vitest";

import {
    blank,
    filled,
    optional,
    tap,
    transform,
    withValue,
} from "../src/index.js";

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

describe("optional", () => {
    it("calls the callback with a present value", () => {
        // docs/php-parity/Helpers/optional.json, "optional-ten"
        expect(optional(10, (n) => n * 2)).toBe(20);
    });

    it("returns null for null without calling the callback", () => {
        const callback = vi.fn(() => "ran");

        // docs/php-parity/Helpers/optional.json, "optional-null"
        expect(optional(null, callback)).toBeNull();
        // JS-only: undefined reads as PHP's null
        expect(optional(undefined, callback)).toBeNull();
        expect(callback).not.toHaveBeenCalled();
    });

    it("calls the callback for falsy values that are not null", () => {
        // docs/php-parity/Helpers/optional.json, "optional-zero", "optional-false"
        expect(optional(0, (n) => n + 1)).toBe(1);
        expect(optional(false, () => "ran")).toBe("ran");
    });
});

class Counter {
    #count = 0;

    name: string | null = null;

    increment(): void {
        this.#count++;
    }

    get count(): number {
        return this.#count;
    }

    setName(name: string): this {
        this.name = name;

        return this;
    }
}

describe("tap", () => {
    it("returns the value after calling the callback", () => {
        const object = { id: 1 };

        // docs/php-parity/Helpers/tap.json, "tap-callback-mutates"
        const result = tap(object, (o) => {
            o.id = 2;
        });

        expect(result).toBe(object);
        expect(result.id).toBe(2);
        // docs/php-parity/Helpers/tap.json, "tap-callback-returns-value-not-result"
        expect(tap(5, () => "ignored")).toBe(5);
    });

    it("forwards method calls and returns the value", () => {
        const collection = collect([1]);

        // docs/php-parity/Helpers/tap.json, "tap-proxy-forwards-and-returns-target"
        expect(tap(collection).all()).toBe(collection);
    });

    it("returns a proxy for a null callback", () => {
        const counter = new Counter();

        // docs/php-parity/Helpers/tap.json, "tap-null-callback-proxy-sets-name",
        // "tap-null-callback-proxy-runs-method"
        expect(tap(counter, null).setName("x")).toBe(counter);
        expect(counter.name).toBe("x");
    });

    it("runs a method that reads a private field", () => {
        const counter = new Counter();

        // JS-only: a Proxy receiver would throw on `#count`; PHP has no private-field proxy hazard
        expect(tap(counter).increment()).toBe(counter);
        expect(counter.count).toBe(1);
    });

    it("reports a key present only when the target has a method there", () => {
        const proxy = tap(new Counter());

        // JS-only: PHP's proxy has no `in`; the TapProxy type declares only the methods
        expect("increment" in proxy).toBe(true);
        expect("name" in proxy).toBe(false);
        expect("missing" in proxy).toBe(false);
    });

    it("reads a non-method key as undefined", () => {
        const counter = new Counter();
        const proxy = Reflect.apply(tap, undefined, [counter]) as Record<
            string,
            unknown
        >;

        // JS-only: PHP's proxy has no property reads, only __call()
        expect(proxy["name"]).toBeUndefined();
        expect(proxy["missing"]).toBeUndefined();
    });
});

describe("transform", () => {
    it("calls the callback for a filled value", () => {
        // docs/php-parity/Helpers/transform.json, "transform-filled"
        expect(transform(5, (v) => v * 2)).toBe(10);
        // docs/php-parity/Helpers/transform.json, "transform-zero", "transform-false"
        expect(transform(0, () => "ran")).toBe("ran");
        expect(transform(false, () => "ran")).toBe("ran");
    });

    it("returns the default for a blank value", () => {
        // docs/php-parity/Helpers/transform.json, "transform-null"
        expect(transform(null, (v) => v)).toBeNull();
        // JS-only: undefined reads as PHP's null
        expect(transform(undefined, (v) => v)).toBeNull();
        // docs/php-parity/Helpers/transform.json, "transform-empty-string-default", "transform-empty-array-default"
        expect(transform("", () => "ran", "baz")).toBe("baz");
        expect(transform([], () => "ran", "d")).toBe("d");
    });

    it("calls a function default with the blank value", () => {
        // docs/php-parity/Helpers/transform.json, "transform-blank-string-callable-default"
        expect(
            transform(
                "  ",
                () => "ran",
                (v: string) => `[${v}]`,
            ),
        ).toBe("[  ]");
    });
});

describe("withValue", () => {
    it("accepts a callback that may be undefined", () => {
        const maybe = Reflect.apply(Array.prototype.at, [undefined], [0]) as
            | ((n: number) => string)
            | undefined;

        // JS-only: PHP types the callback `callable|null`, so a nullable variable must compile
        expect(withValue(5, maybe)).toBe(5);
    });

    it("returns the value for no callback", () => {
        // docs/php-parity/Helpers/with.json, "with-value-only", "with-null-callback"
        expect(withValue(5)).toBe(5);
        expect(withValue(5, null)).toBe(5);
        // docs/php-parity/Helpers/with.json, "with-null"
        expect(withValue(null)).toBeNull();
    });

    it("passes the value through the callback", () => {
        // docs/php-parity/Helpers/with.json, "with-callback"
        expect(withValue(5, (n) => n * 2)).toBe(10);
    });
});

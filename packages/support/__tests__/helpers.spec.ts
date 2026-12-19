import { collect } from "@tolki/collection";
import { str } from "@tolki/str";
import { describe, expect, it, vi } from "vitest";

import {
    blank,
    filled,
    optional,
    RuntimeException,
    tap,
    throwIf,
    throwUnless,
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

class LogicException extends Error {}

class AppError extends Error {}

class ValidationError extends AppError {
    constructor(
        message: string,
        readonly field = "none",
    ) {
        super(message);
    }
}

function thrownBy(run: () => void): unknown {
    try {
        run();
    } catch (error) {
        return error;
    }

    return undefined;
}

describe("throwIf", () => {
    it("throws the given error", () => {
        const error = new LogicException();

        // docs/php-parity/Helpers/throw_if.json, "throw-if-exception-object"
        expect(thrownBy(() => throwIf(true, error))).toBe(error);
    });

    it("throws a RuntimeException with no message by default", () => {
        // docs/php-parity/Helpers/throw_if.json, "throw-if-default"
        const error = thrownBy(() => throwIf(true));

        expect(error).toBeInstanceOf(RuntimeException);
        expect((error as RuntimeException).name).toBe("RuntimeException");
        expect((error as RuntimeException).message).toBe("");
    });

    it("throws a RuntimeException for a message", () => {
        // docs/php-parity/Helpers/throw_if.json, "throw-if-message"
        const error = thrownBy(() => throwIf(true, "test"));

        expect(error).toBeInstanceOf(RuntimeException);
        expect((error as Error).message).toBe("test");
    });

    it("constructs an error class with the message", () => {
        // docs/php-parity/Helpers/throw_if.json, "throw-if-class-message"
        const error = thrownBy(() => throwIf(true, LogicException, "test"));

        expect(error).toBeInstanceOf(LogicException);
        expect((error as Error).message).toBe("test");
    });

    it("constructs RuntimeException with a message", () => {
        // docs/php-parity/Helpers/throw_if.json, "throw-if-runtime-class-message"
        expect(
            thrownBy(() => throwIf(true, RuntimeException, "Test Message")),
        ).toEqual(new RuntimeException("Test Message"));
    });

    it("constructs Error itself", () => {
        // JS-only: PHP names a class by string; JS passes the class, and `Error` itself is one
        expect(thrownBy(() => throwIf(true, Error, "plain"))).toEqual(
            new Error("plain"),
        );
    });

    it("constructs an Error subclass, calls an arrow function", () => {
        // JS-only: PHP tells a class name from a Closure by type; JS reads the prototype chain
        const subclass = thrownBy(() =>
            throwIf(true, ValidationError, "bad", "email"),
        );
        const called = thrownBy(() =>
            throwIf(true, (m: string) => new LogicException(m), "arrow"),
        );

        expect(subclass).toBeInstanceOf(ValidationError);
        expect((subclass as ValidationError).message).toBe("bad");
        expect((subclass as ValidationError).field).toBe("email");
        expect(called).toBeInstanceOf(LogicException);
        expect((called as Error).message).toBe("arrow");
    });

    it("calls a function and throws its error", () => {
        // docs/php-parity/Helpers/throw_if.json, "throw-if-closure"
        expect(thrownBy(() => throwIf(true, () => new Error("test")))).toEqual(
            new Error("test"),
        );
    });

    it("calls a function with the parameters", () => {
        // docs/php-parity/Helpers/throw_if.json, "throw-if-closure-params"
        expect(
            thrownBy(() => throwIf(true, (m: string) => new Error(m), "test")),
        ).toEqual(new Error("test"));
    });

    it("constructs the error class a function answers", () => {
        // docs/php-parity/Helpers/throw_if.json, "throw-if-closure-class-string"
        const constructed = thrownBy(() =>
            throwIf(true, () => LogicException, "test"),
        );

        expect(constructed).toBeInstanceOf(LogicException);
        expect((constructed as Error).message).toBe("test");
    });

    it("wraps the message a function answers in a RuntimeException", () => {
        // docs/php-parity/Helpers/throw_if.json, "throw-if-closure-message-string"
        const fromString = thrownBy(() => throwIf(true, () => "text"));

        expect(fromString).toBeInstanceOf(RuntimeException);
        expect((fromString as Error).message).toBe("text");
    });

    it("calls a function once and does not call the function it answers", () => {
        const inner = vi.fn(() => new LogicException("inner"));
        const outer = vi.fn(() => inner);

        // docs/php-parity/Helpers/throw_if.json, "throw-if-closure-class-string": the result is read once
        const error = thrownBy(() => {
            Reflect.apply(throwIf, undefined, [true, outer, "x"]);
        });

        expect(outer).toHaveBeenCalledTimes(1);
        expect(inner).not.toHaveBeenCalled();
        expect(error).toBe(inner);
    });

    it("reads the condition with PHP's truthiness", () => {
        // docs/php-parity/Helpers/throw_if.json, "throw-if-false", "throw-if-zero-string",
        // "throw-if-empty-string", "throw-if-zero-float", "throw-if-empty-array", "throw-if-null",
        // "throw-if-false-string", "throw-if-array-zero", "throw-if-object"
        const returns: [string, unknown][] = [
            ["throw-if-false", false],
            ["throw-if-zero-string", "0"],
            ["throw-if-empty-string", ""],
            ["throw-if-zero-float", 0],
            ["throw-if-empty-array", []],
            ["throw-if-null", null],
            ["empty plain object", {}],
        ];
        const throws: [string, unknown][] = [
            ["throw-if-false-string", "false"],
            ["throw-if-array-zero", [0]],
            // JS-only: a class instance stands for stdClass; a plain `{}` is a PHP array, so empty is falsy
            ["throw-if-object", new LogicException()],
        ];

        for (const [label, condition] of returns) {
            expect(
                thrownBy(() => throwIf(condition, "x")),
                label,
            ).toBeUndefined();
        }

        for (const [label, condition] of throws) {
            expect(
                thrownBy(() => throwIf(condition, "x")),
                label,
            ).toBeInstanceOf(RuntimeException);
        }
    });
});

describe("throwUnless", () => {
    it("throws the given error", () => {
        const error = new LogicException();

        // docs/php-parity/Helpers/throw_unless.json, "throw-unless-exception-object"
        expect(thrownBy(() => throwUnless(false, error))).toBe(error);
    });

    it("throws a RuntimeException with no message by default", () => {
        // docs/php-parity/Helpers/throw_unless.json, "throw-unless-default"
        const error = thrownBy(() => throwUnless(false));

        expect(error).toBeInstanceOf(RuntimeException);
        expect((error as Error).message).toBe("");
    });

    it("throws a RuntimeException for a message", () => {
        // docs/php-parity/Helpers/throw_unless.json, "throw-unless-message"
        const error = thrownBy(() => throwUnless(false, "test"));

        expect(error).toBeInstanceOf(RuntimeException);
        expect((error as Error).message).toBe("test");
    });

    it("constructs an error class with the parameters", () => {
        // docs/php-parity/Helpers/throw_unless.json, "throw-unless-class-message"
        const error = thrownBy(() =>
            throwUnless(false, LogicException, "test"),
        );

        expect(error).toBeInstanceOf(LogicException);
        expect((error as Error).message).toBe("test");
    });

    it("does not throw for a truthy condition", () => {
        // docs/php-parity/Helpers/throw_unless.json, "throw-unless-returns-condition"
        expect(
            thrownBy(() => throwUnless("foo", new RuntimeException())),
        ).toBeUndefined();
    });

    it("reads the condition with PHP's truthiness", () => {
        // docs/php-parity/Helpers/throw_unless.json, "throw-unless-zero-string", "throw-unless-empty-string",
        // "throw-unless-zero-float", "throw-unless-empty-array", "throw-unless-null",
        // "throw-unless-false-string", "throw-unless-array-zero", "throw-unless-object"
        const throws: [string, unknown][] = [
            ["throw-unless-zero-string", "0"],
            ["throw-unless-empty-string", ""],
            ["throw-unless-zero-float", 0],
            ["throw-unless-empty-array", []],
            ["throw-unless-null", null],
        ];
        const returns: [string, unknown][] = [
            ["throw-unless-false-string", "false"],
            ["throw-unless-array-zero", [0]],
            // JS-only: a class instance stands for stdClass; a plain `{}` is a PHP array, so empty is falsy
            ["throw-unless-object", new LogicException()],
        ];

        for (const [label, condition] of throws) {
            expect(
                thrownBy(() => throwUnless(condition, "x")),
                label,
            ).toBeInstanceOf(RuntimeException);
        }

        for (const [label, condition] of returns) {
            expect(
                thrownBy(() => throwUnless(condition, "x")),
                label,
            ).toBeUndefined();
        }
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

import { value as utilsValue } from "@tolki/utils";
import { describe, expect, it } from "vitest";

import { value, when } from "../src/index.js";

describe("value", () => {
    it("is the @tolki/utils value", () => {
        // JS-only: the support package re-exports utils' port of CollectionsHelpers.php::value
        expect(value).toBe(utilsValue);
    });
});

describe("when", () => {
    // JS-only: a callable default's result comes back as returned, undefined included; only a direct undefined is null.
    it("returns a callable default's result as is", () => {
        expect(when(false, "x", () => undefined)).toBeUndefined();
        expect(when(false, "x", undefined)).toBeNull();
    });

    it("returns an undefined value as is", () => {
        // JS-only: only the default goes through `?? null`; PHP has no undefined to pass as the value
        expect(when(true, undefined)).toBeUndefined();
    });

    it("returns the value for true and the default for false", () => {
        // docs/php-parity/Helpers/when.json, "when-true", "when-false"
        expect(when(true, "Hello")).toBe("Hello");
        expect(when(false, "Hello")).toBeNull();
    });

    it("reads comparisons by their boolean result", () => {
        // docs/php-parity/Helpers/when.json, "when-strict-equal", "when-loose-equal", "when-strict-unequal"
        expect(when(1 === 1, "There")).toBe("There");
        expect(when(Number("1") === 1, "There")).toBe("There");
        expect(when(Number(1) === 2, "There")).toBeNull();
    });

    it("returns null when a callback returns null", () => {
        // docs/php-parity/Helpers/when.json, "when-string-one-null-callback", "when-zero-null-callback"
        expect(when("1", () => null)).toBeNull();
        expect(when(0, () => null)).toBeNull();
    });

    it("reads an array and an object by their truthiness", () => {
        // docs/php-parity/Helpers/when.json, "when-array", "when-empty-array", "when-object"
        expect(when([1, 2, 3, 4], "True")).toBe("True");
        expect(when([], "True")).toBeNull();
        // JS-only: a plain {} reads as an empty PHP array, which is falsy, so a non-plain object stands for stdClass
        expect(when(new Date(0), () => "True")).toBe("True");
    });

    it("returns the default for a falsy condition", () => {
        // docs/php-parity/Helpers/when.json, "when-false-default", "when-strict-unequal-default",
        // "when-loose-unequal-default"
        expect(when(false, "Hello", "World")).toBe("World");
        expect(when(Number(1) === 0, "Hello", "World")).toBe("World");
        expect(when(Number("0") === 1, "Hello", "World")).toBe("World");
        // docs/php-parity/Helpers/when.json, "when-empty-array-default"
        expect(when([], "True", "False")).toBe("False");
    });

    it("calls the callbacks with a blank or zero condition", () => {
        // docs/php-parity/Helpers/when.json, "when-empty-string-callbacks", "when-zero-callbacks"
        expect(
            when(
                "",
                () => "There",
                () => null,
            ),
        ).toBeNull();
        expect(
            when(
                0,
                () => "There",
                () => null,
            ),
        ).toBeNull();
    });

    it("evaluates the callbacks lazily with the condition", () => {
        // docs/php-parity/Helpers/when.json, "when-lazy-true", "when-lazy-false"
        expect(
            when(
                true,
                (v) => v,
                (v) => !v,
            ),
        ).toBe(true);
        expect(
            when(
                false,
                (v) => v,
                (v) => !v,
            ),
        ).toBe(true);
    });

    it("evaluates a function condition first", () => {
        // docs/php-parity/Helpers/when.json, "when-closure-condition-true", "when-closure-condition-false"
        expect(when(() => true, "Hello")).toBe("Hello");
        expect(when(() => false, "Hello", "World")).toBe("World");
        // docs/php-parity/Helpers/when.json, "when-closure-condition-passed"
        expect(
            when(
                () => "x",
                (v) => v,
            ),
        ).toBe("x");
    });

    it("reads the condition with PHP's truthiness", () => {
        // docs/php-parity/Helpers/when.json, "when-zero-string", "when-zero-float"
        expect(when("0", "a", "b")).toBe("b");
        expect(when(0.0, "a", "b")).toBe("b");
        // JS-only: an empty plain object is PHP's empty array; "when-empty-array" shows the rule
        expect(when([], "a", "b")).toBe("b");
        expect(when({}, "a", "b")).toBe("b");
    });
});

describe("when with a class", () => {
    it("returns a native class as is", () => {
        // JS-only: Laravel passes a class name through; a class is a value, not a callback.
        class Panel {}

        expect(when(true, Panel)).toBe(Panel);
        expect(when(false, null, Panel)).toBe(Panel);
        expect(when(Panel, "a")).toBe("a");
    });
});

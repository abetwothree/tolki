import * as Utils from "@tolki/utils";
import { describe, expect, it, vi } from "vitest";

class Panel {}

const target = { name: "subject" };
const ran = () => "ran";
const fallback = () => "default";
const resolved = (_target: unknown, value: unknown) => value;

const falsy: Array<[string, unknown]> = [
    ["string-zero", "0"],
    ["empty-string", ""],
    ["int-zero", 0],
    ["float-zero", 0.0],
    ["negative-float-zero", -0.0],
    ["empty-array", []],
    ["null", null],
    ["false", false],
];

// JS-only: PHP has one empty array; an empty plain object, Map and Set each stand for it here.
const emptyArrays: Array<[string, unknown]> = [
    ["plain object", {}],
    ["Map", new Map()],
    ["Set", new Set()],
];

// PHP's Stringable and collection conditions are objects, as any class instance is here.
const truthy: Array<[string, unknown]> = [
    ["string-double-zero", "00"],
    ["string-zero-point-zero", "0.0"],
    ["space", " "],
    ["nan", NaN],
    ["array-of-zero", [0]],
    ["object", new Panel()],
];

describe("conditionableWhen", () => {
    // docs/php-parity/Stringable/when.json, "when-falsy-string-zero", "when-falsy-empty-string",
    // "when-falsy-int-zero", "when-falsy-float-zero", "when-falsy-negative-float-zero",
    // "when-falsy-empty-array", "when-falsy-null", "when-falsy-false"
    it.each(falsy)("runs the default for the falsy %s", (_label, condition) => {
        expect(Utils.conditionableWhen(target, condition, ran, fallback)).toBe(
            "default",
        );
    });

    // docs/php-parity/Stringable/when.json, "when-falsy-empty-array"
    it.each(emptyArrays)(
        "runs the default for an empty %s",
        (_label, condition) => {
            expect(
                Utils.conditionableWhen(target, condition, ran, fallback),
            ).toBe("default");
        },
    );

    // docs/php-parity/Stringable/when.json, "when-truthy-string-double-zero",
    // "when-truthy-string-zero-point-zero", "when-truthy-space", "when-truthy-nan",
    // "when-truthy-array-of-zero", "when-truthy-object"
    it.each(truthy)(
        "runs the callback for the truthy %s",
        (_label, condition) => {
            expect(
                Utils.conditionableWhen(target, condition, ran, fallback),
            ).toBe("ran");
        },
    );

    it("throws for a null callback it would run", () => {
        // docs/php-parity/Stringable/when.json, "when-null-callback-throws"
        expect(() => Utils.conditionableWhen(target, true, null, null)).toThrow(
            new Error("Value of type null is not callable"),
        );
    });

    it("returns the target for a null callback it would not run", () => {
        // docs/php-parity/Stringable/when.json, "when-null-callback-untaken"
        expect(Utils.conditionableWhen(target, false, null, null)).toBe(target);
    });

    it("returns the callback's scalar", () => {
        // docs/php-parity/Stringable/when.json, "when-callback-returns-scalar"
        expect(Utils.conditionableWhen(target, true, () => false, null)).toBe(
            false,
        );
        expect(Utils.conditionableWhen(target, true, () => 42, null)).toBe(42);
    });

    it("returns the target when the callback returns null or undefined", () => {
        // docs/php-parity/Stringable/when.json, "when-callback-returns-null"
        expect(Utils.conditionableWhen(target, true, () => null, null)).toBe(
            target,
        );
        // JS-only: PHP has no undefined; it is read as the null that `??` replaces with the target.
        expect(
            Utils.conditionableWhen(target, true, () => undefined, null),
        ).toBe(target);
    });

    it("passes the resolved value to the default", () => {
        // docs/php-parity/Stringable/when.json, "when-default-receives-value"
        expect(Utils.conditionableWhen(target, 0, ran, resolved)).toBe(0);
        // docs/php-parity/Stringable/when.json, "when-closure-condition-default-value"
        expect(Utils.conditionableWhen(target, () => 0, ran, resolved)).toBe(0);
    });

    it("resolves a closure condition with the target", () => {
        // docs/php-parity/Stringable/when.json, "when-closure-condition-receives-instance"
        const condition = (received: unknown) =>
            received === target ? "same instance" : "";

        expect(Utils.conditionableWhen(target, condition, resolved, null)).toBe(
            "same instance",
        );
    });

    it("passes the target to the callback", () => {
        // docs/php-parity/Stringable/when.json, "when-callback-receives-instance"
        const callback = vi.fn();

        Utils.conditionableWhen(target, 2, callback, null);

        expect(callback.mock.calls[0]?.[0]).toBe(target);
        expect(callback).toHaveBeenCalledWith(target, 2);
    });

    it("treats a class condition as a value", () => {
        // docs/php-parity/Stringable/when.json, "when-class-name-condition-is-value"
        expect(Utils.conditionableWhen(target, Panel, resolved, fallback)).toBe(
            Panel,
        );
    });

    it("does not call a callable string condition", () => {
        // docs/php-parity/Collection/when.json, "C32-H-when-callable-string-value-not-invoked"
        expect(Utils.conditionableWhen(target, "strlen", resolved, null)).toBe(
            "strlen",
        );
    });

    it("returns the target when no branch runs", () => {
        // docs/php-parity/Collection/when.json, "C32-H-when-php-falsy-values"
        expect(Utils.conditionableWhen(target, "0", ran, null)).toBe(target);
        expect(Utils.conditionableWhen(target, [], ran, undefined)).toBe(
            target,
        );
    });

    it("does not call a PHP-falsy default", () => {
        // JS-only: PHP rejects these at the parameter's type; the trait's `elseif ($default)` skips them.
        expect(Utils.conditionableWhen(target, false, ran, "0")).toBe(target);
        expect(Utils.conditionableWhen(target, false, ran, [])).toBe(target);
    });

    it("throws for a truthy default that is not a function", () => {
        // JS-only: PHP rejects it at the parameter's type, so the message takes the null callback's shape.
        expect(() =>
            Utils.conditionableWhen(target, false, ran, "nope"),
        ).toThrow(new Error("Value of type string is not callable"));
    });

    it("calls a class handed as the callback", () => {
        // JS-only: a class is a function here, and calling it throws the native TypeError.
        expect(() =>
            Utils.conditionableWhen(target, true, Panel, null),
        ).toThrow(/without .new./);
    });
});

describe("conditionableUnless", () => {
    // docs/php-parity/Stringable/unless.json, "unless-falsy-string-zero", "unless-falsy-empty-string",
    // "unless-falsy-int-zero", "unless-falsy-float-zero", "unless-falsy-negative-float-zero",
    // "unless-falsy-empty-array", "unless-falsy-null", "unless-falsy-false"
    it.each(falsy)(
        "runs the callback for the falsy %s",
        (_label, condition) => {
            expect(
                Utils.conditionableUnless(target, condition, ran, fallback),
            ).toBe("ran");
        },
    );

    // docs/php-parity/Stringable/unless.json, "unless-falsy-empty-array"
    it.each(emptyArrays)(
        "runs the callback for an empty %s",
        (_label, condition) => {
            expect(
                Utils.conditionableUnless(target, condition, ran, fallback),
            ).toBe("ran");
        },
    );

    // docs/php-parity/Stringable/unless.json, "unless-truthy-string-double-zero",
    // "unless-truthy-string-zero-point-zero", "unless-truthy-space", "unless-truthy-nan",
    // "unless-truthy-array-of-zero", "unless-truthy-object"
    it.each(truthy)(
        "runs the default for the truthy %s",
        (_label, condition) => {
            expect(
                Utils.conditionableUnless(target, condition, ran, fallback),
            ).toBe("default");
        },
    );

    it("throws for a null callback it would run", () => {
        // docs/php-parity/Stringable/unless.json, "unless-null-callback-throws"
        expect(() =>
            Utils.conditionableUnless(target, false, null, null),
        ).toThrow(new Error("Value of type null is not callable"));
    });

    it("returns the target for a null callback it would not run", () => {
        // docs/php-parity/Stringable/unless.json, "unless-null-callback-untaken"
        expect(Utils.conditionableUnless(target, true, null, null)).toBe(
            target,
        );
    });

    it("returns the callback's scalar", () => {
        // docs/php-parity/Stringable/unless.json, "unless-callback-returns-scalar"
        expect(
            Utils.conditionableUnless(target, false, () => false, null),
        ).toBe(false);
        expect(Utils.conditionableUnless(target, false, () => 42, null)).toBe(
            42,
        );
    });

    it("returns the target when the callback returns null", () => {
        // docs/php-parity/Stringable/unless.json, "unless-callback-returns-null"
        expect(Utils.conditionableUnless(target, false, () => null, null)).toBe(
            target,
        );
    });

    it("passes the target to the callback", () => {
        // docs/php-parity/Stringable/unless.json, "unless-callback-receives-instance"
        const callback = vi.fn();

        Utils.conditionableUnless(target, 0, callback, null);

        expect(callback.mock.calls[0]?.[0]).toBe(target);
        expect(callback).toHaveBeenCalledWith(target, 0);
    });

    it("passes the resolved value to the default", () => {
        // docs/php-parity/Stringable/unless.json, "unless-default-receives-value"
        expect(Utils.conditionableUnless(target, 1, ran, resolved)).toBe(1);
        // docs/php-parity/Stringable/unless.json, "unless-closure-condition-default-value"
        expect(Utils.conditionableUnless(target, () => 1, ran, resolved)).toBe(
            1,
        );
    });

    it("resolves a closure condition with the target", () => {
        // docs/php-parity/Stringable/unless.json, "unless-closure-condition-receives-instance"
        const condition = (received: unknown) =>
            received === target ? "0" : "other instance";

        expect(
            Utils.conditionableUnless(target, condition, resolved, null),
        ).toBe("0");
    });

    it("treats a class condition as a value", () => {
        // docs/php-parity/Stringable/unless.json, "unless-class-name-condition-is-value"
        expect(Utils.conditionableUnless(target, Panel, ran, resolved)).toBe(
            Panel,
        );
    });

    it("runs the callback for the Collection rows' falsy values", () => {
        // docs/php-parity/Collection/unless.json, "C32-H-unless-php-falsy-values"
        expect(Utils.conditionableUnless(target, "0", ran, null)).toBe("ran");
        expect(Utils.conditionableUnless(target, [], ran, null)).toBe("ran");
    });

    it("throws as the Collection row does for a null callback", () => {
        // docs/php-parity/Collection/unless.json, "C32-H-unless-null-callback-throws"
        expect(() =>
            Utils.conditionableUnless(target, false, null, undefined),
        ).toThrow(new Error("Value of type null is not callable"));
    });

    it("throws for a truthy default that is not a function", () => {
        // JS-only: PHP rejects it at the parameter's type, so the message takes the null callback's shape.
        expect(() => Utils.conditionableUnless(target, true, ran, 5)).toThrow(
            new Error("Value of type int is not callable"),
        );
    });
});

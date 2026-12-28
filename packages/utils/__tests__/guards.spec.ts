import vm from "node:vm";

import * as Utils from "@tolki/utils";
import { afterEach, describe, expect, expectTypeOf, it, vi } from "vitest";

import { farList } from "../../arr/__tests__/missing-index-rows.js";
import { carbon, dateZones } from "./date-rows.js";
import { mutes, Text, textRows } from "./text-rows.js";
import { transcript } from "./transcript.js";

const dateRows = transcript("Collection/date-as-text");

// The tests of a worker share the setting.
afterEach(() => Utils.setDateTimezone(null));

describe("Utils", () => {
    describe("isArray", () => {
        it("returns true for arrays", () => {
            expect(Utils.isArray([1, 2, 3])).toBe(true);
            expect(Utils.isArray([])).toBe(true);
        });

        it("returns false for non-array values", () => {
            expect(Utils.isArray("hello")).toBe(false);
            expect(Utils.isArray(123)).toBe(false);
            expect(Utils.isArray({})).toBe(false);
            expect(Utils.isArray(null)).toBe(false);
            expect(Utils.isArray(undefined)).toBe(false);
        });
    });

    describe("isObject", () => {
        it("returns true for objects", () => {
            expect(Utils.isObject({})).toBe(true);
            expect(Utils.isObject({ a: 1 })).toBe(true);
        });

        it("returns false for non-object values", () => {
            expect(Utils.isObject("hello")).toBe(false);
            expect(Utils.isObject(123)).toBe(false);
            expect(Utils.isObject([])).toBe(false);
            expect(Utils.isObject(null)).toBe(false);
            expect(Utils.isObject(undefined)).toBe(false);
        });
    });

    describe("isPlainObject", () => {
        it("returns true for an object literal and a null-prototype object", () => {
            // JS-only: a prototype check; PHP has no plain-object type to compare against.
            expect(Utils.isPlainObject({ a: 1 })).toBe(true);
            expect(Utils.isPlainObject(Object.create(null))).toBe(true);
        });

        it("returns false for arrays, class instances, built-ins and non-objects", () => {
            // JS-only: a prototype check; PHP has no plain-object type to compare against.
            class Point {}

            expect(Utils.isPlainObject([1, 2])).toBe(false);
            expect(Utils.isPlainObject(new Point())).toBe(false);
            expect(Utils.isPlainObject(new Date())).toBe(false);
            expect(Utils.isPlainObject(new Map())).toBe(false);
            expect(Utils.isPlainObject(null)).toBe(false);
            expect(Utils.isPlainObject("a")).toBe(false);
        });

        it("returns true for a plain object of another realm", () => {
            // JS-only: PHP has no realms; an iframe or Node's vm has an Object.prototype of its own.
            for (const source of [
                "({ a: 1 })",
                "Object.create(null)",
                "JSON.parse('{}')",
            ]) {
                expect(Utils.isPlainObject(vm.runInNewContext(source))).toBe(
                    true,
                );
            }
        });

        it("returns false for anything else of another realm", () => {
            // JS-only: PHP has no realms; an iframe or Node's vm has an Object.prototype of its own.
            for (const source of [
                "new (class Point {})()",
                "new Date(0)",
                "new Map()",
                "[1, 2]",
                "Object.create({ a: 1 })",
            ]) {
                expect(Utils.isPlainObject(vm.runInNewContext(source))).toBe(
                    false,
                );
            }
        });

        it("returns false for an object that inherits from a hand-made one", () => {
            // JS-only: PHP has no prototypes.
            const bare = Object.create(null) as object;
            const labelled = Object.assign(Object.create(null), {
                toString: () => "a",
            }) as object;

            expect(Utils.isPlainObject(Object.create({ a: 1 }))).toBe(false);
            expect(Utils.isPlainObject(Object.create(bare))).toBe(false);
            expect(Utils.isPlainObject(Object.create(labelled))).toBe(false);
        });

        it("returns false when the hand-made parent borrows the built-in toString()", () => {
            // JS-only: PHP has no prototypes, so nothing there can borrow a method.
            for (const toString of [
                Object.prototype.toString,
                vm.runInNewContext("({}).toString") as () => string,
            ]) {
                const parent = Object.assign(Object.create(null), {
                    toString,
                }) as object;

                expect(Utils.isPlainObject(Object.create(parent))).toBe(false);
            }
        });

        it("returns false when the parent's toString() inherits nothing or no root", () => {
            // JS-only: PHP has no prototypes, so a function there cannot lose its own.
            for (const above of [null, Object.create(null) as object]) {
                const parent = Object.assign(Object.create(null), {
                    toString: Object.setPrototypeOf(() => "a", above) as object,
                }) as object;

                expect(Utils.isPlainObject(Object.create(parent))).toBe(false);
            }
        });
    });

    describe("isBuiltInToString", () => {
        // JS-only: PHP has no realms, and no toString() that every object inherits.
        it("returns true for Object.prototype's toString of any realm", () => {
            const foreign: unknown = vm.runInNewContext("({}).toString");

            expect(Utils.isBuiltInToString(Object.prototype.toString)).toBe(
                true,
            );
            expect(Utils.isBuiltInToString(foreign)).toBe(true);
        });

        it("returns false for any other toString and for a non-function", () => {
            const foreign: unknown = vm.runInNewContext("[].toString");

            for (const value of [
                () => "a",
                async () => "a",
                Date.prototype.toString,
                Function.prototype.toString,
                foreign,
                undefined,
                "toString",
            ]) {
                expect(Utils.isBuiltInToString(value)).toBe(false);
            }
        });

        it("returns false for a function that inherits nothing", () => {
            const bare: unknown = Object.setPrototypeOf(() => "a", null);

            expect(Utils.isBuiltInToString(bare)).toBe(false);
        });
    });

    describe("isEnumCase", () => {
        it("returns true for a case @tolki/enum builds", () => {
            // JS-only: the shape defineEnum's from() and cases() build, where a PHP enum case is an
            // object of its enum's class.
            expect(
                Utils.isEnumCase({ value: 2, backed: true, name: "B" }),
            ).toBe(true);
            expect(
                Utils.isEnumCase({ value: "A", backed: false, name: "A" }),
            ).toBe(true);
        });

        it("returns false without an own string name and an own string or number value", () => {
            // JS-only: the shape defineEnum's from() and cases() build, where a PHP enum case is an
            // object of its enum's class.
            class Case {
                name = "A";
                value = 1;
            }

            expect(Utils.isEnumCase({ value: 1 })).toBe(false);
            expect(Utils.isEnumCase({ name: 1, value: 1 })).toBe(false);
            expect(Utils.isEnumCase({ name: "A" })).toBe(false);
            expect(Utils.isEnumCase({ name: "A", value: null })).toBe(false);
            expect(Utils.isEnumCase(new Case())).toBe(false);
            expect(Utils.isEnumCase("A")).toBe(false);
        });
    });

    describe("isObjectAny", () => {
        it("returns true for types that return typeof as 'object'", () => {
            expect(Utils.isObjectAny({})).toBe(true);
            expect(Utils.isObjectAny({ a: 1 })).toBe(true);
            expect(Utils.isObjectAny([1, 2, 3])).toBe(true);
            expect(Utils.isObjectAny([])).toBe(true);
            expect(Utils.isObjectAny(new Date())).toBe(true);
            expect(Utils.isObjectAny(null)).toBe(true); // typeof null is 'object'
        });

        it("returns false for non-object and non-array values", () => {
            expect(Utils.isObjectAny("hello")).toBe(false);
            expect(Utils.isObjectAny(123)).toBe(false);
            expect(Utils.isObjectAny(undefined)).toBe(false);
        });
    });

    describe("isTruthyObject", () => {
        it("returns true for non-null, non-undefined objects", () => {
            expect(Utils.isTruthyObject({})).toBe(true);
            expect(Utils.isTruthyObject({ a: 1 })).toBe(true);
            expect(Utils.isTruthyObject([1, 2, 3])).toBe(true);
            expect(Utils.isTruthyObject([])).toBe(true);
            expect(Utils.isTruthyObject(new Date())).toBe(true);
        });

        it("returns false for null, undefined, and non-object values", () => {
            expect(Utils.isTruthyObject(null)).toBe(false);
            expect(Utils.isTruthyObject(undefined)).toBe(false);
            expect(Utils.isTruthyObject("hello")).toBe(false);
            expect(Utils.isTruthyObject(123)).toBe(false);
        });
    });

    describe("isPrototypeObject", () => {
        it("returns true for intrinsic and class prototypes", () => {
            expect(Utils.isPrototypeObject(Object.prototype)).toBe(true);
            expect(Utils.isPrototypeObject(Array.prototype)).toBe(true);
            expect(Utils.isPrototypeObject(Function.prototype)).toBe(true);
            expect(Utils.isPrototypeObject(Map.prototype)).toBe(true);

            class Example {}
            expect(Utils.isPrototypeObject(Example.prototype)).toBe(true);
        });

        it("returns false for ordinary values and constructor look-alikes", () => {
            expect(Utils.isPrototypeObject({})).toBe(false);
            expect(Utils.isPrototypeObject([])).toBe(false);
            expect(Utils.isPrototypeObject(Object.create(null))).toBe(false);
            expect(Utils.isPrototypeObject(null)).toBe(false);
            expect(Utils.isPrototypeObject(undefined)).toBe(false);
            expect(Utils.isPrototypeObject(123)).toBe(false);
            expect(Utils.isPrototypeObject("Object.prototype")).toBe(false);
            // Own "constructor" keys that do not point back are not prototypes.
            expect(Utils.isPrototypeObject({ constructor: Object })).toBe(
                false,
            );
            expect(Utils.isPrototypeObject({ constructor: 1 })).toBe(false);
        });
    });

    describe("isString", () => {
        it("returns true for strings", () => {
            expect(Utils.isString("hello")).toBe(true);
            expect(Utils.isString("")).toBe(true);
        });

        it("returns false for non-string values", () => {
            expect(Utils.isString(123)).toBe(false);
            expect(Utils.isString({})).toBe(false);
            expect(Utils.isString([])).toBe(false);
            expect(Utils.isString(null)).toBe(false);
            expect(Utils.isString(undefined)).toBe(false);
        });
    });

    describe("isStringable", () => {
        it("returns true for stringable values", () => {
            expect(Utils.isStringable("hello")).toBe(true);
            expect(Utils.isStringable(123)).toBe(true);
            expect(Utils.isStringable({ toString: () => "custom" })).toBe(true);
        });

        it("returns false for non-stringable values", () => {
            expect(Utils.isStringable({})).toBe(true);
            expect(Utils.isStringable([])).toBe(false);
            expect(Utils.isStringable(null)).toBe(false);
            expect(Utils.isStringable(undefined)).toBe(false);
        });
    });

    describe("isNumber", () => {
        it("returns true for numbers", () => {
            expect(Utils.isNumber(123)).toBe(true);
            expect(Utils.isNumber(0)).toBe(true);
            expect(Utils.isNumber(-45.67)).toBe(true);
        });

        it("returns false for non-number values", () => {
            expect(Utils.isNumber("hello")).toBe(false);
            expect(Utils.isNumber({})).toBe(false);
            expect(Utils.isNumber([])).toBe(false);
            expect(Utils.isNumber(null)).toBe(false);
            expect(Utils.isNumber(undefined)).toBe(false);
        });
    });

    describe("isInteger", () => {
        it("returns true for integers", () => {
            expect(Utils.isInteger(123)).toBe(true);
            expect(Utils.isInteger(0)).toBe(true);
            expect(Utils.isInteger(-45)).toBe(true);
        });

        it("returns false for non-integer values", () => {
            expect(Utils.isInteger(45.67)).toBe(false);
            expect(Utils.isInteger("hello")).toBe(false);
            expect(Utils.isInteger({})).toBe(false);
            expect(Utils.isInteger([])).toBe(false);
            expect(Utils.isInteger(null)).toBe(false);
            expect(Utils.isInteger(undefined)).toBe(false);
        });
    });

    describe("isSafeInteger", () => {
        it("returns true for integers a number holds exactly, up to Number.MAX_SAFE_INTEGER either way", () => {
            expect(Utils.isSafeInteger(0)).toBe(true);
            expect(Utils.isSafeInteger(-45)).toBe(true);
            expect(Utils.isSafeInteger(Number.MAX_SAFE_INTEGER)).toBe(true);
            expect(Utils.isSafeInteger(Number.MIN_SAFE_INTEGER)).toBe(true);
        });

        it("returns false past the safe range and for non-integer values", () => {
            expect(Utils.isSafeInteger(Number.MAX_SAFE_INTEGER + 1)).toBe(
                false,
            );
            expect(Utils.isSafeInteger(Number.MIN_SAFE_INTEGER - 1)).toBe(
                false,
            );
            expect(Utils.isSafeInteger(1e19)).toBe(false);
            expect(Utils.isSafeInteger(1.5)).toBe(false);
            expect(Utils.isSafeInteger(Infinity)).toBe(false);
            expect(Utils.isSafeInteger(NaN)).toBe(false);
            expect(Utils.isSafeInteger(10n)).toBe(false);
            expect(Utils.isSafeInteger("1")).toBe(false);
            expect(Utils.isSafeInteger(null)).toBe(false);
            expect(Utils.isSafeInteger(undefined)).toBe(false);
        });

        it("narrows the value to a number", () => {
            const value: unknown = 7;

            if (Utils.isSafeInteger(value)) {
                expectTypeOf(value).toEqualTypeOf<number>();
            }
        });
    });

    describe("isFloat", () => {
        it("returns true for floats", () => {
            expect(Utils.isFloat(45.67)).toBe(true);
            expect(Utils.isFloat(-0.123)).toBe(true);
        });

        it("returns false for non-float values", () => {
            expect(Utils.isFloat(123)).toBe(false);
            expect(Utils.isFloat("hello")).toBe(false);
            expect(Utils.isFloat({})).toBe(false);
            expect(Utils.isFloat([])).toBe(false);
            expect(Utils.isFloat(null)).toBe(false);
            expect(Utils.isFloat(undefined)).toBe(false);
        });
    });

    describe("isPhpInt", () => {
        it("answers true for an integer PHP holds as an int, and false for a float it holds, -0 included", () => {
            // docs/php-parity/Php/get_debug_type.json, "C32-A-debug-type-float-past-int-range"
            expect(
                [2 ** 62, -(2 ** 63), 0, 7].map((value) =>
                    Utils.isPhpInt(value),
                ),
            ).toEqual([true, true, true, true]);
            expect(
                [1e19, -1e19, 2 ** 63, -0, 1.5, NaN, "1"].map((value) =>
                    Utils.isPhpInt(value),
                ),
            ).toEqual([false, false, false, false, false, false, false]);
        });
    });

    describe("isPositiveNumber", () => {
        it("returns true for positive numbers", () => {
            expect(Utils.isPositiveNumber(123)).toBe(true);
            expect(Utils.isPositiveNumber(0.1)).toBe(true);
            expect(Utils.isPositiveNumber(0)).toBe(true);
        });

        it("returns false for zero, negative numbers, and non-number values", () => {
            expect(Utils.isPositiveNumber(-45)).toBe(false);
            expect(Utils.isPositiveNumber("hello")).toBe(false);
            expect(Utils.isPositiveNumber({})).toBe(false);
            expect(Utils.isPositiveNumber([])).toBe(false);
            expect(Utils.isPositiveNumber(null)).toBe(false);
            expect(Utils.isPositiveNumber(undefined)).toBe(false);
        });
    });

    describe("isNegativeNumber", () => {
        it("returns true for negative numbers", () => {
            expect(Utils.isNegativeNumber(-123)).toBe(true);
            expect(Utils.isNegativeNumber(-0.1)).toBe(true);
        });

        it("returns false for zero, positive numbers, and non-number values", () => {
            expect(Utils.isNegativeNumber(0)).toBe(false);
            expect(Utils.isNegativeNumber(45)).toBe(false);
            expect(Utils.isNegativeNumber("hello")).toBe(false);
            expect(Utils.isNegativeNumber({})).toBe(false);
            expect(Utils.isNegativeNumber([])).toBe(false);
            expect(Utils.isNegativeNumber(null)).toBe(false);
            expect(Utils.isNegativeNumber(undefined)).toBe(false);
        });
    });

    describe("isBoolean", () => {
        it("returns true for boolean values", () => {
            expect(Utils.isBoolean(true)).toBe(true);
            expect(Utils.isBoolean(false)).toBe(true);
        });

        it("returns false for non-boolean values", () => {
            expect(Utils.isBoolean("hello")).toBe(false);
            expect(Utils.isBoolean(123)).toBe(false);
            expect(Utils.isBoolean({})).toBe(false);
            expect(Utils.isBoolean([])).toBe(false);
            expect(Utils.isBoolean(null)).toBe(false);
            expect(Utils.isBoolean(undefined)).toBe(false);
        });
    });

    describe("isFunction", () => {
        it("returns true for functions", () => {
            expect(Utils.isFunction(() => {})).toBe(true);
            expect(Utils.isFunction(function () {})).toBe(true);
        });

        it("returns false for non-function values", () => {
            expect(Utils.isFunction("hello")).toBe(false);
            expect(Utils.isFunction(123)).toBe(false);
            expect(Utils.isFunction({})).toBe(false);
            expect(Utils.isFunction([])).toBe(false);
            expect(Utils.isFunction(null)).toBe(false);
            expect(Utils.isFunction(undefined)).toBe(false);
        });
    });

    describe("isUndefined", () => {
        it("returns true for undefined", () => {
            expect(Utils.isUndefined(undefined)).toBe(true);
        });

        it("returns false for defined values", () => {
            expect(Utils.isUndefined("hello")).toBe(false);
            expect(Utils.isUndefined(123)).toBe(false);
            expect(Utils.isUndefined({})).toBe(false);
            expect(Utils.isUndefined([])).toBe(false);
            expect(Utils.isUndefined(null)).toBe(false);
        });
    });

    describe("isSymbol", () => {
        it("returns true for symbols", () => {
            expect(Utils.isSymbol(Symbol("test"))).toBe(true);
        });

        it("returns false for non-symbol values", () => {
            expect(Utils.isSymbol("hello")).toBe(false);
            expect(Utils.isSymbol(123)).toBe(false);
            expect(Utils.isSymbol({})).toBe(false);
            expect(Utils.isSymbol([])).toBe(false);
            expect(Utils.isSymbol(null)).toBe(false);
            expect(Utils.isSymbol(undefined)).toBe(false);
        });
    });

    describe("isNull", () => {
        it("returns true for null", () => {
            expect(Utils.isNull(null)).toBe(true);
        });

        it("returns false for non-null values", () => {
            expect(Utils.isNull("hello")).toBe(false);
            expect(Utils.isNull(123)).toBe(false);
            expect(Utils.isNull({})).toBe(false);
            expect(Utils.isNull([])).toBe(false);
            expect(Utils.isNull(undefined)).toBe(false);
        });
    });

    describe("isMap", () => {
        it("returns true for Map instances", () => {
            expect(Utils.isMap(new Map())).toBe(true);
            const map = new Map();
            map.set("a", 1);
            expect(Utils.isMap(map)).toBe(true);
        });

        it("returns false for non-Map values", () => {
            expect(Utils.isMap({})).toBe(false);
            expect(Utils.isMap([])).toBe(false);
            expect(Utils.isMap("hello")).toBe(false);
            expect(Utils.isMap(123)).toBe(false);
            expect(Utils.isMap(null)).toBe(false);
            expect(Utils.isMap(undefined)).toBe(false);
        });
    });

    describe("isSet", () => {
        it("returns true for Set instances", () => {
            expect(Utils.isSet(new Set())).toBe(true);
            const set = new Set();
            set.add(1);
            expect(Utils.isSet(set)).toBe(true);
        });

        it("returns false for non-Set values", () => {
            expect(Utils.isSet({})).toBe(false);
            expect(Utils.isSet([])).toBe(false);
            expect(Utils.isSet("hello")).toBe(false);
            expect(Utils.isSet(123)).toBe(false);
            expect(Utils.isSet(null)).toBe(false);
            expect(Utils.isSet(undefined)).toBe(false);
        });
    });

    describe("isFluentString", () => {
        /** The members that tell the Stringable of @tolki/str from any other object with a text. */
        const members = {
            toString: () => "a",
            afterLast: () => "a",
            beforeLast: () => "a",
            squish: () => "a",
        };

        it("is true for an object with the members of a Stringable", () => {
            // JS-only: PHP asks instanceof, where a second installed copy of @tolki/str has another class.
            expect(Utils.isFluentString(members)).toBe(true);
        });

        it.each(Object.keys(members))("is false without %s()", (member) => {
            expect(
                Utils.isFluentString({ ...members, [member]: undefined }),
            ).toBe(false);
        });

        it("is false for any other value", () => {
            for (const value of ["a", 1, null, undefined, ["a"], new Date(0)]) {
                expect(Utils.isFluentString(value)).toBe(false);
            }

            expect(Utils.isFluentString(new Text("a"))).toBe(false);
        });
    });

    describe("hasOwnToString", () => {
        it("is true for an object with a toString() of its own, as PHP casts one with __toString()", () => {
            // docs/php-parity/Collection/implode.json, "C32-H-implode-object-pieces"
            expect(Utils.hasOwnToString(new Text("a"))).toBe(true);
            expect(Utils.hasOwnToString({ toString: () => "a" })).toBe(true);
            // JS-only: a RegExp has no counterpart in PHP.
            expect(Utils.hasOwnToString(/a/)).toBe(true);
        });

        it("is true for a Date, which stands for Laravel's Carbon", () => {
            // docs/php-parity/Php/carbon-text.json, "string-utc"
            expect(Utils.hasOwnToString(new Date(0))).toBe(true);
            // JS-only: Carbon has no invalid date, and PHP has no Symbol.toStringTag for a class to set.
            class Stamp extends Date {
                readonly [Symbol.toStringTag] = "Stamp";
            }

            expect(Utils.hasOwnToString(new Date(NaN))).toBe(true);
            expect(Utils.hasOwnToString(new Stamp(0))).toBe(true);
        });

        it("is false for any other value", () => {
            class Textless {}

            // docs/php-parity/Collection/implode.json, "C32-H-implode-object-pieces" for an object without a text.
            for (const value of [
                new Textless(),
                { a: 1 },
                { toString: "a" },
                Object.create(null),
                new Map(),
                [1],
                () => "a",
                "a",
                1,
                null,
                undefined,
            ]) {
                expect(Utils.hasOwnToString(value)).toBe(false);
            }
        });

        it("gives an object of another realm the same answer", () => {
            // JS-only: PHP has no realms; an iframe or Node's vm gives an object other built-ins than this one's.
            for (const [source, answer] of [
                ["({})", false],
                ["new (class Bare {})()", false],
                ["new Date(0)", true],
                ["({ toString() { return 'a'; } })", true],
                ["new (class { toString() { return 'a'; } })()", true],
            ] as const) {
                expect(Utils.hasOwnToString(vm.runInNewContext(source))).toBe(
                    answer,
                );
            }
        });

        it("is true for a toString() on an object that inherits nothing", () => {
            // JS-only: PHP has no prototypes, so only a JS object can hold a method and inherit nothing.
            const bare = Object.assign(Object.create(null), {
                toString: () => "a",
            }) as object;

            expect(Utils.hasOwnToString(bare)).toBe(true);
            expect(Utils.hasOwnToString(Object.create(bare))).toBe(true);
        });

        it("is true for a toString() that itself inherits nothing", () => {
            // JS-only: PHP has no prototypes, so a method there cannot lose its own.
            const toString: unknown = Object.setPrototypeOf(() => "a", null);

            expect(Utils.hasOwnToString({ toString })).toBe(true);
        });
    });

    describe("isDate", () => {
        it("is true for a Date, an invalid one and one of a subclass", () => {
            // JS-only: PHP has a DateTime in place of a Date.
            class Day extends Date {
                get [Symbol.toStringTag](): string {
                    return "Day";
                }
            }

            expect(Utils.isDate(new Date(0))).toBe(true);
            expect(Utils.isDate(new Date(Number.NaN))).toBe(true);
            expect(Utils.isDate(new Day(0))).toBe(true);
        });

        it("is true for a Date of another realm", () => {
            // JS-only: PHP has no realms, so the dates come from Node's vm.
            expect(Utils.isDate(vm.runInNewContext("new Date(0)"))).toBe(true);
            expect(
                Utils.isDate(vm.runInNewContext("new (class extends Date {})")),
            ).toBe(true);
        });

        it("is false for an object that only takes the name of a Date", () => {
            // JS-only: any class can set Symbol.toStringTag, but only a Date has a time to read.
            expect(Utils.isDate({ [Symbol.toStringTag]: "Date" })).toBe(false);
        });

        it("is false for every other value", () => {
            // JS-only: PHP has a DateTime in place of a Date.
            expect(
                [
                    0,
                    "2026-01-01",
                    true,
                    null,
                    undefined,
                    Date,
                    [],
                    {},
                    new Map(),
                ].map((value) => Utils.isDate(value)),
            ).toEqual(Array.from({ length: 9 }, () => false));
        });
    });

    describe("isIterable", () => {
        it("returns true for iterable values", () => {
            expect(Utils.isIterable([1, 2, 3])).toBe(true);
            expect(Utils.isIterable(new Set([1, 2]))).toBe(true);
            expect(Utils.isIterable(new Map())).toBe(true);
            expect(Utils.isIterable([1, 2][Symbol.iterator]())).toBe(true);
            expect(
                Utils.isIterable(
                    (function* () {
                        yield 1;
                    })(),
                ),
            ).toBe(true);
        });

        it("returns false for strings so they stay scalar values", () => {
            expect(Utils.isIterable("hello")).toBe(false);
            expect(Utils.isIterable("")).toBe(false);
        });

        it("returns false for non-iterable values", () => {
            expect(Utils.isIterable({ a: 1 })).toBe(false);
            expect(Utils.isIterable(123)).toBe(false);
            expect(Utils.isIterable(true)).toBe(false);
            expect(Utils.isIterable(null)).toBe(false);
            expect(Utils.isIterable(undefined)).toBe(false);
            expect(Utils.isIterable(new WeakMap())).toBe(false);
        });
    });

    describe("isWeakMap", () => {
        it("returns true for WeakMap instances", () => {
            expect(Utils.isWeakMap(new WeakMap())).toBe(true);
            const weakMap = new WeakMap();
            weakMap.set({}, 1);
            expect(Utils.isWeakMap(weakMap)).toBe(true);
        });

        it("returns false for non-WeakMap values", () => {
            expect(Utils.isWeakMap({})).toBe(false);
            expect(Utils.isWeakMap([])).toBe(false);
            expect(Utils.isWeakMap("hello")).toBe(false);
            expect(Utils.isWeakMap(123)).toBe(false);
            expect(Utils.isWeakMap(null)).toBe(false);
            expect(Utils.isWeakMap(undefined)).toBe(false);
        });
    });

    describe("isWeakSet", () => {
        it("returns true for WeakSet instances", () => {
            expect(Utils.isWeakSet(new WeakSet())).toBe(true);
            const weakSet = new WeakSet();
            weakSet.add({});
            expect(Utils.isWeakSet(weakSet)).toBe(true);
        });

        it("returns false for non-WeakSet values", () => {
            expect(Utils.isWeakSet({})).toBe(false);
            expect(Utils.isWeakSet([])).toBe(false);
            expect(Utils.isWeakSet("hello")).toBe(false);
            expect(Utils.isWeakSet(123)).toBe(false);
            expect(Utils.isWeakSet(null)).toBe(false);
            expect(Utils.isWeakSet(undefined)).toBe(false);
        });
    });

    describe("isFalsy", () => {
        it("returns true for falsy values", () => {
            expect(Utils.isFalsy(false)).toBe(true);
            expect(Utils.isFalsy(0)).toBe(true);
            expect(Utils.isFalsy("")).toBe(true);
            expect(Utils.isFalsy(null)).toBe(true);
            expect(Utils.isFalsy(undefined)).toBe(true);
            expect(Utils.isFalsy(NaN)).toBe(true);
            expect(Utils.isFalsy({})).toBe(true);
            expect(Utils.isFalsy([])).toBe(true);
            expect(Utils.isFalsy(new Map())).toBe(true);
            expect(Utils.isFalsy(new Set())).toBe(true);
        });

        it("returns false for truthy values", () => {
            expect(Utils.isFalsy(true)).toBe(false);
            expect(Utils.isFalsy(123)).toBe(false);
            expect(Utils.isFalsy(-123)).toBe(false);
            expect(Utils.isFalsy(12.5)).toBe(false);
            expect(Utils.isFalsy("hello")).toBe(false);
            expect(Utils.isFalsy({ a: 1 })).toBe(false);
            expect(Utils.isFalsy([1, 2, 3])).toBe(false);
            expect(Utils.isFalsy(new Map([["a", 1]]))).toBe(false);
            expect(Utils.isFalsy(new Set([1]))).toBe(false);
            expect(Utils.isFalsy(() => {})).toBe(false);
            expect(Utils.isFalsy(Symbol("test"))).toBe(false);
        });

        it("reads a list without an item as an empty one", () => {
            // docs/php-parity/Collection/filter.json, "Collection::filter() falsy set": an empty array is falsy.
            expect(Utils.isFalsy(new Array(3))).toBe(true);
            expect(Utils.isFalsy(listOf({ 2: 0 }))).toBe(false);
            expect(Utils.isFalsy([undefined])).toBe(false);
        });
    });

    describe("isTruthy", () => {
        it("returns true for truthy values", () => {
            expect(Utils.isTruthy(true)).toBe(true);
            expect(Utils.isTruthy(123)).toBe(true);
            expect(Utils.isTruthy(-123)).toBe(true);
            expect(Utils.isTruthy(12.5)).toBe(true);
            expect(Utils.isTruthy("hello")).toBe(true);
            expect(Utils.isTruthy({ a: 1 })).toBe(true);
            expect(Utils.isTruthy([1, 2, 3])).toBe(true);
            expect(Utils.isTruthy(new Map([["a", 1]]))).toBe(true);
            expect(Utils.isTruthy(new Set([1]))).toBe(true);
        });

        it("returns false for falsy values", () => {
            expect(Utils.isTruthy(false)).toBe(false);
            expect(Utils.isTruthy(0)).toBe(false);
            expect(Utils.isTruthy("")).toBe(false);
            expect(Utils.isTruthy(null)).toBe(false);
            expect(Utils.isTruthy(undefined)).toBe(false);
            expect(Utils.isTruthy(NaN)).toBe(false);
            expect(Utils.isTruthy({})).toBe(false);
            expect(Utils.isTruthy([])).toBe(false);
            expect(Utils.isTruthy(new Map())).toBe(false);
            expect(Utils.isTruthy(new Set())).toBe(false);
        });
    });

    describe("isPhpFalsy", () => {
        // array_filter's falsy set is narrower than isFalsy's — PHP-verified
        // (docs/php-parity/Collection/filter.json, "Collection::filter() falsy set"): drops
        // "0", "", 0, [], false, null, but keeps "00" and "0.0".
        it("returns true for the exact PHP-falsy set", () => {
            expect(Utils.isPhpFalsy(false)).toBe(true);
            expect(Utils.isPhpFalsy(null)).toBe(true);
            expect(Utils.isPhpFalsy(undefined)).toBe(true);
            expect(Utils.isPhpFalsy(0)).toBe(true);
            expect(Utils.isPhpFalsy("")).toBe(true);
            expect(Utils.isPhpFalsy("0")).toBe(true);
            expect(Utils.isPhpFalsy([])).toBe(true);
            expect(Utils.isPhpFalsy({})).toBe(true);
        });

        it("keeps strings that merely look like zero", () => {
            expect(Utils.isPhpFalsy("00")).toBe(false);
            expect(Utils.isPhpFalsy("0.0")).toBe(false);
        });

        // PHP-verified (docs/php-parity/Php/array_filter.json, "NAN is truthy for array_filter").
        it("keeps NaN, unlike isFalsy", () => {
            expect(Utils.isPhpFalsy(NaN)).toBe(false);
            expect(Utils.isFalsy(NaN)).toBe(true);
        });

        it('keeps the exact string "0" falsy, unlike isFalsy', () => {
            expect(Utils.isPhpFalsy("0")).toBe(true);
            expect(Utils.isFalsy("0")).toBe(false);
        });

        it("keeps whitespace-only strings truthy, unlike isFalsy", () => {
            // PHP only treats the exact empty string as falsy, not
            // whitespace — isFalsy's `.trim() === ""` branch gets this
            // wrong (documented, not fixed, by this task).
            expect(Utils.isPhpFalsy(" ")).toBe(false);
            expect(Utils.isFalsy(" ")).toBe(true);
        });

        it("returns false for other truthy values", () => {
            expect(Utils.isPhpFalsy(1)).toBe(false);
            expect(Utils.isPhpFalsy(-1)).toBe(false);
            expect(Utils.isPhpFalsy("x")).toBe(false);
            expect(Utils.isPhpFalsy([1, 2, 3])).toBe(false);
            expect(Utils.isPhpFalsy({ a: 1 })).toBe(false);
            expect(Utils.isPhpFalsy(true)).toBe(false);
        });

        it("keeps a Date, a RegExp or a class instance truthy however empty, as PHP keeps every object", () => {
            // docs/php-parity/Collection/filter.json, "C32-D-filter-keeps-empty-objects"
            // JS-only: a RegExp has no PHP class; it is an object like any other.
            class Empty {}

            expect(Utils.isPhpFalsy(new Date(0))).toBe(false);
            expect(Utils.isPhpFalsy(/re/)).toBe(false);
            expect(Utils.isPhpFalsy(new Empty())).toBe(false);
        });

        it("reads a Map or a Set as the array it stands for, falsy only when empty", () => {
            // JS-only: a Map or a Set has no PHP type; it stands in for an array, which is falsy only when empty.
            expect(Utils.isPhpFalsy(new Map())).toBe(true);
            expect(Utils.isPhpFalsy(new Set())).toBe(true);
            expect(Utils.isPhpFalsy(new Map([[1, 2]]))).toBe(false);
            expect(Utils.isPhpFalsy(new Set([1]))).toBe(false);
        });

        it("reads a list without an item as the empty array it stands for", () => {
            // docs/php-parity/Collection/filter.json, "Collection::filter() falsy set": PHP drops an empty array.
            expect(Utils.isPhpFalsy(new Array(3))).toBe(true);
            expect(Utils.isPhpFalsy(listOf({ 2: 0 }))).toBe(false);
            expect(Utils.isPhpFalsy([undefined])).toBe(false);
        });

        it("reads an empty list as empty when its class has an item of its own", () => {
            // JS-only: a PHP array has no class, so none can inherit an item.
            class Inheriting extends Array {
                get 0(): string {
                    return "x";
                }
            }

            expect(Utils.isPhpFalsy(new Inheriting())).toBe(true);
        });

        it("reads no more than the first item of a list to find one", () => {
            const list = new Proxy([0, 1, 2], {
                get: (target, key, receiver): unknown => {
                    // JS-only: a list may hold many items, and filter() asks this of each list that it holds.
                    expect(["length", "0"]).toContain(key);

                    return Reflect.get(target, key, receiver);
                },
            });

            expect(Utils.isPhpFalsy(list)).toBe(false);
        });

        it("reads a zero bigint as falsy", () => {
            // JS-only: PHP has no bigint; a zero one is falsy as the integer 0 is.
            expect(Utils.isPhpFalsy(0n)).toBe(true);
            expect(Utils.isPhpFalsy(1n)).toBe(false);
        });

        it("reads a plain object of another realm as PHP reads an array", () => {
            // JS-only: PHP has no realms, so the objects come from Node's vm.
            expect(Utils.isPhpFalsy(vm.runInNewContext("({})"))).toBe(true);
            expect(Utils.isPhpFalsy(vm.runInNewContext("({ a: 0 })"))).toBe(
                false,
            );
        });
    });

    describe("isPhpNumeric", () => {
        // toCssClasses/toCssStyles used `!isNaN(Number(key))` for PHP's is_numeric,
        // which disagreed with real PHP on four of five probed edge cases. PHP-verified
        // in docs/php-parity/Php/is_numeric.json, "is_numeric matrix for CSS-helper keys".
        it("returns true for real PHP-numeric strings", () => {
            expect(Utils.isPhpNumeric("1e3")).toBe(true);
            expect(Utils.isPhpNumeric(" 42")).toBe(true);
            expect(Utils.isPhpNumeric("42 ")).toBe(true);
            expect(Utils.isPhpNumeric(" 42 ")).toBe(true);
            expect(Utils.isPhpNumeric("+42")).toBe(true);
            expect(Utils.isPhpNumeric("-42")).toBe(true);
            expect(Utils.isPhpNumeric("3.14")).toBe(true);
            expect(Utils.isPhpNumeric("-3.14")).toBe(true);
            expect(Utils.isPhpNumeric("1e-3")).toBe(true);
            expect(Utils.isPhpNumeric("1E3")).toBe(true);
            expect(Utils.isPhpNumeric("007")).toBe(true);
            expect(Utils.isPhpNumeric("0")).toBe(true);
            expect(Utils.isPhpNumeric("00")).toBe(true);
            expect(Utils.isPhpNumeric(".5")).toBe(true);
            expect(Utils.isPhpNumeric("5.")).toBe(true);
            expect(Utils.isPhpNumeric("5.5e2")).toBe(true);
            expect(Utils.isPhpNumeric("\t5")).toBe(true);
            expect(Utils.isPhpNumeric("5\n")).toBe(true);
            expect(Utils.isPhpNumeric("\n5\n")).toBe(true);
            expect(Utils.isPhpNumeric("5\t")).toBe(true);
        });

        it("returns false for strings that only look numeric to JS's Number()", () => {
            // Number("") === 0, Number(" ") === 0, Number("0x10") === 16,
            // Number("Infinity") === Infinity — all "numeric" to
            // `!isNaN(Number(x))`, none numeric to PHP's is_numeric.
            expect(Utils.isPhpNumeric("")).toBe(false);
            expect(Utils.isPhpNumeric(" ")).toBe(false);
            expect(Utils.isPhpNumeric("  ")).toBe(false);
            expect(Utils.isPhpNumeric("0x10")).toBe(false);
            expect(Utils.isPhpNumeric("Infinity")).toBe(false);
            expect(Utils.isPhpNumeric("NAN")).toBe(false);
            expect(Utils.isPhpNumeric("INF")).toBe(false);
        });

        it("returns false for non-numeric strings, including near-misses", () => {
            expect(Utils.isPhpNumeric("abc")).toBe(false);
            expect(Utils.isPhpNumeric("1abc")).toBe(false);
            expect(Utils.isPhpNumeric("abc1")).toBe(false);
            expect(Utils.isPhpNumeric("1_000")).toBe(false);
            expect(Utils.isPhpNumeric("0b101")).toBe(false);
            expect(Utils.isPhpNumeric("0o17")).toBe(false);
            expect(Utils.isPhpNumeric("5,5")).toBe(false);
        });

        it("treats any JS number as numeric, matching PHP's int|float", () => {
            expect(Utils.isPhpNumeric(42)).toBe(true);
            expect(Utils.isPhpNumeric(-3.14)).toBe(true);
            expect(Utils.isPhpNumeric(0)).toBe(true);
            expect(Utils.isPhpNumeric(NaN)).toBe(true);
            expect(Utils.isPhpNumeric(Infinity)).toBe(true);
        });

        it("returns false for non-string, non-number values", () => {
            expect(Utils.isPhpNumeric(null)).toBe(false);
            expect(Utils.isPhpNumeric(undefined)).toBe(false);
            expect(Utils.isPhpNumeric(true)).toBe(false);
            expect(Utils.isPhpNumeric(false)).toBe(false);
            expect(Utils.isPhpNumeric([])).toBe(false);
            expect(Utils.isPhpNumeric({})).toBe(false);
        });
    });

    describe("isPrimitive", () => {
        it("returns true for primitive values", () => {
            expect(Utils.isPrimitive("hello")).toBe(true);
            expect(Utils.isPrimitive(123)).toBe(true);
            expect(Utils.isPrimitive(true)).toBe(true);
            expect(Utils.isPrimitive(null)).toBe(true);
            expect(Utils.isPrimitive(undefined)).toBe(true);
            expect(Utils.isPrimitive(Symbol("test"))).toBe(true);
        });

        it("returns false for non-primitive values", () => {
            expect(Utils.isPrimitive({})).toBe(false);
            expect(Utils.isPrimitive([])).toBe(false);
            expect(Utils.isPrimitive(() => {})).toBe(false);
            expect(Utils.isPrimitive(new Map())).toBe(false);
            expect(Utils.isPrimitive(new Set())).toBe(false);
        });
    });

    describe("isNonPrimitive", () => {
        it("returns true for non-primitive values", () => {
            expect(Utils.isNonPrimitive({})).toBe(true);
            expect(Utils.isNonPrimitive([])).toBe(true);
            expect(Utils.isNonPrimitive(() => {})).toBe(true);
            expect(Utils.isNonPrimitive(new Map())).toBe(true);
            expect(Utils.isNonPrimitive(new Set())).toBe(true);
        });

        it("returns false for primitive values", () => {
            expect(Utils.isNonPrimitive("hello")).toBe(false);
            expect(Utils.isNonPrimitive(123)).toBe(false);
            expect(Utils.isNonPrimitive(true)).toBe(false);
            expect(Utils.isNonPrimitive(null)).toBe(false);
            expect(Utils.isNonPrimitive(undefined)).toBe(false);
            expect(Utils.isNonPrimitive(Symbol("test"))).toBe(false);
        });
    });

    describe("isFiniteNumber", () => {
        it("returns true for finite numbers", () => {
            expect(Utils.isFiniteNumber(123)).toBe(true);
            expect(Utils.isFiniteNumber(-45.67)).toBe(true);
            expect(Utils.isFiniteNumber(0)).toBe(true);
        });

        it("returns false for non-finite numbers and non-number values", () => {
            expect(Utils.isFiniteNumber(Infinity)).toBe(false);
            expect(Utils.isFiniteNumber(-Infinity)).toBe(false);
            expect(Utils.isFiniteNumber(NaN)).toBe(false);
            expect(Utils.isFiniteNumber("hello")).toBe(false);
            expect(Utils.isFiniteNumber({})).toBe(false);
            expect(Utils.isFiniteNumber([])).toBe(false);
            expect(Utils.isFiniteNumber(null)).toBe(false);
            expect(Utils.isFiniteNumber(undefined)).toBe(false);
        });
    });

    it("isAccessibleData", () => {
        // Arrays
        expect(Utils.isAccessibleData([1, 2, 3])).toBe(true);
        expect(Utils.isAccessibleData([])).toBe(true);

        // Non-arrays
        expect(Utils.isAccessibleData("hello")).toBe(false);
        expect(Utils.isAccessibleData(123)).toBe(false);
        expect(Utils.isAccessibleData({})).toBe(false);
        expect(Utils.isAccessibleData(null)).toBe(false);
        expect(Utils.isAccessibleData(undefined)).toBe(false);
    });

    it("standsForArray", () => {
        // JS-only: PHP has one array type; these are the values that stand for it.
        for (const value of [[], { a: 1 }, new Map(), new Set()]) {
            expect(Utils.standsForArray(value)).toBe(true);
        }

        // docs/php-parity/Collection/contains.json, "r4-object-scalar-guard": an object is no array
        for (const value of [new Date(0), /a/, () => 1, new WeakMap()]) {
            expect(Utils.standsForArray(value)).toBe(false);
        }

        expect(Utils.standsForArray("a")).toBe(false);
        expect(Utils.standsForArray(null)).toBe(false);
    });

    it("isPhpAccessible", () => {
        // Shapes that carry array entries
        expect(Utils.isPhpAccessible([1, 2, 3])).toBe(true);
        expect(Utils.isPhpAccessible([])).toBe(true);
        expect(Utils.isPhpAccessible({ a: 1 })).toBe(true);
        expect(Utils.isPhpAccessible(Object.create(null))).toBe(true);
        expect(Utils.isPhpAccessible(new Map([["a", 1]]))).toBe(true);

        // docs/php-parity/Arr/accessible.json, "accessible-datetime":
        // PHP's Arr::accessible rejects a DateTime, which is not ArrayAccess.
        expect(Utils.isPhpAccessible(new Date())).toBe(false);
        expect(Utils.isPhpAccessible(new Set([1]))).toBe(false);
        expect(Utils.isPhpAccessible(new WeakMap())).toBe(false);
        expect(Utils.isPhpAccessible(/a/)).toBe(false);

        class Point {
            x = 1;
        }

        expect(Utils.isPhpAccessible(new Point())).toBe(false);

        // Non-objects
        expect(Utils.isPhpAccessible("hello")).toBe(false);
        expect(Utils.isPhpAccessible(123)).toBe(false);
        expect(Utils.isPhpAccessible(null)).toBe(false);
        expect(Utils.isPhpAccessible(undefined)).toBe(false);
    });

    describe("phpValueMatch", () => {
        it.each([
            [0, "0", true],
            [null, "", true],
            [true, "1", true],
            [0, "", false],
            [100, "1e2", false],
        ])(
            "matches %s against %s as PHP's string cast does",
            (a, b, expected) => {
                // Captured: docs/php-parity/Php/array_diff.json ("diff and intersect
                // compare by string cast"): diff_int_string, diff_null_empty,
                // intersect_bool_one, diff_int_empty, diff_int_exponential_string.
                expect(Utils.phpValueMatch(a, b)).toBe(expected);
            },
        );

        it("casts false, null and non-exponential decimals the same way PHP does", () => {
            expect(Utils.phpValueMatch(false, "")).toBe(true);
            expect(Utils.phpValueMatch(0.5, "0.5")).toBe(true);
            expect(Utils.phpValueMatch(1, "01")).toBe(false);
        });

        it("does not port PHP's precision=14 float formatting for exponential numbers", () => {
            // String(1e21) is "1e+21", not PHP's "1.0E+21" — neither side of
            // this comparison is castable, so it falls back to identity.
            expect(Utils.phpValueMatch(1e21, "1e+21")).toBe(false);
            expect(Utils.phpValueMatch(1e-7, 1e-7)).toBe(true);
        });

        it("still casts a high-precision float, so it diverges rather than falling back", () => {
            // PHP casts 0.1 + 0.2 to "0.3" at precision=14 and array_diff matches;
            // String() prints every digit. Captured: docs/php-parity/Php/array_diff.json
            // ("array_diff matches a high-precision float against its precision=14 cast").
            expect(Utils.phpValueMatch(0.1 + 0.2, "0.3")).toBe(false);
            expect(Utils.phpValueMatch(0.1 + 0.2, "0.30000000000000004")).toBe(
                true,
            );
        });

        it("falls back to SameValueZero identity for NaN and Infinity", () => {
            expect(Utils.phpValueMatch(NaN, NaN)).toBe(true);
            expect(Utils.phpValueMatch(NaN, "x")).toBe(false);
            expect(Utils.phpValueMatch(NaN, 5)).toBe(false);
            expect(Utils.phpValueMatch(5, NaN)).toBe(false);
            expect(Utils.phpValueMatch(Infinity, Infinity)).toBe(true);
        });

        it("falls back to SameValueZero identity for types with no PHP analogue", () => {
            const obj = { id: 1 };
            const fn = () => true;
            const sym = Symbol("x");

            expect(Utils.phpValueMatch(undefined, undefined)).toBe(true);
            expect(Utils.phpValueMatch(0, undefined)).toBe(false);
            expect(Utils.phpValueMatch(obj, { id: 1 })).toBe(false);
            expect(Utils.phpValueMatch(obj, obj)).toBe(true);
            expect(Utils.phpValueMatch([1, 2], [1, 2])).toBe(false);
            expect(Utils.phpValueMatch(fn, fn)).toBe(true);
            expect(Utils.phpValueMatch(sym, sym)).toBe(true);
            expect(Utils.phpValueMatch(Symbol("x"), Symbol("x"))).toBe(false);
        });

        it.each(textRows)(
            "matches an object with a text of its own by that text: $label",
            ({ left, right, kept }) => {
                // docs/php-parity/Collection/loose-equality.json, the row of each label: diff() drops what matches.
                expect(Utils.phpValueMatch(left, right)).toBe(kept[0] === 0);
                expect(Utils.phpValueMatch(right, left)).toBe(kept[0] === 0);
            },
        );

        it.each(dateZones)(
            "matches a Date with its text in $timezone",
            ({ timezone, suffix, text }) => {
                Utils.setDateTimezone(timezone);

                // docs/php-parity/Collection/date-as-text.json, "intersect-utc", "diff-utc" and the rows of New York
                expect(dateRows.get(`intersect-${suffix}`)).toEqual([text]);
                expect(dateRows.get(`diff-${suffix}`)).toEqual([]);
                expect(Utils.phpValueMatch(text, carbon)).toBe(true);
                expect(Utils.phpValueMatch(carbon, `${text}.000`)).toBe(false);
            },
        );

        it.each(mutes)("matches %s with itself only", (_kind, make) => {
            // JS-only: Laravel passes on the exception, docs/php-parity/Collection/loose-equality.json,
            // "diff-object-whose-text-throws".
            const value = make();

            expect(Utils.phpValueMatch(value, value)).toBe(true);
            expect(Utils.phpValueMatch(value, make())).toBe(false);
            expect(Utils.phpValueMatch(value, "")).toBe(false);
            expect(Utils.phpValueMatch(5, value)).toBe(false);
        });

        it("matches an object without a text of its own by identity", () => {
            class Textless {}
            const withText = (value: object) =>
                Object.assign(value, { toString: () => "a" });

            const values = [
                () => new Textless(),
                () => ({ toString: () => "a" }),
                () => ["a"],
                () => () => "a",
                // JS-only: a Map and a Set stand for a PHP array, which has no text of its own.
                () => withText(new Map()),
                () => withText(new Set()),
            ];

            for (const make of values) {
                const value = make();

                expect(Utils.phpValueMatch(value, value)).toBe(true);
                expect(Utils.phpValueMatch(value, make())).toBe(false);
                expect(Utils.phpValueMatch(value, "a")).toBe(false);
            }
        });
    });

    describe("phpValueMatcher", () => {
        it("agrees with phpValueMatch on every pair", () => {
            const values = [
                0,
                "0",
                "",
                null,
                undefined,
                false,
                true,
                1,
                "1",
                1.0,
                NaN,
                "abc",
                [],
                {},
                -0,
                "00",
            ];
            const matcher = Utils.phpValueMatcher(values);

            for (const candidate of values) {
                expect(matcher(candidate)).toBe(
                    values.some((other) =>
                        Utils.phpValueMatch(candidate, other),
                    ),
                );
            }
        });

        it("falls back to the residual list for a non-castable operand", () => {
            // Exercises the branch toPhpScalarString can't shortcut through
            // a Set: an object operand has no PHP scalar cast.
            const marker = { id: 1 };
            const matcher = Utils.phpValueMatcher([marker, "5"]);

            expect(matcher(marker)).toBe(true);
            expect(matcher({ id: 1 })).toBe(false);
            expect(matcher("5")).toBe(true);
            expect(matcher("6")).toBe(false);
        });

        it.each(textRows)(
            "matches an object with a text of its own by that text: $label",
            ({ left, right, kept }) => {
                // docs/php-parity/Collection/loose-equality.json, the row of each label: diff() drops what matches.
                expect(Utils.phpValueMatcher([right])(left)).toBe(
                    kept[0] === 0,
                );
            },
        );

        it.each(mutes)("matches %s with itself only", (_kind, make) => {
            // JS-only: Laravel passes on the exception, docs/php-parity/Collection/loose-equality.json,
            // "diff-object-whose-text-throws".
            const value = make();
            const matches = Utils.phpValueMatcher([value, "", 5]);

            expect(matches(value)).toBe(true);
            expect(matches(make())).toBe(false);
            expect(matches("5")).toBe(true);
            expect(Utils.phpValueMatcher(["", 5])(value)).toBe(false);
        });

        it("matches what throws when its toString is read with itself only", () => {
            // JS-only: PHP has no getter.
            class Unreadable {
                get toString(): never {
                    throw new Error("read");
                }
            }

            const record = {
                get toString(): never {
                    throw new Error("read");
                },
            };

            for (const value of [record, new Unreadable()]) {
                const matches = Utils.phpValueMatcher([value, "a"]);

                expect(matches(value)).toBe(true);
                expect(matches({})).toBe(false);
                expect(matches("a")).toBe(true);
            }
        });

        it("asks no value for its text again when it tests another", () => {
            // JS-only: PHP sorts the texts, where each pair of objects without one was compared here.
            const asked = vi.fn();
            const others = [1, 2, 3].map(() => {
                return Object.defineProperty(new Text("a"), "toString", {
                    get: asked,
                });
            });
            const matches = Utils.phpValueMatcher(others);

            expect(others.map(matches)).toEqual([true, true, true]);
            expect(asked).toHaveBeenCalledTimes(6);
        });
    });

    describe("phpArrayCount", () => {
        it("counts what stands for a PHP array", () => {
            expect(Utils.phpArrayCount([1, 2, 3])).toBe(3);
            expect(Utils.phpArrayCount(new Map([["a", 1]]))).toBe(1);
            expect(Utils.phpArrayCount(new Set([1, 2]))).toBe(2);
            expect(Utils.phpArrayCount({ a: 1, b: 2 })).toBe(2);
            expect(Utils.phpArrayCount([])).toBe(0);
            expect(Utils.phpArrayCount({})).toBe(0);
        });

        it("counts the items of a list, not its missing indexes", () => {
            // docs/php-parity/Collection/missing-index.json, "count"
            expect(Utils.phpArrayCount(listOf({ 0: 1, 2: 3 }))).toBe(2);
            // docs/php-parity/Php/array-rank.json, "rank-missing-index-and-one-number": [1 => 1] holds one item too.
            expect(Utils.phpArrayCount(listOf({ 1: 1 }))).toBe(1);
            expect(Utils.phpArrayCount([undefined, 1])).toBe(2);
            expect(Utils.phpArrayCount(new Array(3))).toBe(0);
        });

        it("returns undefined for anything else", () => {
            expect(Utils.phpArrayCount(null)).toBeUndefined();
            expect(Utils.phpArrayCount("abc")).toBeUndefined();
            expect(Utils.phpArrayCount(new Date())).toBeUndefined();
            expect(Utils.phpArrayCount(new (class A {})())).toBeUndefined();
        });

        it("counts the keys of a plain object of another realm", () => {
            // JS-only: PHP has no realms, so the objects come from Node's vm.
            expect(Utils.phpArrayCount(vm.runInNewContext("({})"))).toBe(0);
            expect(
                Utils.phpArrayCount(vm.runInNewContext("({ count: () => 3 })")),
            ).toBe(1);
        });
    });

    describe("countableCount", () => {
        it("returns the count of an object with a count method", () => {
            class Basket {
                count(): number {
                    return 2;
                }
            }

            expect(Utils.countableCount(new Basket())).toBe(2);
        });

        it("returns undefined for anything else", () => {
            const counted = Object.assign(() => 1, { count: () => 1 });

            expect(Utils.countableCount({ count: 3 })).toBeUndefined();
            expect(Utils.countableCount(null)).toBeUndefined();
            expect(Utils.countableCount(new Map())).toBeUndefined();
            expect(Utils.countableCount(counted)).toBeUndefined();
        });

        it("counts a class instance, never a plain object with a count function", () => {
            // docs/php-parity/Translator/countable-and-closures.json, "choice-counts-a-countable"
            expect(
                Utils.countableCount(
                    new (class {
                        count(): number {
                            return 3;
                        }
                    })(),
                ),
            ).toBe(3);

            // JS-only: a plain object stands for a PHP array, so its `count` is an entry, not a method.
            expect(Utils.countableCount({ count: () => 3 })).toBeUndefined();
            expect(
                Utils.countableCount(
                    Object.assign(Object.create(null), { count: () => 3 }),
                ),
            ).toBeUndefined();
        });

        it("reads an object of another realm by the same rule", () => {
            // JS-only: PHP has no realms, so the objects come from Node's vm.
            const plain: unknown = vm.runInNewContext("({ count: () => 3 })");
            const basket: unknown = vm.runInNewContext(
                "new (class { count() { return 3; } })()",
            );

            expect(Utils.countableCount(plain)).toBeUndefined();
            expect(Utils.countableCount(basket)).toBe(3);
        });

        it("reads count once and calls it on the value", () => {
            let reads = 0;
            const value: unknown = new (class {
                get count() {
                    const read = ++reads;

                    return function (this: unknown) {
                        return this === value ? read : -1;
                    };
                }
            })();

            expect(Utils.countableCount(value)).toBe(1);
            expect(reads).toBe(1);
        });
    });

    describe("isClassConstructor", () => {
        it("is true for a `class`", () => {
            // JS-only: PHP has no callable-versus-class-name split to port.
            const foreign = vm.runInNewContext("(class X {})") as unknown;

            expect(Utils.isClassConstructor(class {})).toBe(true);
            expect(Utils.isClassConstructor(class extends Error {})).toBe(true);
            expect(Utils.isClassConstructor(foreign)).toBe(true);
        });

        it("is true for a minified class and one with a comment after the keyword", () => {
            // JS-only: the source test must not rely on whitespace after the keyword.
            const minified = vm.runInThisContext("(class{})") as unknown;
            const commented = vm.runInThisContext(
                "(class/*c*/X {})",
            ) as unknown;

            expect(Utils.isClassConstructor(minified)).toBe(true);
            expect(Utils.isClassConstructor(commented)).toBe(true);
        });

        it("is false for a callable", () => {
            // JS-only: each of these may be called, so none is a class.
            const bound = class {}.bind(null);

            expect(Utils.isClassConstructor(() => 1)).toBe(false);
            expect(Utils.isClassConstructor(function () {})).toBe(false);
            expect(Utils.isClassConstructor(async function () {})).toBe(false);
            expect(Utils.isClassConstructor({ class() {} }.class)).toBe(false);
            expect(Utils.isClassConstructor(bound)).toBe(false);
        });

        it("is false for a built-in constructor", () => {
            // JS-only: built-ins are called, as `value(Array)` has always been.
            expect(Utils.isClassConstructor(Map)).toBe(false);
            expect(Utils.isClassConstructor(Date)).toBe(false);
            expect(Utils.isClassConstructor(Array)).toBe(false);
        });

        it("is false for a non-function", () => {
            // JS-only: only a function can be a class.
            expect(Utils.isClassConstructor(null)).toBe(false);
            expect(Utils.isClassConstructor("class A {}")).toBe(false);
            expect(Utils.isClassConstructor({})).toBe(false);
        });
    });

    describe("hasGap", () => {
        // JS-only: a PHP array has no length apart from its keys, so it has no index to miss.
        const listOf = (items: Record<number, unknown>, length: number) =>
            Object.assign(new Array<unknown>(length), items);

        it.each([
            ["between two items", listOf({ 0: 1, 2: 3 }, 3)],
            ["before the first item", listOf({ 1: 2 }, 2)],
            ["after the last item", listOf({ 0: 1 }, 2)],
            ["beside an undefined item", listOf({ 0: undefined }, 2)],
            ["at every index", listOf({}, 3)],
        ])("is true for a missing index %s", (_, list) => {
            expect(Utils.hasGap(list)).toBe(true);
        });

        it.each([
            ["an empty list", []],
            ["a list of items", [1, 2, 3]],
            ["a list that holds undefined", [1, undefined, 3]],
            ["a list that ends with undefined", [1, undefined]],
        ])("is false for %s", (_, list) => {
            expect(Utils.hasGap(list)).toBe(false);
        });

        it("asks whether an index is there only where the value is undefined", () => {
            // JS-only: the lookup is slow on a long list, and Vue records each one.
            const asked: PropertyKey[] = [];
            const list = new Proxy([1, undefined, 3], {
                has: (target, key) => {
                    asked.push(key);

                    return Reflect.has(target, key);
                },
            });

            expect(Utils.hasGap(list)).toBe(false);
            expect(asked).toEqual(["1"]);
        });
    });

    describe("listEntries", () => {
        // JS-only: a PHP array has no length apart from its keys, so it has no index to miss.
        it("gives each item with its own index, and leaves out a missing one", () => {
            expect(
                Utils.listEntries(Object.assign([], { 0: 1, 2: 3 })),
            ).toStrictEqual([
                [0, 1],
                [2, 3],
            ]);
        });

        it("keeps an item that is undefined", () => {
            expect(Utils.listEntries(["a", undefined])).toStrictEqual([
                [0, "a"],
                [1, undefined],
            ]);
        });

        it("gives no entry for an empty list or one of only missing indexes", () => {
            expect(Utils.listEntries([])).toStrictEqual([]);
            expect(Utils.listEntries(new Array(3))).toStrictEqual([]);
        });

        it("visits no missing index", () => {
            // JS-only: a list has a length, so a walk over it would visit each index below 50,000,000.
            expect(Utils.listEntries(farList())).toStrictEqual([
                [0, "a"],
                [50_000_000, "x"],
            ]);
        });

        it.each(["index", "", "01", "1.5", "-1", "4294967295"])(
            "leaves out the text key %j",
            (key) => {
                // JS-only: a list may hold a text key beside its indexes, as the match of a regular expression does.
                const list = Object.assign([], { 0: 1, 2: 3, [key]: "text" });
                const far = Object.assign([], {
                    0: 1,
                    5_000: 3,
                    [key]: "text",
                });

                expect(Utils.listEntries(list)).toStrictEqual([
                    [0, 1],
                    [2, 3],
                ]);
                expect(Utils.listEntries(far)).toStrictEqual([
                    [0, 1],
                    [5_000, 3],
                ]);
            },
        );

        it.each([3, 5_000])(
            "gives an index that is not enumerable, before an item at %i",
            (last) => {
                const list = Object.defineProperty(
                    listOf({ 0: 1, [last]: 4 }),
                    1,
                    { value: 2 },
                );

                // JS-only: PHP has no such key. A list gives one like any other when it misses no index.
                expect(Utils.listEntries(list)).toStrictEqual([
                    [0, 1],
                    [1, 2],
                    [last, 4],
                ]);
            },
        );

        it("types each entry as the index and the item", () => {
            expectTypeOf(Utils.listEntries(["a"])).toEqualTypeOf<
                Array<[number, string]>
            >();
        });
    });

    // JS-only: a PHP array has no length apart from its keys, so it has no index to miss.
    const listOf = <T>(items: Record<number, T>, length = 0): T[] =>
        Object.assign(new Array<T>(length), items);

    describe("isGap", () => {
        it("is true for an index that a list does not have", () => {
            const list = listOf({ 0: 1, 2: undefined }, 4);

            expect(
                [0, 1, 2, 3, 4].map((index) =>
                    Utils.isGap(list[index], index, list),
                ),
            ).toEqual([false, true, false, true, true]);
        });
    });

    describe("listItems", () => {
        it("gives the items without a missing index", () => {
            const list = listOf<unknown>({ 0: 1, 2: undefined, 3: 3 }, 6);

            expect(Utils.listItems(list)).toStrictEqual([1, undefined, 3]);
            expect(Utils.listItems(new Array(3))).toStrictEqual([]);
        });

        it("visits no missing index", () => {
            // JS-only: a list has a length, so a walk over it would visit each index below 50,000,000.
            expect(Utils.listItems(farList())).toStrictEqual(["a", "x"]);
        });

        it("gives the list itself when it misses no index", () => {
            const list = [1, undefined, 3];

            expect(Utils.listItems(list)).toBe(list);
        });

        it("gives a read-only list for a read-only one", () => {
            const frozen: readonly string[] = ["a"];

            expectTypeOf(Utils.listItems(frozen)).toEqualTypeOf<
                readonly string[]
            >();
            expectTypeOf(Utils.listItems(["a"])).toEqualTypeOf<string[]>();
        });
    });

    describe("dropTrailingGaps", () => {
        it("cuts off the missing indexes after the last item only", () => {
            const list = listOf({ 1: 1, 3: 3 }, 6);

            expect(Utils.dropTrailingGaps(list)).toBe(list);
            expect(list).toStrictEqual(listOf({ 1: 1, 3: 3 }));
            expect(Utils.dropTrailingGaps(new Array(3))).toStrictEqual([]);
        });

        it("visits no more than some of the missing indexes", () => {
            const list = farList();
            Reflect.deleteProperty(list, 50_000_000);

            // JS-only: a list keeps its length, so a step back over each index below 50,000,000 would take seconds.
            expect(Utils.dropTrailingGaps(list)).toStrictEqual(["a"]);
        });

        it("cuts off any number of missing indexes", () => {
            const list = listOf({ 1: 1 }, 2_000);

            expect(Utils.dropTrailingGaps(list)).toStrictEqual(
                listOf({ 1: 1 }),
            );
            expect(Utils.dropTrailingGaps(new Array(2_000))).toStrictEqual([]);
        });

        it("keeps every item before a long run of missing indexes", () => {
            expect(
                Utils.dropTrailingGaps(listOf({ 0: 1, 2: 3 }, 2_000)),
            ).toStrictEqual(listOf({ 0: 1, 2: 3 }));
        });

        it("keeps an undefined item at the end", () => {
            expect(Utils.dropTrailingGaps([1, undefined])).toStrictEqual([
                1,
                undefined,
            ]);
        });
    });

    describe("closeGaps", () => {
        it("moves the items together in the list itself", () => {
            const list = listOf<unknown>({ 1: 1, 3: undefined, 4: 3 }, 6);

            Utils.closeGaps(list);

            expect(list).toStrictEqual([1, undefined, 3]);
        });

        it("writes nothing to a list that misses no index", () => {
            const list = Object.freeze([1, undefined, 3]);

            // A frozen list, which the types reject, refuses any write.
            Reflect.apply(Utils.closeGaps, undefined, [list]);

            expect(list).toStrictEqual([1, undefined, 3]);
        });
    });
});

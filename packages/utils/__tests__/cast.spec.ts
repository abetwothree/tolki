import * as Utils from "@tolki/utils";
import { afterEach, describe, expect, it } from "vitest";

import { carbon, dateZones } from "./date-rows.js";
import { transcript } from "./transcript.js";

const dateTexts = transcript("Arr/date-as-text");
const combined = transcript("Collection/date-as-text");

// The tests of a worker share the setting.
afterEach(() => Utils.setDateTimezone(null));

describe("Utils", () => {
    describe("toArrayable", () => {
        it("returns the array if value is an array", () => {
            const arr = { toArray: () => [1, 2, 3] };
            expect(Utils.toArrayable(arr)).toBe(true);
            expect(arr.toArray()).toEqual([1, 2, 3]);
            expect(Utils.isArray(arr.toArray())).toBe(true);
        });

        it("returns false for non-arrayable values", () => {
            expect(Utils.toArrayable("hello")).toBe(false);
            expect(Utils.toArrayable(123)).toBe(false);
            expect(Utils.toArrayable({})).toBe(false);
            expect(Utils.toArrayable([])).toBe(false);
            expect(Utils.toArrayable(null)).toBe(false);
            expect(Utils.toArrayable(undefined)).toBe(false);
        });
    });

    describe("toJsonable", () => {
        it("returns the object if value is jsonable", () => {
            const obj = { toJSON: () => '{"a":1,"b":2}' };
            expect(Utils.toJsonable(obj)).toBe(true);
            expect(JSON.parse(obj.toJSON())).toEqual({ a: 1, b: 2 });
            expect(Utils.isObject(JSON.parse(obj.toJSON()))).toBe(true);
            expect(Utils.isString(obj.toJSON())).toBe(true);
        });

        it("returns false for non-jsonable values", () => {
            expect(Utils.toJsonable("hello")).toBe(false);
            expect(Utils.toJsonable(123)).toBe(false);
            expect(Utils.toJsonable({})).toBe(false);
            expect(Utils.toJsonable([])).toBe(false);
            expect(Utils.toJsonable(null)).toBe(false);
            expect(Utils.toJsonable(undefined)).toBe(false);
        });
    });

    describe("toJsonSerializable", () => {
        it("returns the object if value is json serializable", () => {
            const obj = { jsonSerialize: () => '{"a":1,"b":2}' };
            expect(Utils.toJsonSerializable(obj)).toBe(true);
            expect(JSON.parse(obj.jsonSerialize())).toEqual({ a: 1, b: 2 });
            expect(Utils.isObject(JSON.parse(JSON.stringify(obj)))).toBe(true);
            expect(Utils.isString(obj.jsonSerialize())).toBe(true);
        });

        it("returns false for non-json-serializable values", () => {
            expect(Utils.toJsonSerializable("hello")).toBe(false);
            expect(Utils.toJsonSerializable(123)).toBe(false);
            expect(Utils.toJsonSerializable(null)).toBe(false);
            expect(Utils.toJsonSerializable(undefined)).toBe(false);
            expect(Utils.toJsonSerializable(() => {})).toBe(false);
            expect(Utils.toJsonSerializable(Symbol("test"))).toBe(false);
        });
    });

    describe("castableToArray", () => {
        it("returns the array if value is an array", () => {
            const arr = [1, 2, 3];
            expect(Utils.castableToArray(arr)).toBe(arr);
        });

        it("returns null for non-array values", () => {
            expect(Utils.castableToArray("hello")).toBeNull();
            expect(Utils.castableToArray(123)).toBeNull();
            expect(Utils.castableToArray({})).toBeNull();
            expect(Utils.castableToArray(null)).toBeNull();
            expect(Utils.castableToArray(undefined)).toBeNull();
        });
    });

    it("normalizeToArray", () => {
        // Arrays
        expect(Utils.normalizeToArray([1, 2, 3])).toEqual([1, 2, 3]);
        expect(Utils.normalizeToArray([])).toEqual([]);

        // Non-arrays
        expect(Utils.normalizeToArray("hello")).toBe(null);
        expect(Utils.normalizeToArray(123)).toBe(null);
        expect(Utils.normalizeToArray({})).toBe(null);
        expect(Utils.normalizeToArray(null)).toBe(null);
        expect(Utils.normalizeToArray(undefined)).toBe(null);
    });

    it("getAccessibleValues", () => {
        // Arrays
        expect(Utils.getAccessibleValues([1, 2, 3])).toEqual([1, 2, 3]);
        expect(Utils.getAccessibleValues([])).toEqual([]);

        // Non-arrays should return empty array
        expect(Utils.getAccessibleValues("hello")).toEqual([]);
        expect(Utils.getAccessibleValues(123)).toEqual([]);
        expect(Utils.getAccessibleValues({})).toEqual([]);
        expect(Utils.getAccessibleValues(null)).toEqual([]);
        expect(Utils.getAccessibleValues(undefined)).toEqual([]);
    });

    it("arrayableValues", () => {
        // The EnumeratesValues::getArrayableItems() rule the diff/intersect
        // operands share. PHP-verified in docs/php-parity/Collection/diff.json
        // ("diff accepts an operand of any shape").
        expect(Utils.arrayableValues([1, 2])).toEqual([1, 2]);
        expect(Utils.arrayableValues({ x: 20, y: 30 })).toEqual([20, 30]);
        expect(Utils.arrayableValues(null)).toEqual([]);
        expect(Utils.arrayableValues(undefined)).toEqual([]);
        expect(Utils.arrayableValues("x")).toEqual(["x"]);
        expect(Utils.arrayableValues(0)).toEqual([0]);

        // A copy, never the caller's array.
        const source = [1, 2];
        expect(Utils.arrayableValues(source)).not.toBe(source);
    });

    describe("arrayableValues unwrapping", () => {
        it("unwraps a class instance exposing all(), like Enumerable", () => {
            // docs/php-parity/Collection/diff.json, "diff with a Collection operand"
            class Enumerable {
                all() {
                    return [10, 20];
                }
            }

            expect(Utils.arrayableValues(new Enumerable())).toEqual([10, 20]);
        });

        it("unwraps a class instance exposing toArray(), like Arrayable", () => {
            // docs/php-parity/Collection/__construct.json, "C32-A-construct-arrayable-keyed"
            class Arrayable {
                toArray() {
                    return { foo: "bar" };
                }
            }

            expect(Utils.arrayableValues(new Arrayable())).toEqual(["bar"]);
        });

        it("leaves a missing index of a list out", () => {
            // docs/php-parity/Collection/missing-index.json, "combine-operand"
            expect(
                Utils.arrayableValues(Object.assign([], { 0: 1, 2: 3 })),
            ).toStrictEqual([1, 3]);
            // JS-only: PHP has no undefined; an index that holds it is there.
            expect(Utils.arrayableValues([1, undefined])).toStrictEqual([
                1,
                undefined,
            ]);
        });

        it("unwraps an iterable", () => {
            expect(Utils.arrayableValues(new Set([10, 20]))).toEqual([10, 20]);
            expect(Utils.arrayableValues(new Map([["a", 10]]))).toEqual([10]);
        });

        it("reads a Map as the PHP array it stands for: in order, one value per PHP key", () => {
            // docs/php-parity/Collection/values.json, "values-out-of-order", docs/php-parity/Arr/first.json,
            // "first-collision" PHP keeps [2 => 'c', 0 => 'a'] in that order, and [1 => 'a', '1' => 'b'] is the one
            // entry [1 => 'b'].
            expect(
                Utils.arrayableValues(
                    new Map<unknown, string>([
                        [2, "c"],
                        [0, "a"],
                        [1, "a2"],
                        ["1", "b"],
                    ]),
                ),
            ).toEqual(["c", "a", "b"]);
        });

        it("unwraps a class instance exposing toJSON(), like JsonSerializable", () => {
            // docs/php-parity/Collection/__construct.json, "C32-A-construct-jsonserializable"
            class JsonSerializable {
                toJSON() {
                    return { foo: "bar" };
                }
            }

            expect(Utils.arrayableValues(new JsonSerializable())).toEqual([
                "bar",
            ]);
        });

        it("prefers all() over toArray() when both are present", () => {
            // Arr::from matches Enumerable before Arrayable, and a Collection is both.
            class Both {
                all() {
                    return [1];
                }

                toArray() {
                    return [2];
                }
            }

            expect(Utils.arrayableValues(new Both())).toEqual([1]);
        });

        it("still returns own values for a plain object", () => {
            expect(Utils.arrayableValues({ x: 20 })).toEqual([20]);
        });

        it("reads a plain object's all, toArray or toJSON member as one of its values, never unwrapping it", () => {
            // docs/php-parity/Collection/intersectByKeys.json, "C32-F-plain-object-all-member-is-data";
            // docs/php-parity/Collection/intersect.json, "plain-object-toArray-member-as-an-operand-is-never-unwrapped"
            // docs/php-parity/Collection/union.json, "union-function-valued-member"
            const all = () => [9];
            const toArray = () => [9];
            const toJSON = () => [9];

            expect(Utils.arrayableValues({ all, b: 2 })).toEqual([all, 2]);
            expect(Utils.arrayableValues({ toArray, b: 2 })).toEqual([
                toArray,
                2,
            ]);
            expect(Utils.arrayableValues({ toJSON, b: 2 })).toEqual([
                toJSON,
                2,
            ]);
        });

        it("does not leak a class instance's own fields", () => {
            class Box {
                readonly secret = "leak";
                all() {
                    return [1];
                }
            }
            expect(Utils.arrayableValues(new Box())).toEqual([1]);
        });
    });

    describe("unwrapArrayable", () => {
        it("gives what a class instance hands over, until that is no instance with such a method", () => {
            // docs/php-parity/Collection/union.json, "C18 union collection"
            const list = Object.assign(new Array<number>(2), { 1: 5 });

            class Enumerable {
                all() {
                    return list;
                }
            }

            class Arrayable {
                toArray() {
                    return new Enumerable();
                }
            }

            // JS-only: the list itself comes back, with the length its missing index is read from.
            expect(Utils.unwrapArrayable(new Enumerable())).toBe(list);
            expect(Utils.unwrapArrayable(new Arrayable())).toBe(list);
        });

        it("gives any other value as it is", () => {
            // docs/php-parity/Collection/union.json, "union-function-valued-member"
            const plain = { all: () => [9] };
            const map = new Map([["a", 1]]);

            expect(Utils.unwrapArrayable(plain)).toBe(plain);
            expect(Utils.unwrapArrayable(map)).toBe(map);
            expect(Utils.unwrapArrayable(null)).toBeNull();
            expect(Utils.unwrapArrayable("x")).toBe("x");
        });
    });

    describe("arrayableItems", () => {
        it("unwraps Enumerable- and Arrayable-like class instances", () => {
            // docs/php-parity/Collection/union.json, "C18 union collection";
            // docs/php-parity/Collection/__construct.json, "C32-A-construct-arrayable-keyed"
            class Enumerable {
                all() {
                    return { name: "Hello", id: 1 };
                }
            }

            class Arrayable {
                toArray() {
                    return { foo: "bar" };
                }
            }

            expect(Utils.arrayableItems(new Enumerable())).toEqual({
                name: "Hello",
                id: 1,
            });
            expect(Utils.arrayableItems(new Arrayable())).toEqual({
                foo: "bar",
            });
        });

        it("keeps a plain object's all, toArray or toJSON member as one of its entries, never unwrapping it", () => {
            // docs/php-parity/Collection/intersectByKeys.json, "C32-F-plain-object-all-member-is-data"
            const all = () => [9];
            const toArray = () => [9];
            const toJSON = () => [9];

            expect(Utils.arrayableItems({ all, b: 2 })).toEqual({ all, b: 2 });
            expect(Utils.arrayableItems({ toArray, b: 2 })).toEqual({
                toArray,
                b: 2,
            });
            expect(Utils.arrayableItems({ toJSON, b: 2 })).toEqual({
                toJSON,
                b: 2,
            });
        });

        it("keys a Map, a list and another iterable", () => {
            // JS-only: Map/Set/iterable unwrapping has no PHP array analogue.
            expect(Utils.arrayableItems(new Map([["a", 1]]))).toEqual({
                a: 1,
            });
            expect(Utils.arrayableItems([5, 6])).toEqual({ 0: 5, 1: 6 });
            expect(Utils.arrayableItems(new Set(["x"]))).toEqual({ 0: "x" });
        });

        it("keys a Map as PHP casts an array key, so 1 and '1' land on one key", () => {
            // docs/php-parity/Arr/first.json, "first-true-key-collision", docs/php-parity/Arr/every.json,
            // "every-null-key-callback-order" PHP stores true under 1, keeping the last value, and null under "".
            expect(
                Utils.arrayableItems(
                    new Map<unknown, string>([
                        [1, "a"],
                        ["1", "b"],
                        [true, "c"],
                        [null, "d"],
                    ]),
                ),
            ).toEqual({ 1: "c", "": "d" });
        });

        it("empties a WeakMap or a WeakSet, whose entries can't be read", () => {
            // JS-only: PHP has no WeakMap; ArrayableItems<T> already types both as Record<never, never>.
            const weakMap = new WeakMap([[{}, 1]]);
            const weakSet = new WeakSet([{}]);

            expect(Utils.arrayableItems(weakMap)).not.toBe(weakMap);
            expect(Utils.arrayableItems(weakMap)).toEqual({});
            expect(Utils.arrayableItems(weakSet)).not.toBe(weakSet);
            expect(Utils.arrayableItems(weakSet)).toEqual({});
        });

        it("treats nullish as empty and wraps a scalar", () => {
            // JS-only: null/undefined-as-empty and scalar-wrapping are this helper's own contract.
            expect(Utils.arrayableItems(null)).toEqual({});
            expect(Utils.arrayableItems(undefined)).toEqual({});
            expect(Utils.arrayableItems("x")).toEqual({ 0: "x" });
        });

        it("returns a plain object as it is", () => {
            // JS-only: a plain object needs no unwrapping; asserts identity, not a ported PHP case.
            const plain = { a: 1 };

            expect(Utils.arrayableItems(plain)).toBe(plain);
        });
    });

    describe("toPhpKeyString", () => {
        it("casts null, undefined and false to the empty string and true to '1'", () => {
            // docs/php-parity/Collection/combine.json, "D5 combine null/bool/float keys"
            // JS-only: PHP has no undefined; toPhpKeyString casts it like null.
            expect(Utils.toPhpKeyString(null)).toBe("");
            expect(Utils.toPhpKeyString(undefined)).toBe("");
            expect(Utils.toPhpKeyString(false)).toBe("");
            expect(Utils.toPhpKeyString(true)).toBe("1");
        });

        it("stringifies numbers and strings", () => {
            // docs/php-parity/Collection/combine.json, "D5 combine null/bool/float keys"
            expect(Utils.toPhpKeyString(1.5)).toBe("1.5");
            expect(Utils.toPhpKeyString("7")).toBe("7");
        });

        it("prints a float the way PHP's (string) cast does", () => {
            // docs/php-parity/Collection/combine.json, "combine-float-keys"
            const floats = [
                Infinity,
                -Infinity,
                NaN,
                -0,
                1.5,
                -1.5,
                1e21,
                1.5e300,
                1.5e-7,
                0.00001,
                0.0001,
                0.1 + 0.2,
                1 / 3,
                10000000000000.5,
                10000000000001.5,
                5e-324,
                99999999999999.98,
            ];

            expect(floats.map((value) => Utils.toPhpKeyString(value))).toEqual([
                "INF",
                "-INF",
                "NAN",
                "-0",
                "1.5",
                "-1.5",
                "1.0E+21",
                "1.5E+300",
                "1.5E-7",
                "1.0E-5",
                "0.0001",
                "0.3",
                "0.33333333333333",
                "10000000000000",
                "10000000000002",
                "4.9406564584125E-324",
                "1.0E+14",
            ]);
        });

        it("prints an integer in PHP's int range exactly, even past 2^53", () => {
            // docs/php-parity/Collection/combine.json, "combine-large-int-key"
            expect(Utils.toPhpKeyString(2 ** 62)).toBe("4611686018427387904");
            expect(Utils.toPhpKeyString(-7)).toBe("-7");
        });

        it.each(dateZones)(
            "gives a Date its text in $timezone",
            ({ timezone, suffix, text }) => {
                const row = combined.get(`combine-${suffix}`) as object;

                Utils.setDateTimezone(timezone);

                // docs/php-parity/Collection/date-as-text.json, "combine-utc" and "combine-new-york"
                expect(Object.keys(row)).toEqual([text]);
                expect(Utils.toPhpKeyString(carbon)).toBe(text);
            },
        );

        it("gives an object without a text of its own the one of JavaScript", () => {
            // JS-only: PHP throws for the object and writes "Array" for the list.
            expect(Utils.toPhpKeyString({ a: 1 })).toBe("[object Object]");
            expect(Utils.toPhpKeyString([1, 2])).toBe("1,2");
        });
    });

    describe("cssListItemToString", () => {
        it.each(dateZones)(
            "gives a Date its text in $timezone",
            ({ timezone, suffix }) => {
                Utils.setDateTimezone(timezone);

                // docs/php-parity/Arr/date-as-text.json, "toCssClasses-utc" and "toCssClasses-new-york"
                expect(Utils.cssListItemToString(carbon)).toBe(
                    dateTexts.get(`toCssClasses-${suffix}`),
                );
            },
        );

        it("gives any other value what String() gives it", () => {
            // JS-only: PHP throws for a class without a __toString().
            expect(
                ["a", 1.5, ["a", "b"], { a: 1 }].map((value) =>
                    Utils.cssListItemToString(value),
                ),
            ).toEqual(["a", "1.5", "a,b", "[object Object]"]);
        });
    });

    describe("phpStringCast", () => {
        it("casts an array, or a plain object or a Map that stands for one, to Array", () => {
            // docs/php-parity/Collection/implode.json, "C32-H-implode-array-pieces"
            expect(
                [[2, 3], { b: 1 }, new Map([[1, 2]])].map((value) =>
                    Utils.phpStringCast(value),
                ),
            ).toEqual(["Array", "Array", "Array"]);
        });

        it("casts a scalar as PHP's (string) cast does", () => {
            // docs/php-parity/Collection/join.json, "C32-H-join-bool-items",
            // "C32-H-join-null-last-item" and "C32-H-join-float-casts"
            expect(
                [true, false, null, 0.1 + 0.2, 1e25, -0, "x"].map((value) =>
                    Utils.phpStringCast(value),
                ),
            ).toEqual(["1", "", "", "0.3", "1.0E+25", "-0", "x"]);
        });

        it("casts an object with its own toString to that string, and throws PHP's Error for any other object", () => {
            class Label {
                toString(): string {
                    return "S:T";
                }
            }

            class Bare {}

            // docs/php-parity/Collection/implode.json, "C32-H-implode-object-pieces"
            expect(Utils.phpStringCast(new Label())).toBe("S:T");
            expect(() => Utils.phpStringCast(new Bare())).toThrow(
                new Error(
                    "Object of class Bare could not be converted to string",
                ),
            );
            expect(() => Utils.phpStringCast(() => 1)).toThrow(
                new Error(
                    "Object of class Closure could not be converted to string",
                ),
            );
        });

        it.each(dateZones)(
            "casts a Date to its text in $timezone",
            ({ timezone, suffix }) => {
                Utils.setDateTimezone(timezone);

                // docs/php-parity/Arr/date-as-text.json, "join-text-first-utc" and "join-text-first-new-york"
                expect(["a", carbon].map(Utils.phpStringCast).join(", ")).toBe(
                    dateTexts.get(`join-text-first-${suffix}`),
                );
            },
        );
    });

    describe("castToText", () => {
        it("gives the source of a class", () => {
            // docs/php-parity/Str/replaceMatches.json, "replaceMatches-class-name"
            // JS-only: PHP writes the class name; a JS class turns into its source text.
            class Panel {}

            expect(Utils.castToText(Panel)).toBe(String(Panel));
            expect(Utils.castToText(Panel)).toMatch(/^class Panel\b/);
        });

        it("casts any other value as PHP's (string) cast does", () => {
            // docs/php-parity/Str/replaceMatches.json, "replacement-list-with-other-types",
            //   "replacement-list-with-an-array", "replacement-list-with-an-object", "replacement-list-with-a-closure"
            expect(
                ["x", 5, null, true, 1.5, ["x"]].map((value) =>
                    Utils.castToText(value),
                ),
            ).toEqual(["x", "5", "", "1", "1.5", "Array"]);

            for (const [value, type] of [
                [new WeakMap(), "WeakMap"],
                [(): string => "x", "Closure"],
            ] as const) {
                expect(() => Utils.castToText(value)).toThrow(
                    new Error(
                        `Object of class ${type} could not be converted to string`,
                    ),
                );
            }
        });
    });

    describe("phpIntCast", () => {
        it("drops a fraction, keeps a number past PHP's int range to its low 64 bits, and reads NAN or INF as 0", () => {
            // docs/php-parity/Php/int-cast.json, "C32-G-int-cast-past-int-range": the row
            // writes each int as its digits, which BigInt compares exactly
            for (const [value, digits] of [
                [1e19, "-8446744073709551616"],
                [-1e19, "8446744073709551616"],
                [2 ** 63, "-9223372036854775808"],
                [-(2 ** 63), "-9223372036854775808"],
                [2 ** 64, "0"],
                [3 * 2 ** 63, "-9223372036854775808"],
                [1.5e19, "-3446744073709551616"],
                [1e20, "7766279631452241920"],
                [1e30, "5076964154930102272"],
                [-1e30, "-5076964154930102272"],
                [2 ** 63 + 2048, "-9223372036854773760"],
                [2 ** 64 - 2048, "-2048"],
                [NaN, "0"],
                [Infinity, "0"],
                [-Infinity, "0"],
                [-0, "0"],
                [2.5, "2"],
                [-2.5, "-2"],
            ] as [number, string][]) {
                expect(String(BigInt(Utils.phpIntCast(value)))).toBe(digits);
            }

            // JS-only: PHP has no integer -0, so neither does the cast
            expect(Object.is(Utils.phpIntCast(-0), 0)).toBe(true);
        });
    });

    describe("phpIntArgument", () => {
        const message =
            "array_slice(): Argument #2 ($offset) must be of type int, float given";

        it("drops a fraction toward zero, as PHP's int parameter does", () => {
            // docs/php-parity/Collection/slice.json, "C32-G-slice-counts"
            expect(Utils.phpIntArgument(1.5, message)).toBe(1);
            expect(Utils.phpIntArgument(-1.5, message)).toBe(-1);
            expect(Utils.phpIntArgument(7, message)).toBe(7);
        });

        it("throws a TypeError with PHP's message for NAN, an infinity or a number past PHP's int range", () => {
            // docs/php-parity/Collection/slice.json, "C32-G-slice-counts" and
            // docs/php-parity/Collection/multiply.json, "C32-F-multiply-out-of-int-range-count"
            for (const value of [NaN, Infinity, -Infinity, 1e19, 2 ** 63]) {
                expect(() => Utils.phpIntArgument(value, message)).toThrow(
                    new TypeError(message),
                );
            }
        });

        it("accepts every number PHP holds as an int, down to -2^63", () => {
            // docs/php-parity/Collection/multiply.json, "C32-F-multiply-out-of-int-range-count";
            // docs/php-parity/Collection/percentage.json, "C32-H-percentage-precision-bounds"
            expect(Utils.phpIntArgument(-(2 ** 63), message)).toBe(-(2 ** 63));
            expect(Utils.phpIntArgument(9223372036854774784, message)).toBe(
                9223372036854774784,
            );
        });
    });
});

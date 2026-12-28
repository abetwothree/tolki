import * as Utils from "@tolki/utils";
import { afterEach, describe, expect, it, vi } from "vitest";

import { carbon, dateZones } from "./date-rows.js";
import { mutes } from "./text-rows.js";
import { transcript } from "./transcript.js";

const dateKeys = transcript("Collection/date-as-text");

// The tests of a worker share the setting.
afterEach(() => Utils.setDateTimezone(null));

describe("Utils", () => {
    it("entriesKeyValue converts numeric-like strings and preserves others", () => {
        expect(Utils.entriesKeyValue("42" as unknown as PropertyKey)).toBe(42);
        expect(Utils.entriesKeyValue("004" as unknown as PropertyKey)).toBe(4);
        expect(Utils.entriesKeyValue("abc" as unknown as PropertyKey)).toBe(
            "abc",
        );
    });

    describe("isIntegerLikeKey", () => {
        it("returns true for canonical non-negative integer strings", () => {
            expect(Utils.isIntegerLikeKey("0")).toBe(true);
            expect(Utils.isIntegerLikeKey("1")).toBe(true);
            expect(Utils.isIntegerLikeKey("23")).toBe(true);
        });

        it("returns false for strings that merely look numeric", () => {
            expect(Utils.isIntegerLikeKey("01")).toBe(false);
            expect(Utils.isIntegerLikeKey("-1")).toBe(false);
            expect(Utils.isIntegerLikeKey("1.5")).toBe(false);
            expect(Utils.isIntegerLikeKey("")).toBe(false);
            expect(Utils.isIntegerLikeKey("x")).toBe(false);
        });
    });

    describe("isPhpArrayKey", () => {
        it("returns true for strings", () => {
            expect(Utils.isPhpArrayKey("taylor")).toBe(true);
            expect(Utils.isPhpArrayKey("")).toBe(true);
            expect(Utils.isPhpArrayKey("__proto__")).toBe(true);
        });

        it("returns true for integers inside PHP's 64-bit range", () => {
            expect(Utils.isPhpArrayKey(0)).toBe(true);
            expect(Utils.isPhpArrayKey(-0)).toBe(true);
            expect(Utils.isPhpArrayKey(1)).toBe(true);
            expect(Utils.isPhpArrayKey(-42)).toBe(true);
            expect(Utils.isPhpArrayKey(1e16)).toBe(true);
        });

        it("accepts PHP_INT_MIN, whose bound is inclusive", () => {
            // PHP_INT_MIN is exactly -2^63 and is a valid PHP array key, so
            // the lower bound has to be inclusive rather than a magnitude test
            expect(Utils.isPhpArrayKey(-(2 ** 63))).toBe(true);
        });

        it("rejects magnitudes at or beyond PHP's 64-bit range", () => {
            // 2^63 is PHP_INT_MAX + 1, so it is a float in PHP, not a key
            expect(Utils.isPhpArrayKey(2 ** 63)).toBe(false);
            expect(Utils.isPhpArrayKey(-(2 ** 63) - 4096)).toBe(false);
            expect(Utils.isPhpArrayKey(1e21)).toBe(false);
            expect(Utils.isPhpArrayKey(-1e21)).toBe(false);
        });

        it("accepts the largest double below the upper bound", () => {
            // 2^63 - 1 is not representable as a double, so this is the
            // largest candidate that can reach the check
            expect(Utils.isPhpArrayKey(9223372036854774784)).toBe(true);
        });

        it("returns false for floats", () => {
            expect(Utils.isPhpArrayKey(1.5)).toBe(false);
            expect(Utils.isPhpArrayKey(-0.1)).toBe(false);
            expect(Utils.isPhpArrayKey(NaN)).toBe(false);
            expect(Utils.isPhpArrayKey(Infinity)).toBe(false);
        });

        it("returns false for values PHP cannot use as keys", () => {
            expect(Utils.isPhpArrayKey(null)).toBe(false);
            expect(Utils.isPhpArrayKey(undefined)).toBe(false);
            expect(Utils.isPhpArrayKey(true)).toBe(false);
            expect(Utils.isPhpArrayKey(false)).toBe(false);
            expect(Utils.isPhpArrayKey([])).toBe(false);
            expect(Utils.isPhpArrayKey({})).toBe(false);
            expect(Utils.isPhpArrayKey(() => {})).toBe(false);
            expect(Utils.isPhpArrayKey(Symbol("k"))).toBe(false);
        });
    });

    describe("defineKey", () => {
        it("defines an own enumerable key", () => {
            const target: Record<string, number> = {};
            Utils.defineKey(target, "a", 1);

            expect(target["a"]).toBe(1);
            expect(Object.keys(target)).toEqual(["a"]);
            expect(Object.hasOwn(target, "a")).toBe(true);
        });

        it("defines a writable and configurable property", () => {
            const target: Record<string, number> = {};
            Utils.defineKey(target, "a", 1);

            expect(Object.getOwnPropertyDescriptor(target, "a")).toStrictEqual({
                value: 1,
                enumerable: true,
                writable: true,
                configurable: true,
            });
        });

        it("overwrites a key that was already defined", () => {
            const target: Record<string, number> = {};
            Utils.defineKey(target, "a", 1);
            Utils.defineKey(target, "a", 2);

            expect(target["a"]).toBe(2);
            expect(Object.keys(target)).toEqual(["a"]);
        });

        it("stores __proto__ as a real own key without polluting the prototype", () => {
            const target: Record<string, string> = {};
            Utils.defineKey(target, "__proto__", "safe");

            expect(Object.hasOwn(target, "__proto__")).toBe(true);
            expect(target["__proto__"]).toBe("safe");
            expect(Object.getPrototypeOf(target)).toBe(Object.prototype);
            expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
        });

        it("stores other prototype-sensitive keys as own keys", () => {
            const target: Record<string, string> = {};
            Utils.defineKey(target, "constructor", "a");
            Utils.defineKey(target, "prototype", "b");

            expect(target["constructor"]).toBe("a");
            expect(target["prototype"]).toBe("b");
            expect(Object.keys(target)).toEqual(["constructor", "prototype"]);
        });

        it.each([
            ["Object.prototype", Object.prototype],
            ["Array.prototype", Array.prototype],
            ["Function.prototype", Function.prototype],
        ])("refuses %s as a write target", (_label, target) => {
            Utils.defineKey(target as Record<string, unknown>, "PWNED", 1);

            expect(Object.getOwnPropertyNames(target)).not.toContain("PWNED");
            expect(({} as Record<string, unknown>)["PWNED"]).toBeUndefined();
            expect(
                ([] as unknown as Record<string, unknown>)["PWNED"],
            ).toBeUndefined();
        });
    });

    describe("defineKey on a non-configurable key", () => {
        it("updates an array's length", () => {
            const target: unknown[] = [1, 2];
            expect(() =>
                Utils.defineKey(
                    target as unknown as Record<string, unknown>,
                    "length",
                    5,
                ),
            ).not.toThrow();
            expect(target.length).toBe(5);
        });

        it("updates a sealed object's existing key", () => {
            const target = Object.seal({ a: 1 });
            expect(() =>
                Utils.defineKey(target as Record<string, unknown>, "a", 2),
            ).not.toThrow();
            expect(target.a).toBe(2);
        });

        it("still defines a __proto__ key as own data", () => {
            const target: Record<string, unknown> = {};
            Utils.defineKey(target, "__proto__", 5);

            expect(Object.hasOwn(target, "__proto__")).toBe(true);
            expect(Object.getPrototypeOf(target)).toBe(Object.prototype);
        });

        it.each(["__proto__", "constructor", "prototype"])(
            "updates a sealed object's own %s without reparenting it",
            (key) => {
                const target: Record<string, unknown> = {};
                Object.defineProperty(target, key, {
                    value: 1,
                    writable: true,
                    enumerable: true,
                    configurable: true,
                });
                Object.seal(target);

                Utils.defineKey(target, key, 2);

                expect(
                    Object.getOwnPropertyDescriptor(target, key)?.value,
                ).toBe(2);
                expect(Object.getPrototypeOf(target)).toBe(Object.prototype);
            },
        );

        it.each(["a", "__proto__", "constructor", "prototype"])(
            "never runs the setter of a non-configurable own %s",
            (key) => {
                const set = vi.fn();
                const target: Record<string, unknown> = {};
                Object.defineProperty(target, key, { get: () => 1, set });

                expect(() => Utils.defineKey(target, key, 2)).toThrow(
                    TypeError,
                );
                expect(set).not.toHaveBeenCalled();
            },
        );
    });

    describe("phpArrayKey", () => {
        it.each(dateZones)(
            "gives a Date its text in $timezone",
            ({ timezone, text }) => {
                Utils.setDateTimezone(timezone);

                // JS-only: PHP refuses an object as a key, and each method that takes one asks isIllegalOffset() first.
                expect(Utils.phpArrayKey(carbon)).toBe(text);
            },
        );

        it("turns canonical decimal integer strings into numbers", () => {
            // docs/php-parity/Collection/keys.json, "K1 keys of numeric-looking string keys"
            expect(Utils.phpArrayKey("10")).toBe(10);
            expect(Utils.phpArrayKey("-1")).toBe(-1);
            expect(Utils.phpArrayKey("0")).toBe(0);
        });

        it("keeps every other string as it is", () => {
            // docs/php-parity/Collection/keys.json, "K1 keys of numeric-looking string keys",
            // docs/php-parity/Collection/chunkWhile.json, "K2 chunkWhile callback key types"
            for (const key of ["01", "1.5", "1e3", " 1", "Infinity", "1e+21"]) {
                expect(Utils.phpArrayKey(key)).toBe(key);
            }
        });

        it("keeps a negative-zero, alphabetic or empty string as it is too", () => {
            // docs/php-parity/Php/array_keys.json, "phpArrayKey-extra-string-keys"
            for (const key of ["-0", "abc", ""]) {
                expect(Utils.phpArrayKey(key)).toBe(key);
            }
        });

        it.each([
            [0, 0],
            [-0, 0],
            [7, 7],
            [-7, -7],
            [2 ** 53 - 1, 9007199254740991],
            [-(2 ** 53 - 1), -9007199254740991],
            [2 ** 53, "9007199254740992"],
            [-(2 ** 53), "-9007199254740992"],
            [1.5, 1],
            [-1.5, -1],
            [NaN, 0],
            [Infinity, 0],
        ])("casts the number %s to the key %s", (key, expected) => {
            // JS-only: a JS number past the safe range keeps its digits as a string. toBe tells -0 from 0.
            expect(Utils.phpArrayKey(key)).toBe(expected);
        });

        it("keeps an integer string JS can't hold exactly", () => {
            // JS-only: no PHP analogue; pins that phpArrayKey keeps a string beyond safe-integer precision.
            expect(Utils.phpArrayKey("9007199254740993")).toBe(
                "9007199254740993",
            );
        });

        it("casts a bool, null or float key the way PHP stores an array offset", () => {
            // docs/php-parity/Arr/keyBy.json, "keyBy-scalar-key-cast"
            expect(Utils.phpArrayKey(true)).toBe(1);
            expect(Utils.phpArrayKey(false)).toBe(0);
            expect(Utils.phpArrayKey(null)).toBe("");
            expect(Utils.phpArrayKey(1.5)).toBe(1);
            expect(Utils.phpArrayKey(-1.5)).toBe(-1);
            expect(Utils.phpArrayKey(-0)).toBe(0);
            expect(Utils.phpArrayKey(Infinity)).toBe(0);
            expect(Utils.phpArrayKey(NaN)).toBe(0);
            // JS-only: PHP has no undefined; it is cast like null.
            expect(Utils.phpArrayKey(undefined)).toBe("");
        });

        it("wraps a float past PHP's int range into 64 bits, keeping digits JS can't hold as a string", () => {
            // docs/php-parity/Arr/keyBy.json, "keyBy-scalar-key-cast"
            expect(Utils.phpArrayKey(1e20)).toBe("7766279631452241920");
        });

        it("stringifies any other key, as a JS property key would be", () => {
            // JS-only: PHP rejects an array or object offset; JS stores it under its string form.
            expect(Utils.phpArrayKey({ toString: () => "k" })).toBe("k");
        });
    });

    describe("phpItemKey", () => {
        it("files an enum case under its value", () => {
            // docs/php-parity/Arr/item-keys.json, "keyBy-enum"
            expect(
                Utils.phpItemKey({ name: "Second", value: "B", backed: true }),
            ).toBe("B");
        });

        it("casts a bool and a float to an int", () => {
            // docs/php-parity/Arr/item-keys.json, "keyBy-bool-and-float"
            expect(Utils.phpItemKey(true)).toBe(1);
            expect(Utils.phpItemKey(false)).toBe(0);
            expect(Utils.phpItemKey(1.5)).toBe(1);
        });

        it("reads an object with its own toString as that string", () => {
            class Label {
                toString(): string {
                    return "s";
                }
            }

            // docs/php-parity/Arr/item-keys.json, "keyBy-stringable"
            expect(Utils.phpItemKey(new Label())).toBe("s");
        });

        it.each(dateZones)(
            "files a Date under its text in $timezone",
            ({ timezone, suffix, text }) => {
                const row = dateKeys.get(`keyBy-${suffix}`) as object;

                Utils.setDateTimezone(timezone);

                // docs/php-parity/Collection/date-as-text.json, "keyBy-utc" and "keyBy-new-york"
                expect(Object.keys(row)).toEqual([text]);
                expect(Utils.phpItemKey(carbon)).toBe(text);
            },
        );

        it("throws for an array", () => {
            // docs/php-parity/Arr/item-keys.json, "keyBy-array-value"
            expect(() => Utils.phpItemKey(["x"])).toThrow(
                new TypeError("Cannot access offset of type array on array"),
            );
        });

        it("throws an array's error for a Map, which stands for a PHP array", () => {
            // docs/php-parity/Arr/item-keys.json, "keyBy-array-value"
            expect(() => Utils.phpItemKey(new Map([["a", 1]]))).toThrow(
                new TypeError("Cannot access offset of type array on array"),
            );
        });

        it("throws for an object that cannot be a string", () => {
            class Point {}

            // docs/php-parity/Arr/item-keys.json, "keyBy-object-value"
            expect(() => Utils.phpItemKey(new Point())).toThrow(
                new Error(
                    "Object of class Point could not be converted to string",
                ),
            );
        });

        it("throws for a class, as for a function", () => {
            class Point {}

            // JS-only: PHP keys by the class name; this port does not, because a minifier renames classes.
            expect(() => Utils.phpItemKey(Point)).toThrow(
                new Error(
                    "Object of class Closure could not be converted to string",
                ),
            );
        });

        it("keeps a symbol as it is", () => {
            const key = Symbol("key");

            // JS-only: PHP has no symbols; arr and obj keyBy keep one as the key.
            expect(Utils.phpItemKey(key)).toBe(key);
        });
    });

    describe("phpComputedKey", () => {
        it("casts a bool, null or float the way PHP stores an array key", () => {
            // docs/php-parity/Collection/pluck.json, "C32-E-pluck-key-path-casts" and
            // "C32-E-pluck-key-closure-casts"
            expect(Utils.phpComputedKey(true)).toBe(1);
            expect(Utils.phpComputedKey(false)).toBe(0);
            expect(Utils.phpComputedKey(null)).toBe("");
            expect(Utils.phpComputedKey(1.5)).toBe(1);
            // JS-only: PHP has no undefined; it is cast like null.
            expect(Utils.phpComputedKey(undefined)).toBe("");
        });

        it("casts a numeric string the way PHP stores an array key", () => {
            // docs/php-parity/Collection/keys.json, "K1 keys of numeric-looking string keys"
            expect(Utils.phpComputedKey("10")).toBe(10);
            expect(Utils.phpComputedKey("-1")).toBe(-1);
            expect(Utils.phpComputedKey("1.5")).toBe("1.5");
            expect(Utils.phpComputedKey("01")).toBe("01");
        });

        it("reads an enum case as its value when the method unwraps enum cases", () => {
            // docs/php-parity/Collection/keyBy.json, "C32-E-keyBy-enum-keys", docs/php-parity/Collection/countBy.json,
            // "C32-E-countBy-callback-string-enum" and "C32-E-countBy-pure-enum"
            const options = { enumCases: true };

            expect(
                Utils.phpComputedKey(
                    { value: 2, backed: true, name: "B" },
                    options,
                ),
            ).toBe(2);
            expect(
                Utils.phpComputedKey(
                    { value: "A", backed: true, name: "A" },
                    options,
                ),
            ).toBe("A");
            expect(
                Utils.phpComputedKey(
                    { value: "James", backed: false, name: "James" },
                    options,
                ),
            ).toBe("James");
        });

        it("throws for an enum case when the method does not unwrap enum cases", () => {
            // docs/php-parity/Collection/pluck.json, "C32-E-pluck-enum-key": a case is a
            // plain object here, so the message names the array it models where PHP names the enum's class.
            expect(() =>
                Utils.phpComputedKey({ value: 2, backed: true, name: "B" }),
            ).toThrow(
                new TypeError("Cannot access offset of type array on array"),
            );
        });

        it("reads an object with its own toString as that string when the method casts Stringables", () => {
            // docs/php-parity/Collection/pluck.json, "C32-E-pluck-tostring-key" and
            // "C32-E-pluck-stringable-key"
            const options = { stringables: true };

            expect(
                Utils.phpComputedKey(
                    new (class {
                        toString(): string {
                            return "Framework";
                        }
                    })(),
                    options,
                ),
            ).toBe("Framework");
            expect(
                Utils.phpComputedKey(
                    {
                        toString(): string {
                            return "Lara";
                        },
                    },
                    options,
                ),
            ).toBe("Lara");
        });

        it("throws for an object with its own toString when the method does not cast Stringables", () => {
            // docs/php-parity/Collection/countBy.json, "C32-E-countBy-tostring-key"
            expect(() =>
                Utils.phpComputedKey(
                    new (class {
                        toString(): string {
                            return "Framework";
                        }
                    })(),
                    {
                        invalid: (type) =>
                            new TypeError(
                                `Cannot access offset of type ${type} in isset or empty`,
                            ),
                    },
                ),
            ).toThrow(
                new TypeError(
                    "Cannot access offset of type class@anonymous in isset or empty",
                ),
            );
        });

        it("throws for an array or a plain object, which PHP cannot store as a key", () => {
            // docs/php-parity/Collection/pluck.json, "C32-E-pluck-array-key" and
            // "C32-E-pluck-assoc-key"
            const failure = new TypeError(
                "Cannot access offset of type array on array",
            );

            expect(() => Utils.phpComputedKey([1, 2])).toThrow(failure);
            expect(() =>
                Utils.phpComputedKey({ a: 1 }, { stringables: true }),
            ).toThrow(failure);
        });

        it.each(dateZones)(
            "reads a Date as its text in $timezone when the method casts Stringables",
            ({ timezone, suffix, text }) => {
                const row = dateKeys.get(`groupBy-${suffix}`) as object;

                Utils.setDateTimezone(timezone);

                // docs/php-parity/Collection/date-as-text.json, "groupBy-utc" and "groupBy-new-york"
                expect(Object.keys(row)).toEqual([text]);
                expect(
                    Utils.phpComputedKey(carbon, { stringables: true }),
                ).toBe(text);
            },
        );

        it("throws for a Date when the method does not cast Stringables", () => {
            // docs/php-parity/Collection/date-as-text.json, "put-utc" and "countBy-key-utc": a Date
            // names its own class, where PHP's message names Carbon.
            expect(() => Utils.phpComputedKey(carbon)).toThrow(
                new TypeError("Cannot access offset of type Date on array"),
            );
            expect(() =>
                Utils.phpComputedKey(carbon, {
                    invalid: (type) =>
                        new TypeError(
                            `Cannot access offset of type ${type} in isset or empty`,
                        ),
                }),
            ).toThrow(
                new TypeError(
                    "Cannot access offset of type Date in isset or empty",
                ),
            );
        });

        it("throws for a function, which PHP reads as a Closure and cannot store as a key", () => {
            // docs/php-parity/Collection/pluck.json, "C32-E-pluck-closure-key"
            expect(() => Utils.phpComputedKey(() => 1)).toThrow(
                new TypeError("Cannot access offset of type Closure on array"),
            );
        });

        it("names an instance of an anonymous subclass after the class it extends", () => {
            class Parent {}

            // docs/php-parity/Collection/pluck.json, "C32-E-pluck-anonymous-subclass-key"
            expect(() =>
                Utils.phpComputedKey(new (class extends Parent {})()),
            ).toThrow(
                new TypeError(
                    "Cannot access offset of type Parent@anonymous on array",
                ),
            );
        });

        it("names a key with no class by its JavaScript type rather than failing to name it", () => {
            // JS-only: PHP has no object without a class; the name is the one phpDebugType gives it
            expect(() =>
                Utils.phpComputedKey(Object.create(Object.create(null))),
            ).toThrow(
                new TypeError("Cannot access offset of type object on array"),
            );
        });
    });

    describe("isIllegalOffset", () => {
        it("answers true for an array, an object or a function, which no PHP array can hold as a key", () => {
            // docs/php-parity/Arr/except.json, "C32-D-array-key-type-error" and
            // docs/php-parity/Collection/pluck.json, "C32-E-pluck-closure-key"
            expect(
                [["b"], {}, new Map(), () => 1].map((key) =>
                    Utils.isIllegalOffset(key),
                ),
            ).toEqual([true, true, true, true]);
        });

        it("answers false for a key PHP casts and stores", () => {
            // docs/php-parity/Collection/pluck.json, "C32-E-pluck-key-path-casts"
            expect(
                ["b", 1, 1.5, true, null, undefined].map((key) =>
                    Utils.isIllegalOffset(key),
                ),
            ).toEqual([false, false, false, false, false, false]);
        });
    });

    describe("arrayKeyExistsError", () => {
        it("names array_key_exists's key argument, as PHP's TypeError does", () => {
            const failure = Utils.arrayKeyExistsError();

            // docs/php-parity/Arr/except.json, "C32-D-array-key-type-error"
            expect(failure).toBeInstanceOf(TypeError);
            expect(failure.message).toBe(
                "array_key_exists(): Argument #1 ($key) must be a valid array offset type",
            );
        });
    });

    describe("keyedEntries", () => {
        it("answers a plain object exactly as Object.entries does", () => {
            const record = { b: 1, 2: "c", a: 2, 0: "a" };

            expect(Utils.keyedEntries(record)).toEqual(Object.entries(record));
        });

        it("names a Date among the keys of a Map by its text, and merges no two of them", () => {
            const dates = new Map([
                [new Date(0), "a"],
                [new Date(0), "b"],
            ]);

            Utils.setDateTimezone("UTC");

            // JS-only: PHP has no array with an object as its key.
            expect(Utils.keyedEntries(dates)).toEqual([
                ["1970-01-01 00:00:00", "a"],
                ["1970-01-01 00:00:00", "b"],
            ]);
        });

        it("reads a Map in its own insertion order, which a plain object cannot hold", () => {
            // docs/php-parity/Arr/join.json, "join-out-of-order"
            // PHP walks [2 => 'c', 0 => 'a', 1 => 'b'] from key 2, where a record re-sorts to 0, 1, 2.
            expect(
                Utils.keyedEntries(
                    new Map<unknown, string>([
                        [2, "c"],
                        [0, "a"],
                        [1, "b"],
                    ]),
                ),
            ).toEqual([
                ["2", "c"],
                ["0", "a"],
                ["1", "b"],
            ]);
            expect(
                Utils.keyedEntries(
                    new Map<unknown, number>([
                        ["x", 1],
                        [0, 2],
                        ["y", 3],
                    ]),
                ),
            ).toEqual([
                ["x", 1],
                ["0", 2],
                ["y", 3],
            ]);
        });

        it("folds Map keys PHP stores as one into the first one's place, holding the last value", () => {
            // docs/php-parity/Arr/first.json, "first-collision", docs/php-parity/Arr/last.json, "last-collision"
            // PHP's [1 => 'a', 0 => 'z', '1' => 'b'] is [1 => 'b', 0 => 'z'], so last() is 'z'.
            expect(
                Utils.keyedEntries(
                    new Map<unknown, string>([
                        [1, "a"],
                        [0, "z"],
                        ["1", "b"],
                    ]),
                ),
            ).toEqual([
                ["1", "b"],
                ["0", "z"],
            ]);
        });

        it("casts every Map key the way PHP casts an array key", () => {
            // docs/php-parity/Arr/every.json, "every-numeric-string-keys-callback-order",
            // "every-true-key-callback-order", "every-null-key-callback-order", "every-float-key-callback-order"
            // docs/php-parity/Collection/keys.json, "K1 keys of numeric-looking string keys"
            // PHP hands a callback 2, 1, "" and 1 for the "2", true, null and 1.5 keys; "01" stays a string.
            expect(
                Utils.keyedEntries(
                    new Map<unknown, string>([
                        ["2", "numeric string"],
                        ["01", "padded string"],
                        [true, "bool"],
                        [null, "null"],
                        [1.5, "float"],
                        [-1, "negative"],
                    ]),
                ),
            ).toEqual([
                ["2", "numeric string"],
                ["01", "padded string"],
                ["1", "float"],
                ["", "null"],
                ["-1", "negative"],
            ]);
        });

        it("keeps a __proto__ Map key as an ordinary entry", () => {
            // JS-only: in PHP `__proto__` is an ordinary key; here it must stay data, not reparent anything.
            const entries = Utils.keyedEntries(
                new Map<string, unknown>([
                    ["a", 1],
                    ["__proto__", { polluted: true }],
                ]),
            );

            expect(entries).toEqual([
                ["a", 1],
                ["__proto__", { polluted: true }],
            ]);
            expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
        });

        it("keeps each Map key PHP cannot store as its own entry, under its string form", () => {
            // JS-only: PHP throws for an object key and has no symbols, so there is nothing to fold these into.
            const first = { id: 1 };
            const second = { id: 2 };
            const symbol = Symbol("s");

            expect(
                Utils.keyedEntries(
                    new Map<unknown, string>([
                        [first, "first"],
                        [second, "second"],
                        [symbol, "symbol"],
                        [Symbol("s"), "other symbol"],
                        [first, "first again"],
                    ]),
                ),
            ).toEqual([
                ["[object Object]", "first again"],
                ["[object Object]", "second"],
                ["Symbol(s)", "symbol"],
                ["Symbol(s)", "other symbol"],
            ]);
        });

        it("casts a bigint Map key as PHP casts its integer", () => {
            // JS-only: PHP has no bigint; one holding an integer is stored as that integer.
            expect(
                Utils.keyedEntries(
                    new Map<unknown, string>([
                        [2n, "bigint"],
                        [2, "number"],
                    ]),
                ),
            ).toEqual([["2", "number"]]);
        });

        it("answers an empty Map with no entries", () => {
            // JS-only: an empty Map stands for PHP's [].
            expect(Utils.keyedEntries(new Map())).toEqual([]);
        });
    });

    describe("renumberPhpIntegerKeys", () => {
        it("renumbers every key PHP stores as an integer, in order", () => {
            // docs/php-parity/Collection/unshift.json,
            // "unshift-numeric-key-order"
            expect(
                Utils.renumberPhpIntegerKeys([
                    ["2", "c"],
                    ["0", "a"],
                    ["1", "b"],
                ]),
            ).toEqual([
                ["0", "c"],
                ["1", "a"],
                ["2", "b"],
            ]);
        });

        it("counts a negative key, which reindexIntegerKeys leaves alone", () => {
            // docs/php-parity/Collection/unshift.json,
            // "unshift-negative-int-key"
            expect(
                Utils.renumberPhpIntegerKeys([
                    ["-1", "first"],
                    ["5", "second"],
                ]),
            ).toEqual([
                ["0", "first"],
                ["1", "second"],
            ]);
            expect(
                Utils.reindexIntegerKeys([
                    ["-1", "first"],
                    ["5", "second"],
                ]),
            ).toEqual([
                ["-1", "first"],
                ["0", "second"],
            ]);
        });

        it("leaves a string key where it is", () => {
            // docs/php-parity/Collection/unshift.json,
            // "unshift-mixed-key-order"
            expect(
                Utils.renumberPhpIntegerKeys([
                    ["2", "c"],
                    ["x", "v"],
                    ["0", "a"],
                ]),
            ).toEqual([
                ["0", "c"],
                ["x", "v"],
                ["1", "a"],
            ]);
        });
    });

    describe("readMapKey", () => {
        it("reads a key cast as PHP casts an array key", () => {
            expect(Utils.readMapKey(new Map([[1, "a"]]), "1")).toEqual({
                found: true,
                value: "a",
            });
            expect(Utils.readMapKey(new Map([["1", "a"]]), 1)).toEqual({
                found: true,
                value: "a",
            });
            expect(Utils.readMapKey(new Map([[true, "t"]]), 1)).toEqual({
                found: true,
                value: "t",
            });
            expect(Utils.readMapKey(new Map([["01", "a"]]), 1)).toEqual({
                found: false,
            });
        });

        it("finds a stored null or undefined", () => {
            expect(Utils.readMapKey(new Map([["k", null]]), "k")).toEqual({
                found: true,
                value: null,
            });
            expect(Utils.readMapKey(new Map([["k", undefined]]), "k")).toEqual({
                found: true,
                value: undefined,
            });
        });

        it("gives the last value of keys PHP stores as one", () => {
            expect(
                Utils.readMapKey(
                    new Map<unknown, string>([
                        [1, "a"],
                        ["1", "b"],
                    ]),
                    1,
                ),
            ).toEqual({ found: true, value: "b" });
        });

        it("reads a bigint key as the integer PHP stores", () => {
            // JS-only: PHP has no bigint; one is keyed by its digits, as keyedEntries lists it.
            expect(Utils.readMapKey(new Map([[10n, "x"]]), "10")).toEqual({
                found: true,
                value: "x",
            });
            expect(Utils.readMapKey(new Map([[10n, "x"]]), 10)).toEqual({
                found: true,
                value: "x",
            });
        });

        it.each(dateZones)(
            "finds a date under the text it has in $timezone",
            ({ timezone, text }) => {
                Utils.setDateTimezone(timezone);

                // JS-only: no PHP array holds an object as its key. keys() lists this one under its text.
                expect(
                    Utils.readMapKey(new Map([[carbon, "a"]]), text),
                ).toEqual({ found: true, value: "a" });
            },
        );

        it("passes over any other object, whether it has a text or not", () => {
            // JS-only: no PHP array holds an object as its key. Only a date counts as its text.
            const url = new URL("https://laravel.com/docs");

            expect(
                Utils.readMapKey(new Map([[url, "docs"]]), url.href),
            ).toEqual({ found: false });
        });

        it.each(mutes)("reads the other keys beside %s", (_kind, make) => {
            // JS-only: no PHP array holds an object as its key.
            const map = new Map<unknown, unknown>([
                [make(), "m"],
                ["b", 2],
            ]);

            expect(Utils.readMapKey(map, "b")).toEqual({
                found: true,
                value: 2,
            });
        });

        it("gives the last value of two dates with one text, which keyedEntries() lists both", () => {
            // JS-only: no PHP array holds an object as its key.
            const map = new Map([
                [new Date(0), "a"],
                [new Date(1), "b"],
            ]);

            Utils.setDateTimezone("UTC");

            expect(Utils.readMapKey(map, "1970-01-01 00:00:00")).toEqual({
                found: true,
                value: "b",
            });
            expect(Utils.keyedEntries(map)).toEqual([
                ["1970-01-01 00:00:00", "a"],
                ["1970-01-01 00:00:00", "b"],
            ]);
        });

        it("never matches a function key", () => {
            // JS-only: no PHP array holds a function as its key.
            const key = () => 1;

            expect(
                Utils.readMapKey(new Map([[key, "f"]]), String(key)),
            ).toEqual({ found: false });
        });

        it("never matches an object or a symbol key", () => {
            expect(
                Utils.readMapKey(new Map([[{}, "o"]]), "[object Object]"),
            ).toEqual({ found: false });
            expect(
                Utils.readMapKey(new Map([[Symbol("s"), "s"]]), "Symbol(s)"),
            ).toEqual({ found: false });
        });
    });

    describe("writeMapKey", () => {
        it("overwrites a key in its place", () => {
            const map = new Map<unknown, string>([
                [2, "c"],
                [0, "a"],
            ]);

            Utils.writeMapKey(map, "2", "C");

            expect([...map]).toEqual([
                [2, "C"],
                [0, "a"],
            ]);
        });

        it("adds a missing key under the key PHP stores", () => {
            const map = new Map<unknown, string>([
                [2, "c"],
                [0, "a"],
            ]);

            Utils.writeMapKey(map, "1", "b");
            Utils.writeMapKey(map, "01", "x");

            expect([...map]).toEqual([
                [2, "c"],
                [0, "a"],
                [1, "b"],
                ["01", "x"],
            ]);
        });

        it("keeps the first of two keys PHP stores as one and drops the other", () => {
            const map = new Map<unknown, unknown>([
                [1, "a"],
                ["x", 0],
                ["1", "b"],
            ]);

            Utils.writeMapKey(map, 1, "z");

            expect([...map]).toEqual([
                [1, "z"],
                ["x", 0],
            ]);
        });

        it("overwrites a bigint key in its place", () => {
            // JS-only: PHP has no bigint; one is keyed by its digits, as keyedEntries lists it.
            const map = new Map<unknown, string>([
                [10n, "x"],
                ["a", "y"],
            ]);

            Utils.writeMapKey(map, "10", "z");

            expect([...map]).toEqual([
                [10n, "z"],
                ["a", "y"],
            ]);
        });

        it("overwrites a boolean or null key under the key PHP stores for it", () => {
            // docs/php-parity/Arr/keyBy.json, "keyBy-scalar-key-cast": PHP stores true as 1 and null as "".
            const map = new Map<unknown, string>([
                [true, "t"],
                [null, "n"],
            ]);

            Utils.writeMapKey(map, 1, "T");
            Utils.writeMapKey(map, "", "N");

            expect([...map]).toEqual([
                [true, "T"],
                [null, "N"],
            ]);
        });

        it("overwrites a date under its text, in its place", () => {
            // JS-only: no PHP array holds an object as its key.
            const map = new Map<unknown, string>([
                [carbon, "date"],
                ["x", "x"],
            ]);

            Utils.setDateTimezone("UTC");
            Utils.writeMapKey(map, "2026-01-01 00:00:00", "DATE");

            const entries = [...map];

            expect(entries).toEqual([
                [carbon, "DATE"],
                ["x", "x"],
            ]);
            expect(entries[0]?.[0]).toBe(carbon);
        });

        it.each([
            ["two dates with one text", new Date(0), new Date(1)],
            ["a date and its text", new Date(0), "1970-01-01 00:00:00"],
            ["a text and its date", "1970-01-01 00:00:00", new Date(0)],
        ])(
            "writes the last of %s, which a read gives, and keeps the first",
            (_kind, first, last) => {
                // JS-only: no PHP array holds an object as its key.
                const map = new Map<unknown, unknown>([
                    [first, "a"],
                    ["x", 0],
                    [last, "b"],
                ]);

                Utils.setDateTimezone("UTC");
                Utils.writeMapKey(map, "1970-01-01 00:00:00", "z");

                expect([...map]).toEqual([
                    [first, "a"],
                    ["x", 0],
                    [last, "z"],
                ]);
                expect(Utils.readMapKey(map, "1970-01-01 00:00:00")).toEqual({
                    found: true,
                    value: "z",
                });
            },
        );

        it.each(mutes)("writes another key beside %s", (_kind, make) => {
            // JS-only: no PHP array holds an object as its key.
            const key = make();
            const map = new Map<unknown, unknown>([
                [key, "m"],
                ["b", 2],
            ]);

            Utils.writeMapKey(map, "b", 3);

            expect([...map.keys()]).toEqual([key, "b"]);
            expect([...map.values()]).toEqual(["m", 3]);
        });

        it("adds a text beside another object that has it", () => {
            // JS-only: no PHP array holds an object as its key. Only a date counts as its text.
            const url = new URL("https://laravel.com/docs");
            const map = new Map<unknown, string>([[url, "url"]]);

            Utils.writeMapKey(map, url.href, "text");

            expect([...map]).toEqual([
                [url, "url"],
                [url.href, "text"],
            ]);
        });

        it("leaves a symbol key alone", () => {
            const key = Symbol("s");
            const map = new Map<unknown, string>([[key, "s"]]);

            Utils.writeMapKey(map, "Symbol(s)", "x");

            expect([...map]).toEqual([
                [key, "s"],
                ["Symbol(s)", "x"],
            ]);
        });

        it("leaves an object key alone", () => {
            const key = {};
            const map = new Map<unknown, string>([[key, "o"]]);

            Utils.writeMapKey(map, "[object Object]", "s");

            expect([...map]).toEqual([
                [key, "o"],
                ["[object Object]", "s"],
            ]);
        });
    });

    describe("deleteMapKey", () => {
        it("removes every key PHP stores as the same one", () => {
            const map = new Map<unknown, string>([
                [1, "a"],
                ["1", "b"],
                [2, "c"],
            ]);

            Utils.deleteMapKey(map, "1");

            expect([...map]).toEqual([[2, "c"]]);
        });

        it("removes a bigint key by the integer PHP stores", () => {
            // JS-only: PHP has no bigint; one is keyed by its digits, as keyedEntries lists it.
            const map = new Map<unknown, string>([
                [10n, "x"],
                ["a", "y"],
            ]);

            Utils.deleteMapKey(map, 10);

            expect([...map]).toEqual([["a", "y"]]);
        });

        it("removes a boolean or null key by the key PHP stores for it, and never a symbol key", () => {
            // docs/php-parity/Arr/keyBy.json, "keyBy-scalar-key-cast": PHP stores true as 1 and null as "".
            const key = Symbol("s");
            const map = new Map<unknown, string>([
                [true, "t"],
                [null, "n"],
                [key, "s"],
            ]);

            Utils.deleteMapKey(map, 1);
            Utils.deleteMapKey(map, "");
            Utils.deleteMapKey(map, "Symbol(s)");

            expect([...map]).toEqual([[key, "s"]]);
        });

        it("removes every date with the given text", () => {
            // JS-only: no PHP array holds an object as its key.
            const map = new Map<unknown, unknown>([
                [new Date(0), "a"],
                ["x", 0],
                [new Date(1), "b"],
            ]);

            Utils.setDateTimezone("UTC");
            Utils.deleteMapKey(map, "1970-01-01 00:00:00");

            expect([...map]).toEqual([["x", 0]]);
        });

        it("keeps any other object with the given text", () => {
            // JS-only: no PHP array holds an object as its key. Only a date counts as its text.
            const url = new URL("https://laravel.com/docs");
            const map = new Map([[url, "docs"]]);

            Utils.deleteMapKey(map, url.href);

            expect([...map]).toEqual([[url, "docs"]]);
        });

        it.each(mutes)("removes another key beside %s", (_kind, make) => {
            // JS-only: no PHP array holds an object as its key.
            const key = make();
            const map = new Map<unknown, unknown>([
                [key, "m"],
                ["b", 2],
            ]);

            Utils.deleteMapKey(map, "b");

            expect([...map.keys()]).toEqual([key]);
        });

        it("leaves the other keys in their order", () => {
            // docs/php-parity/Arr/forget.json, "forget-nested-keeps-other-keys"
            const map = new Map<unknown, string>([
                [2, "c"],
                [0, "a"],
                [1, "b"],
            ]);

            Utils.deleteMapKey(map, 0);

            expect([...map]).toEqual([
                [2, "c"],
                [1, "b"],
            ]);
        });
    });

    describe("nextIntegerKey", () => {
        it("is one past the highest integer key", () => {
            // docs/php-parity/Arr/push.json, "push-leaf-after-highest-int-key"
            // docs/php-parity/Arr/push.json, "push-out-of-order-leaf-appends-after-highest"
            expect(Utils.nextIntegerKey({ k: 1, 5: "z" })).toBe(6);
            expect(
                Utils.nextIntegerKey(
                    new Map([
                        [2, "c"],
                        [0, "a"],
                    ]),
                ),
            ).toBe(3);
        });

        it("starts at 0 when no integer key exists", () => {
            expect(Utils.nextIntegerKey({ a: 1, "01": 2, "1.5": 3 })).toBe(0);
            expect(Utils.nextIntegerKey(new Map())).toBe(0);
        });

        it("follows PHP 8.3 past a negative highest key", () => {
            // docs/php-parity/Arr/push.json, "push-leaf-negative-int-key"
            // docs/php-parity/Arr/push.json, "push-null-key-negative-int-key"
            expect(Utils.nextIntegerKey({ "-5": "n" })).toBe(-4);
            expect(Utils.nextIntegerKey(new Map([[-5, "n"]]))).toBe(-4);
        });

        it("reads keys above the array-index range", () => {
            expect(
                Utils.nextIntegerKey({ "6000000000": "a", "5000000000": "b" }),
            ).toBe(6000000001);
        });
    });
});

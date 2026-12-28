import { collect } from "@tolki/collection";
import * as Data from "@tolki/data";
import { setDateTimezone } from "@tolki/utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ItemsTarget } from "../../path/__tests__/item-rows.js";
import {
    carbon,
    dateZones,
    refusedKeys,
} from "../../utils/__tests__/date-rows.js";
import { Text } from "../../utils/__tests__/text-rows.js";

const text = "2026-01-01 00:00:00";
const row = { d: carbon, v: 1 };
const keyError = new TypeError(
    "array_key_exists(): Argument #1 ($key) must be a valid array offset type",
);
const offsetError = new TypeError("Cannot access offset of type Date on array");

/** The array of the probes, which holds a value under the text of the date, and a list, which has no such key. */
const arrays = () => [{ [text]: 1, x: 2 }, [1, 2]] as const;

// For keys the types reject.
const apply = (
    method: (...args: never[]) => unknown,
    ...args: unknown[]
): unknown => Reflect.apply(method, undefined, args);

beforeEach(() => setDateTimezone("UTC"));
afterEach(() => setDateTimezone(null));

describe("dataSet", () => {
    it.each(dateZones)(
        "writes under the text a date has in $timezone",
        ({ timezone, text }) => {
            setDateTimezone(timezone);

            // docs/php-parity/Arr/date-as-text.json, "set-utc" and "set-new-york"
            expect(apply(Data.dataSet, { [text]: 1, x: 2 }, carbon, 9)).toEqual(
                { [text]: 9, x: 2 },
            );
            // docs/php-parity/Helpers/date-as-text.json, "data_set-utc" and "data_set-new-york"
            expect(apply(Data.dataSet, {}, carbon, 1)).toEqual({ [text]: 1 });
        },
    );
});

describe("dataAdd", () => {
    it("throws for a date as the key", () => {
        // docs/php-parity/Arr/date-as-text.json, "add-utc"
        for (const data of [{}, []]) {
            expect(() => apply(Data.dataAdd, data, carbon, 1)).toThrow(
                new TypeError("Cannot access offset of type Date on array"),
            );
        }
    });
});

describe("dataGet", () => {
    it.each(dateZones)(
        "finds a value by the text that a date has in $timezone",
        ({ timezone, text }) => {
            setDateTimezone(timezone);

            // docs/php-parity/Helpers/date-as-text.json, "data_get-utc" and "data_get-new-york"
            for (const data of [
                { [text]: 1, x: 2 },
                new Map([[text, 1]]),
                new ItemsTarget({ [text]: 1 }),
            ]) {
                expect(apply(Data.dataGet, data, carbon)).toBe(1);
            }

            // JS-only: JavaScript's text of a date is no key of Laravel's.
            expect(
                apply(Data.dataGet, { [String(carbon)]: 1 }, carbon, "none"),
            ).toBe("none");
        },
    );

    it("reads a list as a path", () => {
        const nested = { a: { b: 1 } };

        // docs/php-parity/Helpers/date-as-text.json, "data_get-list-key" and "data_get-collection-data"
        for (const data of [
            nested,
            new Map(Object.entries(nested)),
            new ItemsTarget(nested),
        ]) {
            expect(apply(Data.dataGet, data, ["a", "b"], "none")).toBe(1);
            expect(apply(Data.dataGet, data, ["a"], "none")).toEqual({ b: 1 });
            expect(apply(Data.dataGet, data, ["z"], "none")).toBe("none");
        }

        // docs/php-parity/Helpers/date-as-text.json, "data_get-list-data"
        expect(apply(Data.dataGet, [["x"]], [0, 0], "none")).toBe("x");
        expect(apply(Data.dataGet, [["x"]], ["0"], "none")).toEqual(["x"]);
        expect(apply(Data.dataGet, [["x"]], [5], "none")).toBe("none");
    });

    it("finds no key of a collection that is the data itself", () => {
        const data = collect({ a: { b: 1 } });

        // docs/php-parity/Helpers/date-as-text.json, "data_get-collection-data"
        // JS-only: Laravel gives 1. Here the items of a collection that is the data itself are read by position.
        expect(apply(Data.dataGet, data, ["a", "b"], "none")).toBe("none");
        expect(apply(Data.dataGet, data, new Text("a.b"), "none")).toBe("none");
        expect(apply(Data.dataGet, data, [0, "b"], "none")).toBe(1);
    });

    it("gives the data itself for a list that starts with no name", () => {
        // docs/php-parity/Helpers/date-as-text.json, "data_get-list-empty"
        for (const data of [
            { a: { b: 1 } },
            [["x"]],
            new Map([["a", 1]]),
            new Set([1]),
            collect({ a: 1 }),
            new Text("a"),
            null,
            5,
        ]) {
            for (const key of [[], [null], [undefined, "a"]]) {
                expect(apply(Data.dataGet, data, key, "none")).toBe(data);
            }
        }
    });

    it.each([
        ["never a path", { "a.b": 1, a: { b: 2 } }, ["a", "b"], 2],
        ["with its dot", { a: { b: 1 } }, ["a.b"], "none"],
        ["for a fraction", { 1: { 5: "x" } }, [1.5], "none"],
        ["for an address", { u: { "ann@x.io": 7 } }, ["u", "ann@x.io"], 7],
        ["for true, which is 1", { 1: "x" }, [true], "x"],
        ["that holds null", { a: null }, ["a"], null],
        ["of a list that holds null", [null], [0], null],
    ])("reads an item of a list as one name, %s", (_case, data, key, found) => {
        // docs/php-parity/Helpers/date-as-text.json, "data_get-list-names"
        const map = new Map(Object.entries(data));

        expect(apply(Data.dataGet, data, key, "none")).toEqual(found);
        expect(apply(Data.dataGet, map, key, "none")).toEqual(found);
    });

    it("reads each item under a *, and ends at a null", () => {
        // docs/php-parity/Helpers/date-as-text.json, "data_get-list-marks"
        const rows = [{ n: 1 }, { n: 2 }, {}];
        const nested = { a: { b: 1 } };

        expect(apply(Data.dataGet, rows, ["*", "n"])).toEqual([1, 2, null]);
        expect(apply(Data.dataGet, nested, ["a", null, "b"])).toBe(nested.a);
        expect(apply(Data.dataGet, [[1], [2]], ["{last}", "{first}"])).toBe(2);
    });

    it("reads the path to a null once, so a generator on it keeps its items", () => {
        const g = (function* () {
            yield 1;
            yield 2;
        })();

        // docs/php-parity/Helpers/date-as-text.json, "data_get-list-generator"
        expect(apply(Data.dataGet, { g }, ["g", "*", null], "none")).toEqual([
            1, 2,
        ]);
    });

    it("reads any other object by its text", () => {
        const data = { a: { b: 1 } };

        // docs/php-parity/Helpers/date-as-text.json, "data_get-stringable-key" and "data_get-list-data"
        expect(apply(Data.dataGet, data, new Text("a.b"))).toBe(1);
        expect(apply(Data.dataGet, data, new Text("a"))).toEqual({ b: 1 });
        expect(apply(Data.dataGet, data, new Text("z"), "none")).toBe("none");
        expect(apply(Data.dataGet, [["x"]], new Text("0.0"))).toBe("x");
    });

    it("throws for an object without a text", () => {
        // docs/php-parity/Helpers/date-as-text.json, "data_get-object-key"
        // JS-only: the message is the one of get(), where PHP names the explode() that splits the text.
        class Point {}

        for (const data of [{ a: 1 }, new Map([["a", 1]])]) {
            expect(() => apply(Data.dataGet, data, new Point())).toThrow(
                new TypeError("Cannot access offset of type Point on array"),
            );
        }
    });

    it.each([
        ["a list", [["a"]], "array"],
        ["an object with a text", [new Text("a"), "b"], "Text"],
        ["a date after a key", ["a", carbon], "Date"],
        ["a date under a *", ["*", carbon], "Date"],
        ["a function", [() => "a"], "Closure"],
    ])("throws for a list that holds %s", (_kind, key, type) => {
        // docs/php-parity/Helpers/date-as-text.json, "data_get-list-refused"
        const nested = { a: { b: 1, [String(carbon)]: 1 } };
        const error = new TypeError(
            `Cannot access offset of type ${type} on array`,
        );

        for (const data of [
            nested,
            new Map(Object.entries(nested)),
            new ItemsTarget(nested),
        ]) {
            expect(() => apply(Data.dataGet, data, key, "none")).toThrow(error);
        }
    });

    it.each([
        ["a list", [[0]], "array"],
        ["a date", [carbon], "Date"],
        ["a date after an index", [0, carbon], "Date"],
    ])("throws for %s in the path of a list", (_kind, key, type) => {
        // docs/php-parity/Helpers/date-as-text.json, "data_get-list-refused"
        for (const data of [[["x"]], collect([["x"]])]) {
            expect(() => apply(Data.dataGet, data, key, "none")).toThrow(
                new TypeError(`Cannot access offset of type ${type} on array`),
            );
        }
    });

    it("ends before an object that the path does not reach", () => {
        // docs/php-parity/Helpers/date-as-text.json, "data_get-list-unreached"
        const nested = { a: { b: 1 } };

        for (const [key, found] of [
            [["x", carbon], "none"],
            [["a", "b", carbon], "none"],
            [["a", null, carbon], nested.a],
            // JS-only: PHP has no undefined, which ends a path here as null does.
            [["a", undefined, carbon], nested.a],
        ]) {
            expect(apply(Data.dataGet, nested, key, "none")).toBe(found);
        }

        expect(apply(Data.dataGet, null, [carbon], "none")).toBe("none");
        expect(apply(Data.dataGet, 5, [0], "none")).toBe("none");
    });

    it("ends at an object that is no array", () => {
        // docs/php-parity/Helpers/date-as-text.json, "data_get-list-unreached"
        // JS-only: PHP has no Set, which has no keys to read here.
        class Point {}

        for (const held of [new Point(), carbon, new Set([1])]) {
            expect(
                apply(Data.dataGet, { a: held }, ["a", carbon], "none"),
            ).toBe("none");
        }
    });

    it("reads the items of a Set or a generator by position", () => {
        // JS-only: PHP has no Set, and data_get() gives the default for a generator that is the data itself, as
        // docs/php-parity/Helpers/date-as-text.json, "data_get-list-generator" shows.
        const rows = function* () {
            yield { n: 1 };
        };

        for (const data of [new Set([{ n: 1 }]), rows()]) {
            expect(apply(Data.dataGet, data, [0, "n"], "none")).toBe(1);
        }
    });

    it("throws for a date anywhere after a *, also where no array has to hold it", () => {
        // docs/php-parity/Helpers/date-as-text.json, "data_get-list-unreached" and "data_get-list-unreached-each"
        // JS-only: Laravel gives [] for no item, and null for an item whose path ends before the date.
        for (const [data, key] of [
            [[], ["*", carbon]],
            [[1], ["*", carbon]],
            [[{ a: 1 }], ["*", "x", carbon]],
            [[{ a: 1 }], ["*", "a", carbon]],
        ]) {
            expect(() => apply(Data.dataGet, data, key)).toThrow(offsetError);
        }
    });

    it("finds nothing under a class in a list", () => {
        // JS-only: PHP takes a class by its name, which a minifier changes here.
        class Panel {}

        expect(
            apply(Data.dataGet, { [String(Panel)]: 1 }, [Panel], "none"),
        ).toBe("none");
    });

    it("asks a default that is a function only when a list finds nothing", () => {
        const data = { a: 1 };
        const fallback = vi.fn(() => "none");

        expect(apply(Data.dataGet, data, ["a"], fallback)).toBe(1);
        expect(fallback).not.toHaveBeenCalled();
        expect(apply(Data.dataGet, data, ["z"], fallback)).toBe("none");
        expect(apply(Data.dataGet, data, ["z"])).toBeNull();
    });
});

describe("dataHas", () => {
    it.each(dateZones)(
        "finds the text that a date has in $timezone",
        ({ timezone, text }) => {
            setDateTimezone(timezone);

            // docs/php-parity/Helpers/date-as-text.json, "data_has-utc" and "data_has-new-york"
            for (const data of [{ [text]: 1, x: 2 }, new Map([[text, 1]])]) {
                expect(apply(Data.dataHas, data, carbon)).toBe(true);
            }

            // docs/php-parity/Helpers/date-as-text.json, "data_has-list-data"
            expect(apply(Data.dataHas, [1, 2], carbon)).toBe(false);
            // JS-only: JavaScript's text of a date is no key of Laravel's.
            expect(apply(Data.dataHas, { [String(carbon)]: 1 }, carbon)).toBe(
                false,
            );
        },
    );

    it("is false for a date in a list of keys", () => {
        // docs/php-parity/Helpers/date-as-text.json, "data_has-list-key"
        // JS-only: PHP throws, where has() here finds nothing under a key that no array can hold.
        const data = { [text]: 1, [String(carbon)]: 1 };

        for (const given of [data, new Map(Object.entries(data))]) {
            expect(apply(Data.dataHas, given, [carbon])).toBe(false);
        }
    });

    it("finds the text of any other object", () => {
        const data = { a: { b: 1 } };

        // docs/php-parity/Helpers/date-as-text.json, "data_has-stringable-key"
        expect(apply(Data.dataHas, data, new Text("a.b"))).toBe(true);
        expect(apply(Data.dataHas, data, new Text("a"))).toBe(true);
        expect(apply(Data.dataHas, data, new Text("z"))).toBe(false);
    });
});

describe("dataForget", () => {
    it.each(dateZones)(
        "removes the text that a date has in $timezone",
        ({ timezone, text }) => {
            setDateTimezone(timezone);

            // docs/php-parity/Helpers/date-as-text.json, "data_forget-utc" and "data_forget-new-york"
            const data = { [text]: 1, x: 2 };

            for (const given of [data, new Map(Object.entries(data))]) {
                expect(apply(Data.dataForget, given, carbon)).toEqual({ x: 2 });
            }

            // docs/php-parity/Helpers/date-as-text.json, "data_forget-list-data"
            expect(apply(Data.dataForget, [1, 2], carbon)).toEqual([1, 2]);
        },
    );

    it("throws for a date in a list of keys", () => {
        // docs/php-parity/Helpers/date-as-text.json, "data_forget-list-key"
        // JS-only: the message is the one of forget().
        const data = { [text]: 1, [String(carbon)]: 1 };

        for (const given of [data, new Map(Object.entries(data))]) {
            expect(() => apply(Data.dataForget, given, [carbon])).toThrow(
                keyError,
            );
        }
    });

    it("removes the text of any other object", () => {
        const data = { a: { b: 1 }, x: 2 };

        // docs/php-parity/Helpers/date-as-text.json, "data_forget-stringable-key"
        expect(apply(Data.dataForget, data, new Text("a.b"))).toEqual({
            a: {},
            x: 2,
        });
        expect(apply(Data.dataForget, data, new Text("a"))).toEqual({ x: 2 });
    });
});

describe.each(["dataHasAll", "dataHasAny"] as const)("%s", (name) => {
    it("finds nothing for a date, under Laravel's text of it or JavaScript's", () => {
        // docs/php-parity/Arr/date-as-text.json, "hasAll-utc" and "hasAny-utc"
        const data = { [text]: 1, [String(carbon)]: 1 };

        for (const given of [data, new Map(Object.entries(data))]) {
            expect(apply(Data[name], given, carbon)).toBe(false);
            expect(apply(Data[name], given, [carbon])).toBe(false);
        }
    });
});

describe("a Map with a date as a key", () => {
    it("is read and written under the text of the date", () => {
        // JS-only: no PHP array holds a date as its key.
        const map = new Map([[carbon, 1]]);
        const key = `m.${text}`;

        expect(Data.dataGet(map, text)).toBe(1);
        expect(Data.dataGet({ m: map }, key)).toBe(1);
        expect(Data.dataHas({ m: map }, key)).toBe(true);
        expect(Data.dataSet({ m: map }, key, 7)).toEqual({
            m: new Map([[carbon, 7]]),
        });
        expect(Data.dataForget({ m: map }, key)).toEqual({ m: new Map() });
    });
});

describe("dataPull", () => {
    it("throws for a date as the key", () => {
        // docs/php-parity/Arr/date-as-text.json, "pull-utc"
        // JS-only: the message names the class that the key has in JavaScript, Date, where PHP names Carbon.
        for (const data of arrays()) {
            expect(() => apply(Data.dataPull, data, carbon)).toThrow(
                offsetError,
            );
        }
    });
});

describe("dataPrepend", () => {
    it.each(refusedKeys)("throws for $kind as the key", ({ key, error }) => {
        // docs/php-parity/Arr/date-as-text.json, "prepend-date-key-utc", "prepend-stringable-key",
        // "prepend-object-key", "prepend-array-key", "prepend-closure-key"
        for (const data of arrays()) {
            expect(() => apply(Data.dataPrepend, data, 9, key)).toThrow(error);
        }
    });
});

describe("dataPush", () => {
    it("pushes onto the list under the text of a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "push-held-date-key"
        expect(apply(Data.dataPush, { [text]: [1] }, carbon, 9)).toEqual({
            [text]: [1, 9],
        });
    });
});

describe("dataOnly", () => {
    it("keeps nothing for a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "only-utc"
        const [keyed, list] = arrays();

        expect(apply(Data.dataOnly, keyed, [carbon])).toEqual({});
        expect(apply(Data.dataOnly, list, [carbon])).toEqual([]);
    });
});

describe("dataExcept", () => {
    it("throws for a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "except-utc"
        for (const data of arrays()) {
            expect(() => apply(Data.dataExcept, data, [carbon])).toThrow(
                keyError,
            );
        }
    });
});

describe("dataKeyBy", () => {
    it("files an item under the text of a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "keyBy-utc" and "keyBy-callback-utc"
        for (const data of [[row], { a: row }]) {
            expect(apply(Data.dataKeyBy, data, "d")).toEqual({ [text]: row });
            expect(
                apply(Data.dataKeyBy, data, (item: typeof row) => item.d),
            ).toEqual({ [text]: row });
        }
    });
});

describe("dataPluck", () => {
    it("files a value under the text of a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "pluck-key-utc" and "pluck-key-callback-utc"
        for (const data of [[row], { a: row }]) {
            expect(apply(Data.dataPluck, data, "v", "d")).toEqual({
                [text]: 1,
            });
            expect(
                apply(Data.dataPluck, data, "v", (item: typeof row) => item.d),
            ).toEqual({ [text]: 1 });
        }
    });
});

describe("dataCombine", () => {
    it("files a value under the text of a date", () => {
        // docs/php-parity/Collection/date-as-text.json, "combine-utc"
        expect(apply(Data.dataCombine, [carbon], [1])).toEqual({ [text]: 1 });
        expect(apply(Data.dataCombine, { a: carbon }, { b: 1 })).toEqual({
            [text]: 1,
        });
    });
});

describe("dataMapWithKeys", () => {
    it.each(dateZones)(
        "files a value under the text a date has in $timezone",
        ({ timezone, text }) => {
            setDateTimezone(timezone);

            // docs/php-parity/Arr/date-as-text.json, "mapWithKeys-utc" and "mapWithKeys-new-york"
            // JS-only: PHP throws for a date that the callback does not cast itself, as no array can hold it as a key.
            for (const data of [["a"], { x: "a" }]) {
                expect(
                    apply(Data.dataMapWithKeys, data, () => [carbon, 1]),
                ).toEqual({ [text]: 1 });
            }
        },
    );
});

describe("dataFlip", () => {
    it("skips a date", () => {
        // docs/php-parity/Collection/date-as-text.json, "flip-utc"
        for (const data of [[carbon], { a: carbon }]) {
            expect(apply(Data.dataFlip, data)).toEqual({});
        }
    });
});

describe("dataSelect", () => {
    it("throws for a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "select-utc"
        const [item] = arrays();

        for (const data of [[item], { a: item }]) {
            expect(() => apply(Data.dataSelect, data, [carbon])).toThrow(
                keyError,
            );
        }
    });
});

describe("dataJoin", () => {
    it("glues with the text of a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "join-glue"
        for (const data of [["a", "b"], { x: "a", y: "b" }]) {
            expect(apply(Data.dataJoin, data, carbon)).toBe(`a${text}b`);
        }
    });
});

describe("dataDot", () => {
    it("prepends the text of a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "dot-prepend-keyed" and "dot-prepend-list"
        expect(apply(Data.dataDot, { b: { c: 2 } }, carbon)).toEqual({
            [`${text}b.c`]: 2,
        });
        expect(apply(Data.dataDot, [["b"]], carbon)).toEqual({
            [`${text}0.0`]: "b",
        });
    });
});

describe("dataPrependKeysWith", () => {
    it("prepends the text of a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "prependKeysWith-utc"
        expect(apply(Data.dataPrependKeysWith, { a: 1 }, carbon)).toEqual({
            [`${text}a`]: 1,
        });
        expect(apply(Data.dataPrependKeysWith, [1], carbon)).toEqual({
            [`${text}0`]: 1,
        });
    });
});

describe("dataToCssClasses", () => {
    it("writes a date as its text", () => {
        // docs/php-parity/Arr/date-as-text.json, "toCssClasses-utc"
        expect(apply(Data.dataToCssClasses, [carbon])).toBe(text);
        expect(apply(Data.dataToCssClasses, { 0: carbon })).toBe(text);
    });
});

describe("dataToCssStyles", () => {
    it("writes a date as its text", () => {
        // docs/php-parity/Arr/date-as-text.json, "toCssStyles-utc"
        expect(apply(Data.dataToCssStyles, [carbon])).toBe(`${text};`);
        expect(apply(Data.dataToCssStyles, { 0: carbon })).toBe(`${text};`);
    });
});

describe("dataSort", () => {
    it("compares a date by its text", () => {
        // docs/php-parity/Arr/date-as-text.json, "sort-utc"
        const later = "2026-01-01 00:00:01";

        expect(Data.dataSort([later, carbon])).toEqual([carbon, later]);
        expect(
            Object.values(Data.dataSort({ a: later, b: carbon }) as object),
        ).toEqual([carbon, later]);
    });
});

describe("dataString", () => {
    it("throws for a date, which is no string", () => {
        // docs/php-parity/Arr/date-as-text.json, "string-utc"
        expect(() => Data.dataString({ a: carbon }, "a")).toThrow(
            "Object value for key [a] must be a string, object found.",
        );
    });
});

describe.each([
    { name: "dataString", value: "x", type: "a string" },
    { name: "dataInteger", value: 5, type: "an integer" },
    { name: "dataFloat", value: 1.5, type: "a float" },
    { name: "dataBoolean", value: true, type: "a boolean" },
    { name: "dataItem", value: { a: 1 }, type: "an object" },
] as const)("$name with an object as the key", ({ name, value, type }) => {
    it("finds a value by the text of a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "string-date-key", "integer-date-key", "float-date-key",
        // "boolean-date-key" and "array-date-key"
        expect(apply(Data[name], { [text]: value }, carbon)).toEqual(value);
    });

    it("names the text of a date that finds nothing", () => {
        // docs/php-parity/Arr/date-as-text.json, "string-missing-date-key", "integer-missing-date-key",
        // "float-missing-date-key", "boolean-missing-date-key" and "array-missing-date-key"
        // JS-only: the message says "Object" for a record, as a record is one here.
        expect(() => apply(Data[name], { x: value }, carbon)).toThrow(
            `Object value for key [${text}] must be ${type}, NULL found.`,
        );
        expect(() => apply(Data[name], [value], carbon)).toThrow(
            `Array value for key [${text}] must be `,
        );
    });
});

describe("dataQuery", () => {
    it("writes nothing for a date, whose fields are hidden", () => {
        // docs/php-parity/Arr/date-as-text.json, "query-utc"
        expect(Data.dataQuery({ d: carbon })).toBe("");
    });
});

describe("dataDot", () => {
    it("keeps a date as it is", () => {
        // docs/php-parity/Arr/date-as-text.json, "dot-utc"
        expect(Data.dataDot({ a: carbon })).toEqual({ a: carbon });
    });
});

describe("dataJoin", () => {
    it("joins dates by their text", () => {
        // docs/php-parity/Arr/date-as-text.json, "join-utc" and "join-final-glue-utc"
        for (const data of [[carbon, carbon], { a: carbon, b: carbon }]) {
            expect(apply(Data.dataJoin, data, ", ")).toBe(`${text}, ${text}`);
            expect(apply(Data.dataJoin, data, ", ", " and ")).toBe(
                `${text} and ${text}`,
            );
        }
    });

    it("joins a date after a text", () => {
        // docs/php-parity/Arr/date-as-text.json, "join-text-first-utc"
        expect(apply(Data.dataJoin, ["a", carbon], ", ")).toBe(`a, ${text}`);
    });
});

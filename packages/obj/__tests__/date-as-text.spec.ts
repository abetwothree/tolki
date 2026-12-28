import { runInNewContext } from "node:vm";

import * as Obj from "@tolki/obj";
import { setDateTimezone } from "@tolki/utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
    carbon,
    dateZones,
    refusedKeys,
} from "../../utils/__tests__/date-rows.js";
import { Mute, Reads, Text } from "../../utils/__tests__/text-rows.js";

const text = "2026-01-01 00:00:00";
const row = { d: carbon, v: 1 };
const keyError = new TypeError(
    "array_key_exists(): Argument #1 ($key) must be a valid array offset type",
);
const offsetError = new TypeError("Cannot access offset of type Date on array");

/** The array of the probes, which holds a value under the text of the date. */
const held = () => ({ [text]: 1, x: 2 });

/** Objects that hold a value under Laravel's text of the date and under JavaScript's, which no key of an array is. */
const dateHolders = [
    held(),
    { [String(carbon)]: 1 },
    new Map([[String(carbon), 1]]),
];

// For keys the types reject.
const apply = (
    method: (...args: never[]) => unknown,
    ...args: unknown[]
): unknown => Reflect.apply(method, undefined, args);

beforeEach(() => setDateTimezone("UTC"));
afterEach(() => setDateTimezone(null));

describe("get", () => {
    // docs/php-parity/Arr/date-as-text.json, "get-closure-key"
    // JS-only: PHP throws for a closure too, where a function as the key gives the default here, as a class does.
    const keys = refusedKeys.filter(({ kind }) => kind !== "a function");

    it.each(keys)("throws for $kind as the key", ({ key, error }) => {
        // docs/php-parity/Arr/date-as-text.json, "get-utc", "get-stringable-key", "get-object-key", "get-array-key" and
        // "get-empty-array-key"
        // JS-only: the message names the class that the key has in JavaScript, such as Date for a Carbon.
        for (const data of [held(), { [String(key)]: 1 }]) {
            expect(() => apply(Obj.get, data, key)).toThrow(error);
            expect(() => apply(Obj.get, data, key, "none")).toThrow(error);
        }
    });

    it("gives the default for any key over data that is no array", () => {
        // docs/php-parity/Arr/date-as-text.json, "get-no-array"
        for (const { key } of refusedKeys) {
            expect(apply(Obj.get, 5, key, "none")).toBe("none");
        }
    });
});

describe("has", () => {
    it("is false for a date as the key", () => {
        // docs/php-parity/Arr/date-as-text.json, "has-utc"
        for (const data of dateHolders) {
            expect(apply(Obj.has, data, carbon)).toBe(false);
        }
    });

    it("is false for a date in a list of keys", () => {
        // docs/php-parity/Arr/date-as-text.json, "has-list-utc"
        // JS-only: PHP throws, where has() here finds nothing under a key that no array can hold.
        for (const data of dateHolders) {
            expect(apply(Obj.has, data, [carbon])).toBe(false);
        }
    });

    it("is false for a date of another realm", () => {
        const date: unknown = runInNewContext(
            "new Date('2026-01-01T00:00:00Z')",
        );

        // docs/php-parity/Arr/date-as-text.json, "has-utc"
        // JS-only: PHP has no realms, so the date comes from Node's vm.
        for (const data of dateHolders) {
            expect(apply(Obj.has, data, date)).toBe(false);
        }
    });

    it("takes any other object with a text by that text", () => {
        // docs/php-parity/Arr/date-as-text.json, "has-stringable-key"
        expect(apply(Obj.has, { b: 1 }, new Text("b"))).toBe(true);
        expect(apply(Obj.has, { b: 1 }, new Text("c"))).toBe(false);
    });
});

describe("a Map with a date as a key", () => {
    /** The values of the Map under m, in its order. */
    const items = (data: unknown): unknown[] => [
        ...(data as { m: Map<unknown, unknown> }).m.values(),
    ];

    // JS-only: no PHP array holds a date as its key.
    it.each(dateZones)(
        "is read and written under the text that keys() gives in $timezone",
        ({ timezone, text }) => {
            setDateTimezone(timezone);

            const map = new Map([[carbon, 1]]);
            const [key = ""] = Obj.keys(map);

            expect(key).toBe(text);
            expect(Obj.get(map, key)).toBe(1);
            expect(Obj.get({ m: map }, `m.${key}`)).toBe(1);
            expect(Obj.has(map, key)).toBe(true);
            expect(Obj.has({ m: map }, `m.${key}`)).toBe(true);
            expect(Obj.set({ m: map }, `m.${key}`, 7)).toEqual({
                m: new Map([[carbon, 7]]),
            });
            expect(Obj.forget({ m: map }, `m.${key}`)).toEqual({
                m: new Map(),
            });
        },
    );

    it("lists two dates of one second, of which a read and a write take the last", () => {
        const map = new Map([
            [carbon, 1],
            [new Date(carbon.getTime() + 1), 2],
        ]);

        expect(Obj.keys(map)).toEqual([text, text]);
        expect(Obj.values(map)).toEqual([1, 2]);
        expect(Obj.get(map, text)).toBe(2);
        expect(items(Obj.set({ m: map }, `m.${text}`, 7))).toEqual([1, 7]);
        expect(Obj.forget({ m: map }, `m.${text}`)).toEqual({ m: new Map() });
    });

    it("keeps the other of two dates of one second when a path goes below them", () => {
        const map = new Map([
            [carbon, { a: 1 }],
            [new Date(carbon.getTime() + 1), { b: 2 }],
        ]);

        expect(items(Obj.forget({ m: map }, `m.${text}.zzz`))).toEqual([
            { a: 1 },
            { b: 2 },
        ]);
        expect(items(Obj.forget({ m: map }, `m.${text}.b`))).toEqual([
            { a: 1 },
            {},
        ]);
        expect(items(Obj.set({ m: map }, `m.${text}.c`, 3))).toEqual([
            { a: 1 },
            { b: 2, c: 3 },
        ]);
    });
});

describe.each(["hasAll", "hasAny"] as const)("%s", (name) => {
    it("is false for a date as the key and in a list of keys", () => {
        // docs/php-parity/Arr/date-as-text.json, "hasAll-utc" and "hasAny-utc"
        for (const data of dateHolders) {
            expect(apply(Obj[name], data, carbon)).toBe(false);
            expect(apply(Obj[name], data, [carbon])).toBe(false);
        }
    });
});

describe("exists", () => {
    it("is false for a date as the key", () => {
        // docs/php-parity/Arr/date-as-text.json, "exists-utc"
        // JS-only: PHP throws, where exists() here finds nothing under a key that no array can hold.
        expect(apply(Obj.exists, held(), carbon)).toBe(false);
    });
});

describe("set", () => {
    it.each(dateZones)(
        "writes under the text a date has in $timezone",
        ({ timezone, text }) => {
            setDateTimezone(timezone);

            // docs/php-parity/Arr/date-as-text.json, "set-utc" and "set-new-york"
            expect(apply(Obj.set, { [text]: 1, x: 2 }, carbon, 9)).toEqual({
                [text]: 9,
                x: 2,
            });
        },
    );
});

describe("add", () => {
    it("throws for a date as the key", () => {
        // docs/php-parity/Arr/date-as-text.json, "add-utc"
        expect(() => apply(Obj.add, {}, carbon, 1)).toThrow(
            new TypeError("Cannot access offset of type Date on array"),
        );
    });
});

describe("pull", () => {
    it("throws for a date as the key", () => {
        // docs/php-parity/Arr/date-as-text.json, "pull-utc"
        // JS-only: the message names the class that the key has in JavaScript, Date, where PHP names Carbon.
        const data = held();

        expect(() => apply(Obj.pull, data, carbon)).toThrow(offsetError);
        expect(data).toEqual(held());
    });
});

describe("prepend", () => {
    it.each(refusedKeys)("throws for $kind as the key", ({ key, error }) => {
        // docs/php-parity/Arr/date-as-text.json, "prepend-date-key-utc", "prepend-stringable-key",
        // "prepend-object-key", "prepend-array-key", "prepend-closure-key"
        const data = held();

        expect(() => apply(Obj.prepend, data, 9, key)).toThrow(error);
        expect(data).toEqual(held());
    });
});

describe("push", () => {
    it("pushes onto the list under the text of a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "push-date-key" and "push-held-date-key"
        expect(apply(Obj.push, {}, carbon, 9)).toEqual({ [text]: [9] });
        expect(apply(Obj.push, { [text]: [1] }, carbon, 9)).toEqual({
            [text]: [1, 9],
        });
    });

    it("names the text of a date that holds no list", () => {
        // docs/php-parity/Arr/date-as-text.json, "push-text-under-date-key"
        expect(() => apply(Obj.push, { [text]: "a" }, carbon, 9)).toThrow(
            `Array value for key [${text}] must be an array, string found.`,
        );
    });

    it("writes under the text of a date over data that is no array", () => {
        // JS-only: PHP throws for the data.
        expect(apply(Obj.push, 5, carbon, 9)).toEqual({ [text]: [9] });
    });
});

describe("forget", () => {
    it("throws for a date as the key", () => {
        // docs/php-parity/Arr/date-as-text.json, "forget-utc"
        expect(() => apply(Obj.forget, held(), carbon)).toThrow(keyError);
    });

    it("throws for a date in a list of keys", () => {
        // docs/php-parity/Arr/date-as-text.json, "forget-list-utc"
        expect(() => apply(Obj.forget, held(), [carbon])).toThrow(keyError);
    });
});

describe("only", () => {
    it("keeps nothing for a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "only-utc"
        expect(apply(Obj.only, held(), [carbon])).toEqual({});
    });
});

describe("except", () => {
    it("throws for a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "except-utc"
        expect(() => apply(Obj.except, held(), [carbon])).toThrow(keyError);
    });
});

describe("keyBy", () => {
    it.each(dateZones)(
        "files an item under the text its date has in $timezone",
        ({ timezone, text }) => {
            setDateTimezone(timezone);

            // docs/php-parity/Arr/date-as-text.json, "keyBy-utc" and "keyBy-new-york"
            expect(Obj.keyBy({ a: row }, "d")).toEqual({ [text]: row });
        },
    );

    it("files an item under the text of the date a callback gives", () => {
        // docs/php-parity/Arr/date-as-text.json, "keyBy-callback-utc"
        expect(Obj.keyBy({ a: row }, (item) => item.d)).toEqual({
            [text]: row,
        });
    });
});

describe("pluck", () => {
    it("files a value under the text of a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "pluck-key-utc"
        expect(Obj.pluck({ a: row }, "v", "d")).toEqual({ [text]: 1 });
    });

    it("files a value under the text of the date a callback gives", () => {
        // docs/php-parity/Arr/date-as-text.json, "pluck-key-callback-utc"
        expect(Obj.pluck({ a: row }, "v", (item) => item.d)).toEqual({
            [text]: 1,
        });
    });
});

describe("combine", () => {
    it("files a value under the text of a date", () => {
        // docs/php-parity/Collection/date-as-text.json, "combine-utc"
        expect(apply(Obj.combine, { a: carbon }, { b: 1 })).toEqual({
            [text]: 1,
        });
    });
});

describe("flip", () => {
    it("skips a date", () => {
        // docs/php-parity/Collection/date-as-text.json, "flip-utc"
        expect(apply(Obj.flip, { a: carbon })).toEqual({});
    });
});

describe("select", () => {
    it("throws for a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "select-utc"
        expect(() => apply(Obj.select, { a: held() }, [carbon])).toThrow(
            keyError,
        );
    });
});

describe("join", () => {
    it("glues with the text of a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "join-glue"
        const data = { x: "a", y: "b" };

        expect(apply(Obj.join, data, carbon)).toBe(`a${text}b`);
        expect(apply(Obj.join, { ...data, z: "c" }, carbon, " and ")).toBe(
            `a${text}b and c`,
        );
        expect(apply(Obj.join, data, ", ", carbon)).toBe(`a${text}b`);
    });

    it("reads a glue only where it stands between two items", () => {
        // docs/php-parity/Arr/date-as-text.json, "join-unread-glue"
        for (const [data, text] of [
            [{}, ""],
            [{ x: "a" }, "a"],
        ]) {
            expect(apply(Obj.join, data, new Mute(), " and ")).toBe(text);
            expect(apply(Obj.join, data, ", ", new Mute())).toBe(text);
        }
    });
});

describe("dot", () => {
    it("prepends the text of a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "dot-prepend-keyed"
        expect(apply(Obj.dot, { a: 1, b: { c: 2 } }, carbon)).toEqual({
            [`${text}a`]: 1,
            [`${text}b.c`]: 2,
        });
    });
});

describe("prependKeysWith", () => {
    it("prepends the text of a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "prependKeysWith-utc"
        expect(apply(Obj.prependKeysWith, { a: 1 }, carbon)).toEqual({
            [`${text}a`]: 1,
        });
    });

    it("reads the prefix for each item, and never for no item", () => {
        // docs/php-parity/Arr/date-as-text.json, "prependKeysWith-reads-each-time" and "prependKeysWith-no-items"
        expect(
            apply(Obj.prependKeysWith, { x: "a", y: "b" }, new Reads()),
        ).toEqual({ "1-x": "a", "2-y": "b" });
        expect(apply(Obj.prependKeysWith, {}, new Mute())).toEqual({});
    });
});

describe("toCssClasses", () => {
    it("writes a date as its text", () => {
        // docs/php-parity/Arr/date-as-text.json, "toCssClasses-utc"
        expect(apply(Obj.toCssClasses, { 0: carbon })).toBe(text);
    });
});

describe("toCssStyles", () => {
    it("writes a date as its text", () => {
        // docs/php-parity/Arr/date-as-text.json, "toCssStyles-utc"
        expect(apply(Obj.toCssStyles, { 0: carbon })).toBe(`${text};`);
    });
});

describe("sort", () => {
    it("compares a date by its text", () => {
        // docs/php-parity/Arr/date-as-text.json, "sort-utc"
        const sorted = Obj.sort({ a: "2026-01-01 00:00:01", b: carbon });

        expect(Object.entries(sorted)).toEqual([
            ["b", carbon],
            ["a", "2026-01-01 00:00:01"],
        ]);
    });
});

describe("wrap", () => {
    it("wraps a date as it is", () => {
        // docs/php-parity/Arr/date-as-text.json, "wrap-utc"
        expect(Obj.wrap(carbon)).toEqual({ 0: carbon });
    });
});

describe("string", () => {
    it("throws for a date, which is no string", () => {
        // docs/php-parity/Arr/date-as-text.json, "string-utc"
        expect(() => Obj.string({ a: carbon }, "a")).toThrow(
            "Object value for key [a] must be a string, object found.",
        );
    });
});

describe.each([
    { name: "string", value: "x", type: "a string" },
    { name: "integer", value: 5, type: "an integer" },
    { name: "float", value: 1.5, type: "a float" },
    { name: "boolean", value: true, type: "a boolean" },
    { name: "objectItem", value: { a: 1 }, type: "an object" },
] as const)("$name with an object as the key", ({ name, value, type }) => {
    it.each(dateZones)(
        "finds a value by the text that a date has in $timezone",
        ({ timezone, text }) => {
            setDateTimezone(timezone);

            // docs/php-parity/Arr/date-as-text.json, "string-date-key", "integer-date-key", "float-date-key",
            // "boolean-date-key" and "array-date-key"
            expect(apply(Obj[name], { [text]: value }, carbon)).toEqual(value);
            expect(apply(Obj[name], new Map([[text, value]]), carbon)).toEqual(
                value,
            );
        },
    );

    it("names the text of a date that finds nothing", () => {
        // docs/php-parity/Arr/date-as-text.json, "string-missing-date-key", "integer-missing-date-key",
        // "float-missing-date-key", "boolean-missing-date-key" and "array-missing-date-key"
        // JS-only: the message says "Object", as a record is one here.
        for (const data of [{ x: value }, { [String(carbon)]: value }]) {
            expect(() => apply(Obj[name], data, carbon)).toThrow(
                `Object value for key [${text}] must be ${type}, NULL found.`,
            );
            expect(apply(Obj[name], data, carbon, value)).toEqual(value);
        }
    });

    it("reads a path from the text of any other object", () => {
        // docs/php-parity/Arr/date-as-text.json, "typed-stringable-key"
        const data = { a: { b: value } };

        expect(apply(Obj[name], data, new Text("a.b"))).toEqual(value);
    });
});

describe("query", () => {
    it("writes nothing for a date, whose fields are hidden", () => {
        // docs/php-parity/Arr/date-as-text.json, "query-utc"
        expect(Obj.query({ d: carbon })).toBe("");
    });
});

describe("dot", () => {
    it("keeps a date as it is", () => {
        // docs/php-parity/Arr/date-as-text.json, "dot-utc"
        expect(Obj.dot({ a: carbon })).toEqual({ a: carbon });
    });
});

describe("join", () => {
    it("joins dates by their text", () => {
        // docs/php-parity/Arr/date-as-text.json, "join-utc" and "join-final-glue-utc"
        const dates = { a: carbon, b: carbon };

        expect(Obj.join(dates, ", ")).toBe(`${text}, ${text}`);
        expect(Obj.join(dates, ", ", " and ")).toBe(`${text} and ${text}`);
    });

    it("gives the text of a lone date beside a final glue", () => {
        // docs/php-parity/Arr/date-as-text.json, "join-final-glue-one-item-utc"
        // JS-only: PHP hands the date back as it is, where join() here answers a string.
        expect(Obj.join({ a: carbon }, ", ", " and ")).toBe(text);
    });

    it("joins a date after a text", () => {
        // docs/php-parity/Arr/date-as-text.json, "join-text-first-utc"
        expect(Obj.join({ a: "a", b: carbon }, ", ")).toBe(`a, ${text}`);
    });
});

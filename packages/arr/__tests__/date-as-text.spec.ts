import { runInNewContext } from "node:vm";

import * as Arr from "@tolki/arr";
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

/** A collection, whose items a getter reads by key. */
class Held {
    constructor(private readonly items: Record<string, unknown>) {}

    all() {
        return this.items;
    }

    offsetExists(key: string) {
        return Object.hasOwn(this.items, key);
    }

    offsetGet(key: string) {
        return this.items[key];
    }
}

/** A list, and collections that hold a value under Laravel's text of the date and under JavaScript's. */
const dateHolders = [
    [1, 2],
    new Held({ [text]: 1 }),
    new Held({ [String(carbon)]: 1 }),
];

// For keys the types reject.
const apply = (
    method: (...args: never[]) => unknown,
    ...args: unknown[]
): unknown => Reflect.apply(method, undefined, args);

beforeEach(() => setDateTimezone("UTC"));
afterEach(() => setDateTimezone(null));

describe("get", () => {
    it("gives the default for a date as the key", () => {
        // docs/php-parity/Arr/date-as-text.json, "get-utc"
        // JS-only: PHP throws, where a read here finds nothing under a key that no array can hold.
        expect(apply(Arr.get, [1, 2], carbon)).toBeNull();
        expect(apply(Arr.get, [1, 2], carbon, "none")).toBe("none");
    });
});

describe("has", () => {
    it("is false for a date as the key", () => {
        // docs/php-parity/Arr/date-as-text.json, "has-utc"
        for (const data of dateHolders) {
            expect(apply(Arr.has, data, carbon)).toBe(false);
        }
    });

    it("is false for a date in a list of keys", () => {
        // docs/php-parity/Arr/date-as-text.json, "has-list-utc"
        // JS-only: PHP throws, where a read here finds nothing under a key that no array can hold.
        for (const data of dateHolders) {
            expect(apply(Arr.has, data, [carbon])).toBe(false);
        }
    });

    it("is false for a date of another realm", () => {
        const date: unknown = runInNewContext(
            "new Date('2026-01-01T00:00:00Z')",
        );

        // docs/php-parity/Arr/date-as-text.json, "has-utc"
        // JS-only: PHP has no realms, so the date comes from Node's vm.
        for (const data of dateHolders) {
            expect(apply(Arr.has, data, date)).toBe(false);
        }
    });

    it("takes any other object with a text by that text", () => {
        // docs/php-parity/Arr/date-as-text.json, "has-stringable-key"
        expect(apply(Arr.has, ["a"], new Text("0"))).toBe(true);
        expect(apply(Arr.has, ["a"], new Text("1"))).toBe(false);
    });
});

describe.each(["hasAll", "hasAny"] as const)("%s", (name) => {
    it("is false for a date as the key and in a list of keys", () => {
        // docs/php-parity/Arr/date-as-text.json, "hasAll-utc" and "hasAny-utc"
        for (const data of dateHolders) {
            expect(apply(Arr[name], data, carbon)).toBe(false);
            expect(apply(Arr[name], data, [carbon])).toBe(false);
        }
    });
});

describe("a Map in a list, with a date as a key", () => {
    it("is read and written under the text of the date", () => {
        // JS-only: no PHP array holds a date as its key.
        const list = [new Map([[carbon, 1]])];
        const key = `0.${text}`;

        expect(Arr.get(list, key)).toBe(1);
        expect(Arr.has(list, key)).toBe(true);
        expect(Arr.set(list, key, 7)).toEqual([new Map([[carbon, 7]])]);
        expect(Arr.forget(list, key)).toEqual([new Map()]);
    });
});

describe("exists", () => {
    it("is false for a date as the key", () => {
        // docs/php-parity/Arr/date-as-text.json, "exists-utc"
        // JS-only: PHP throws, where a read here finds nothing under a key that no array can hold.
        expect(apply(Arr.exists, [1, 2], carbon)).toBe(false);
    });
});

describe("set", () => {
    it("writes under the text of a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "set-utc"
        // JS-only: a list holds only indices, so an empty one takes a record for the text, as for any other text.
        expect(apply(Arr.set, [], carbon, 9)).toEqual([{ [text]: 9 }]);
        expect(Arr.set([], text, 9)).toEqual([{ [text]: 9 }]);
    });

    it("keeps the value off the items of a list that has some", () => {
        const list = apply(Arr.set, [1], carbon, 9) as unknown[];

        // docs/php-parity/Arr/date-as-text.json, "set-utc"
        // JS-only: the text is a property of the list, as any other text that is no index. toEqual() does not see it.
        expect(Object.entries(list)).toEqual([
            ["0", 1],
            [text, 9],
        ]);
        expect(Arr.get(list, text, "none")).toBe("none");
    });
});

describe("add", () => {
    it("throws for a date as the key", () => {
        // docs/php-parity/Arr/date-as-text.json, "add-utc"
        expect(() => apply(Arr.add, [], carbon, 1)).toThrow(
            new TypeError("Cannot access offset of type Date on array"),
        );
    });
});

describe("pull", () => {
    it("throws for a date as the key", () => {
        // docs/php-parity/Arr/date-as-text.json, "pull-utc"
        // JS-only: the message names the class that the key has in JavaScript, Date, where PHP names Carbon.
        const data = [1, 2];

        expect(() => apply(Arr.pull, data, carbon)).toThrow(offsetError);
        expect(data).toEqual([1, 2]);
    });
});

describe("prepend", () => {
    it.each(refusedKeys)("throws for $kind as the key", ({ key, error }) => {
        // docs/php-parity/Arr/date-as-text.json, "prepend-date-key-utc", "prepend-stringable-key",
        // "prepend-object-key", "prepend-array-key", "prepend-closure-key"
        const data = [1, 2];

        expect(() => apply(Arr.prepend, data, 9, key)).toThrow(error);
        expect(data).toEqual([1, 2]);
    });
});

describe("push", () => {
    it("pushes nothing under the text of a date, which a list cannot hold", () => {
        // docs/php-parity/Arr/date-as-text.json, "push-date-key"
        // JS-only: PHP adds the text as a key; a list here holds only indices, for this text as for any other.
        expect(apply(Arr.push, [1], carbon, 2)).toEqual([1]);
        expect(Arr.push([1], text, 2)).toEqual([1]);
    });
});

describe("forget", () => {
    it("throws for a date as the key", () => {
        // docs/php-parity/Arr/date-as-text.json, "forget-utc"
        expect(() => apply(Arr.forget, [1, 2], carbon)).toThrow(keyError);
    });

    it("throws for a date in a list of keys", () => {
        // docs/php-parity/Arr/date-as-text.json, "forget-list-utc"
        expect(() => apply(Arr.forget, [1, 2], [carbon])).toThrow(keyError);
    });
});

describe("only", () => {
    it("keeps nothing for a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "only-utc"
        expect(apply(Arr.only, [1, 2], [carbon])).toEqual([]);
    });
});

describe("except", () => {
    it("throws for a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "except-utc"
        expect(() => apply(Arr.except, [1, 2], [carbon])).toThrow(keyError);
    });
});

describe("keyBy", () => {
    it.each(dateZones)(
        "files an item under the text its date has in $timezone",
        ({ timezone, text }) => {
            setDateTimezone(timezone);

            // docs/php-parity/Arr/date-as-text.json, "keyBy-utc" and "keyBy-new-york"
            expect(Arr.keyBy([row], "d")).toEqual({ [text]: row });
        },
    );

    it("files an item under the text of the date a callback gives", () => {
        // docs/php-parity/Arr/date-as-text.json, "keyBy-callback-utc"
        expect(Arr.keyBy([row], (item) => item.d)).toEqual({ [text]: row });
    });
});

describe("pluck", () => {
    it.each(dateZones)(
        "files a value under the text its date has in $timezone",
        ({ timezone, text }) => {
            setDateTimezone(timezone);

            // docs/php-parity/Arr/date-as-text.json, "pluck-key-utc" and "pluck-key-new-york"
            expect(Arr.pluck([row], "v", "d")).toEqual({ [text]: 1 });
        },
    );

    it("files a value under the text of the date a callback gives", () => {
        // docs/php-parity/Arr/date-as-text.json, "pluck-key-callback-utc"
        expect(Arr.pluck([row], "v", (item) => item.d)).toEqual({ [text]: 1 });
    });
});

describe("from", () => {
    it.each(dateZones)(
        "files a value of a Map under the text its date has in $timezone",
        ({ timezone, text }) => {
            setDateTimezone(timezone);

            // JS-only: no PHP array has a date as a key, so a Map that has one stands for the array with its text.
            expect(Arr.from(new Map([[carbon, 1]]) as never)).toEqual({
                [text]: 1,
            });
        },
    );
});

describe("combine", () => {
    it("files a value under the text of a date", () => {
        // docs/php-parity/Collection/date-as-text.json, "combine-utc"
        expect(apply(Arr.combine, [carbon], [1])).toEqual({ [text]: 1 });
    });
});

describe("flip", () => {
    it("skips a date", () => {
        // docs/php-parity/Collection/date-as-text.json, "flip-utc"
        expect(Arr.flip([carbon])).toEqual({});
    });
});

describe("select", () => {
    it("throws for a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "select-utc"
        expect(() =>
            apply(Arr.select, [{ [text]: 1, x: 2 }], [carbon]),
        ).toThrow(keyError);
    });
});

describe("join", () => {
    it("glues with the text of a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "join-glue"
        expect(apply(Arr.join, ["a", "b"], carbon)).toBe(`a${text}b`);
        expect(apply(Arr.join, ["a", "b", "c"], carbon, " and ")).toBe(
            `a${text}b and c`,
        );
        expect(apply(Arr.join, ["a", "b"], ", ", carbon)).toBe(`a${text}b`);
    });

    it("reads a glue only where it stands between two items", () => {
        // docs/php-parity/Arr/date-as-text.json, "join-unread-glue"
        for (const [data, text] of [
            [[], ""],
            [["a"], "a"],
        ]) {
            expect(apply(Arr.join, data, new Mute(), " and ")).toBe(text);
            expect(apply(Arr.join, data, ", ", new Mute())).toBe(text);
        }
    });
});

describe("dot", () => {
    it("prepends the text of a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "dot-prepend-list"
        expect(apply(Arr.dot, ["a", ["b"], { c: 1 }], carbon)).toEqual({
            [`${text}0`]: "a",
            [`${text}1.0`]: "b",
            [`${text}2.c`]: 1,
        });
    });
});

describe("prependKeysWith", () => {
    it("prepends the text of a date", () => {
        // docs/php-parity/Arr/date-as-text.json, "prependKeysWith-utc"
        expect(apply(Arr.prependKeysWith, [1], carbon)).toEqual({
            [`${text}0`]: 1,
        });
    });

    it("reads the prefix for each item, and never for no item", () => {
        // docs/php-parity/Arr/date-as-text.json, "prependKeysWith-reads-each-time" and "prependKeysWith-no-items"
        expect(apply(Arr.prependKeysWith, ["a", "b"], new Reads())).toEqual({
            "1-0": "a",
            "2-1": "b",
        });

        // JS-only: PHP has no list with a missing index, which is no item here.
        for (const data of [[], new Array(2)]) {
            expect(apply(Arr.prependKeysWith, data, new Mute())).toEqual({});
        }
    });
});

describe("toCssClasses", () => {
    it("writes a date as its text", () => {
        // docs/php-parity/Arr/date-as-text.json, "toCssClasses-utc"
        expect(apply(Arr.toCssClasses, [carbon])).toBe(text);
    });
});

describe("toCssStyles", () => {
    it("writes a date as its text", () => {
        // docs/php-parity/Arr/date-as-text.json, "toCssStyles-utc"
        expect(apply(Arr.toCssStyles, [carbon])).toBe(`${text};`);
    });
});

describe("sort", () => {
    it("compares a date by its text", () => {
        // docs/php-parity/Arr/date-as-text.json, "sort-utc"
        // JS-only: PHP keeps the key of each item, where a list here numbers them anew.
        expect(Arr.sort(["2026-01-01 00:00:01", carbon])).toEqual([
            carbon,
            "2026-01-01 00:00:01",
        ]);
    });
});

describe("wrap", () => {
    it("wraps a date as it is", () => {
        // docs/php-parity/Arr/date-as-text.json, "wrap-utc"
        expect(Arr.wrap(carbon)).toEqual([carbon]);
    });
});

describe("string", () => {
    it("throws for a date, which is no string", () => {
        // docs/php-parity/Arr/date-as-text.json, "string-utc"
        expect(() => Arr.string([{ a: carbon }], "0.a")).toThrow(
            "Array value for key [0.a] must be a string, object found.",
        );
    });
});

describe.each([
    { name: "string", value: "x", type: "a string" },
    { name: "integer", value: 5, type: "an integer" },
    { name: "float", value: 1.5, type: "a float" },
    { name: "boolean", value: true, type: "a boolean" },
    { name: "arrayItem", value: ["a"], type: "an array" },
] as const)("$name with an object as the key", ({ name, value, type }) => {
    it.each(dateZones)(
        "finds a value of a collection by the text that a date has in $timezone",
        ({ timezone, text }) => {
            setDateTimezone(timezone);

            // docs/php-parity/Arr/date-as-text.json, "string-date-key", "integer-date-key", "float-date-key",
            // "boolean-date-key" and "array-date-key"
            // JS-only: a list holds only indices, so only a collection can hold the text as a key.
            const items = new Held({ [text]: value });

            expect(apply(Arr[name], items, carbon)).toEqual(value);
        },
    );

    it("names the text of a date that finds nothing", () => {
        // docs/php-parity/Arr/date-as-text.json, "string-missing-date-key", "integer-missing-date-key",
        // "float-missing-date-key", "boolean-missing-date-key" and "array-missing-date-key"
        for (const data of [[value], new Held({ x: value })]) {
            expect(() => apply(Arr[name], data, carbon)).toThrow(
                `Array value for key [${text}] must be ${type}, NULL found.`,
            );
            expect(apply(Arr[name], data, carbon, value)).toEqual(value);
        }
    });

    it("reads a path from the text of any other object", () => {
        // docs/php-parity/Arr/date-as-text.json, "typed-stringable-key"
        const row = { b: value };

        expect(apply(Arr[name], [row], new Text("0.b"))).toEqual(value);
        expect(apply(Arr[name], new Held({ a: row }), new Text("a.b"))).toEqual(
            value,
        );
    });
});

describe("query", () => {
    it("writes nothing for a date, whose fields are hidden", () => {
        // docs/php-parity/Arr/date-as-text.json, "query-utc"
        expect(apply(Arr.query, { d: carbon })).toBe("");
    });

    it("leaves a date out beside another value", () => {
        // docs/php-parity/Arr/date-as-text.json, "query-beside-utc"
        expect(apply(Arr.query, { since: carbon, a: 1 })).toBe("a=1");
    });
});

describe("dot", () => {
    it("keeps a date as it is", () => {
        // docs/php-parity/Arr/date-as-text.json, "dot-utc"
        expect(Arr.dot([{ a: carbon }])).toEqual({ "0.a": carbon });
    });
});

describe("join", () => {
    it.each(dateZones)(
        "joins dates by the text they have in $timezone",
        ({ timezone, text }) => {
            setDateTimezone(timezone);

            // docs/php-parity/Arr/date-as-text.json, "join-utc" and "join-new-york"
            expect(Arr.join([carbon, carbon], ", ")).toBe(`${text}, ${text}`);
        },
    );

    it("joins the last date by the final glue", () => {
        // docs/php-parity/Arr/date-as-text.json, "join-final-glue-utc"
        expect(Arr.join([carbon, carbon], ", ", " and ")).toBe(
            `${text} and ${text}`,
        );
    });

    it("gives the text of a lone date beside a final glue", () => {
        // docs/php-parity/Arr/date-as-text.json, "join-final-glue-one-item-utc"
        // JS-only: PHP hands the date back as it is, where join() here answers a string.
        expect(Arr.join([carbon], ", ", " and ")).toBe(text);
    });

    it("joins a date after a text", () => {
        // docs/php-parity/Arr/date-as-text.json, "join-text-first-utc"
        expect(Arr.join(["a", carbon], ", ")).toBe(`a, ${text}`);
    });
});

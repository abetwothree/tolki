import * as Arr from "@tolki/arr";
import {
    InvalidArgumentException,
    MultipleItemsFoundException,
} from "@tolki/utils";
import { describe, expect, it, vi } from "vitest";

import {
    type AnswerRow,
    arrAnswers,
    arrCallbacks,
    arrItemsAnswers,
    bothCalls,
    collectionAnswers,
    collectionCallbacks,
    collectionItemsAnswers,
    comparators,
    farList,
    functionOf,
    listOf,
    mutators,
    numbers,
    trailing,
    trailingAnswers,
} from "./missing-index-rows.js";

/** Call the function a label names, for rows and callbacks the types reject. */
const call = (label: string, ...args: unknown[]): unknown =>
    Reflect.apply(Reflect.get(Arr, functionOf(label)), undefined, args);

// docs/php-parity/Collection/missing-index.json, each row under the label it starts with
// JS-only: PHP keeps the key 1 last, where a list holds its items in the order of their indexes.
const writes: AnswerRow[] = [
    ["union", [["a", "b"]], [1, "b", 3]],
    ["replace-missing-index", [listOf({ 1: "d", 2: "e" })], [1, "d", "e"]],
    ["replaceRecursive", [listOf({ 1: "d", 2: "e" })], [1, "d", "e"]],
    ["replace", [{ 0: "x" }], ["x", 3]],
    ["replaceRecursive", [{ 0: "x" }], ["x", 3]],
];

describe("a list with a missing index", () => {
    it.each([...arrAnswers, ...collectionAnswers, ...writes])(
        "gives Laravel's answer for %s",
        (label, args, result) => {
            const items = numbers();

            expect(call(label, items, ...args)).toStrictEqual(result);
            expect(items).toStrictEqual(numbers());
        },
    );

    it.each([...arrItemsAnswers, ...collectionItemsAnswers])(
        "gives Laravel's answer for %s",
        (label, items, args, result) => {
            expect(call(label, items, ...args)).toStrictEqual(result);
        },
    );

    it.each([...arrCallbacks, ...collectionCallbacks])(
        "runs the callback for the items only, for %s",
        (label, answer, rest, result, calls = bothCalls) => {
            const seen: unknown[][] = [];
            const callback = (...args: never[]) => {
                // A copy, as chunkWhile() goes on adding to the chunk it hands over.
                seen.push(structuredClone(args));

                return answer(...args);
            };

            expect(call(label, numbers(), callback, ...rest)).toStrictEqual(
                result,
            );
            expect(seen).toStrictEqual(calls);
        },
    );

    it.each(comparators)(
        "compares the items only, for %s",
        (label, result, compared) => {
            const seen = new Set<number>();
            const equal = (a: number, b: number) => {
                seen.add(a).add(b);

                return a === b;
            };

            expect(call(label, numbers(), [1, 5], equal)).toStrictEqual(result);
            expect([...seen].sort()).toStrictEqual(compared);
        },
    );

    it.each(mutators)(
        "leaves what Laravel leaves after %s",
        (label, args, returned, left) => {
            const items = numbers();

            expect(call(label, items, ...args)).toStrictEqual(returned);
            expect(items).toStrictEqual(left);
        },
    );

    // JS-only: PHP has no missing index after the last item, so what is left is a list, which stays one.
    it.each(trailingAnswers)(
        "stays a list when it is [1, 3, , ], for %s",
        (label, args, result) => {
            const items = trailing();

            expect(call(label, items, ...args)).toStrictEqual(result);
            expect(items).toStrictEqual(trailing());
        },
    );
});

describe("arrayItem", () => {
    it("gives the default for a missing index", () => {
        // docs/php-parity/Arr/missing-index.json, "array-missing-index"
        expect(Arr.arrayItem(numbers(), 1, ["default"])).toEqual(["default"]);
    });

    // docs/php-parity/Arr/missing-index.json, "array-no-default", "boolean-no-default", "float-no-default",
    // "integer-no-default", "string-no-default"
    it.each([
        ["arrayItem", "an array"],
        ["boolean", "a boolean"],
        ["float", "a float"],
        ["integer", "an integer"],
        ["string", "a string"],
    ])("throws without a default, as %s does", (label, type) => {
        expect(() => call(label, numbers(), 1)).toThrow(
            new InvalidArgumentException(
                `Array value for key [1] must be ${type}, NULL found.`,
            ),
        );
    });
});

describe("mapSpread", () => {
    it("keeps the gap, and spreads each row without its own", () => {
        const count = vi.fn((...args: unknown[]) => args.length);

        // docs/php-parity/Arr/missing-index.json, "mapSpread", "mapSpread-nested"
        expect(
            Arr.mapSpread(listOf({ 0: [1, "a"], 2: [3, "b"] }), count),
        ).toStrictEqual(listOf({ 0: 3, 2: 3 }));
        expect(Arr.mapSpread([numbers()], count)).toStrictEqual([3]);
        expect(count.mock.calls).toStrictEqual([
            [1, "a", 0],
            [3, "b", 2],
            [1, 3, 0],
        ]);
    });
});

describe("sole", () => {
    it("counts the items only", () => {
        // docs/php-parity/Arr/missing-index.json, "sole"
        expect(() => Arr.sole(numbers())).toThrow(
            new MultipleItemsFoundException(2),
        );
        // docs/php-parity/Collection/missing-index.json, "hasSole"
        expect(Arr.sole(listOf({ 2: 3 }))).toBe(3);
    });
});

describe("combine", () => {
    it("counts the items only", () => {
        // docs/php-parity/Collection/missing-index.json, "combine-one-too-many"
        expect(() => Arr.combine(numbers(), [4, 5, 6])).toThrow(
            "must have the same number of elements",
        );
    });
});

describe("random", () => {
    it("draws the items only", () => {
        const drawn = Array.from({ length: 200 }, () => Arr.random(numbers()));

        // docs/php-parity/Arr/missing-index.json, "random"
        expect([...new Set(drawn)].sort()).toStrictEqual([1, 3]);
        // JS-only: the count in the message leaves out the missing index, as PHP's count() does.
        expect(() => Arr.random(numbers(), 3)).toThrow(
            "You requested 3 items, but there are only 2 items available.",
        );
        expect(Arr.random(new Array(3), 0)).toStrictEqual([]);
    });
});

describe("shuffle", () => {
    it("gives the items only", () => {
        // docs/php-parity/Arr/missing-index.json, "shuffle"
        expect(Arr.shuffle(numbers()).sort()).toStrictEqual([1, 3]);
    });
});

describe("first", () => {
    it("passes over a missing index at the start", () => {
        // docs/php-parity/Collection/missing-index.json, "first"
        expect(Arr.first(listOf({ 1: 1, 2: 3 }))).toBe(1);
        // JS-only: PHP has no array that holds only missing indexes.
        expect(Arr.first(new Array(3), null, "none")).toBe("none");
    });
});

describe("last", () => {
    it("gives the default for a list of only missing indexes", () => {
        // JS-only: PHP has no array that holds only missing indexes.
        expect(Arr.last(new Array(3), null, "none")).toBe("none");
    });
});

describe("sortRecursive", () => {
    it("sorts a list by key when a missing index comes before an item", () => {
        // docs/php-parity/Arr/missing-index.json, "sortRecursive", "sortRecursiveDesc"
        // JS-only: the items that are left are numbered again, where PHP keeps their keys.
        expect(Arr.sortRecursive(listOf({ 1: 3, 2: 1 }))).toStrictEqual([3, 1]);
        expect(
            Arr.sortRecursiveDesc([listOf({ 0: [1, 2], 2: 3 })]),
        ).toStrictEqual([[3, [2, 1]]]);
        // JS-only: PHP has no missing index after the last item, so what is left is a list, sorted by value.
        expect(
            Arr.sortRecursive(Object.assign(new Array<number>(3), [3, 1])),
        ).toStrictEqual([1, 3]);
    });
});

describe("chunkBy", () => {
    it("hands over the index of the item before each one", () => {
        const seen = vi.fn(() => true);

        // JS-only: Laravel's chunkBy() compares two items, and the port hands over the key of each as well.
        expect(Arr.chunkBy(listOf({ 1: 1, 3: 3 }), seen)).toStrictEqual([
            [1, 3],
        ]);
        expect(seen.mock.calls).toStrictEqual([
            [3, 3],
            [1, 1],
        ]);
    });
});

describe("except", () => {
    it("leaves out the gap when it finds none of the keys", () => {
        // JS-only: PHP keeps the keys 0 and 2, where a list is numbered again.
        expect(Arr.except(numbers(), 1)).toStrictEqual([1, 3]);
    });

    it("gives what forget() gives for data that is no list", () => {
        const user = { name: "Ana", password: "x" };

        // JS-only: the types take a list only, but plain JavaScript may hand over a record.
        expect(call("except", user, "password")).toStrictEqual({ name: "Ana" });
        // JS-only: a Map has no own fields, so forget() copies none of its entries, the name included.
        expect(
            call("except", new Map(Object.entries(user)), "password"),
        ).toStrictEqual({});
    });
});

describe("skipWhile", () => {
    it("leaves out the gap when it skips nothing", () => {
        // JS-only: PHP keeps the keys 0 and 2, where a list is numbered again.
        expect(Arr.skipWhile(numbers(), 5)).toStrictEqual([1, 3]);
    });
});

describe("pluck", () => {
    it("reads no missing index under a wildcard", () => {
        const rows = [{ tags: numbers() }];

        // JS-only: data_get() walks the keys a PHP array holds, so it has no missing index to read.
        expect(Arr.pluck(rows, "tags.*")).toStrictEqual([[1, 3]]);
    });
});

describe("diff", () => {
    it("does not take a missing index of the operand for undefined", () => {
        // JS-only: PHP has no undefined, which diff() would drop if the missing index held it.
        expect(Arr.diff([1, undefined], numbers())).toStrictEqual([undefined]);
        expect(Arr.intersect([1, undefined], numbers())).toStrictEqual([1]);
    });
});

describe("union", () => {
    it("leaves out an index that a list misses and nothing fills", () => {
        // docs/php-parity/Collection/missing-index.json, "union-operand"
        expect(
            Arr.union(["x", "y", "z"], listOf({ 0: 1, 4: 3 })),
        ).toStrictEqual(["x", "y", "z", 3]);
        // JS-only: the rest hold the rule of that row for a gap in the first list, in both, and at an end.
        expect(Arr.union(["x"], numbers())).toStrictEqual(["x", 3]);
        expect(Arr.union(numbers(), listOf({ 4: 5 }))).toStrictEqual([1, 3, 5]);
        expect(Arr.union(trailing(), listOf({ 4: 5 }))).toStrictEqual([
            1, 3, 5,
        ]);
        expect(Arr.union(["x"], new Array(3))).toStrictEqual(["x"]);
        expect(Arr.union([1], numbers(), [7, 8])).toStrictEqual([1, 8, 3]);
    });

    it("reads the list that an operand hands over, once, and never unwraps the first one", () => {
        const all = vi.fn(numbers);

        class Items {
            all = all;
        }

        expect(call("union", ["x"], new Items())).toStrictEqual(["x", 3]);
        expect(all).toHaveBeenCalledTimes(1);
        // JS-only: PHP's $this->items is an array already, so a first argument with all() holds its own keys only.
        expect(call("union", new Items(), ["x"])).toStrictEqual(["x"]);
        expect(all).toHaveBeenCalledTimes(1);
    });

    it("fills an index that only a record or a Map skips", () => {
        // JS-only: a list has no key to keep PHP's key 4 under, so it fills up to it from the last list's end on.
        expect(call("union", numbers(), { 4: 5 })).toStrictEqual([
            1,
            3,
            undefined,
            5,
        ]);
        expect(
            call("union", ["x"], numbers(), new Map([[4, 5]])),
        ).toStrictEqual(["x", 3, undefined, 5]);
        expect(call("union", trailing(), { 5: 5 })).toStrictEqual([
            1,
            3,
            undefined,
            5,
        ]);
    });
});

describe.each(["replace", "replaceRecursive"])("%s", (name) => {
    it("leaves out an index that a list misses and nothing fills", () => {
        // JS-only: the rule of docs/php-parity/Collection/missing-index.json, "union-operand", for a replacer.
        expect(call(name, [1], numbers())).toStrictEqual([1, 3]);
        expect(call(name, numbers(), listOf({ 4: 5 }))).toStrictEqual([
            1, 3, 5,
        ]);
        expect(call(name, trailing(), listOf({ 4: 5 }))).toStrictEqual([
            1, 3, 5,
        ]);
        expect(call(name, ["x"], new Array(3))).toStrictEqual(["x"]);
    });

    it("reads the list that an operand hands over, once", () => {
        const all = vi.fn(numbers);

        class Items {
            all = all;
        }

        expect(call(name, ["x"], new Items())).toStrictEqual([1, 3]);
        expect(all).toHaveBeenCalledTimes(1);
    });

    it("fills an index that only a record or a Map skips", () => {
        // JS-only: a list has no key to keep PHP's key 4 under, so it fills up to it from the list's end on.
        expect(call(name, ["a"], { 2: "c" })).toStrictEqual([
            "a",
            undefined,
            "c",
        ]);
        expect(call(name, numbers(), new Map([[4, 5]]))).toStrictEqual([
            1,
            3,
            undefined,
            5,
        ]);
    });
});

describe("set", () => {
    it("keeps the gap of the list it writes into", () => {
        // JS-only: PHP leaves no key between 2 and 5; a list fills up to a key past its end, and only from there on.
        expect(Arr.set(numbers(), 5, 9)).toStrictEqual(
            listOf<unknown>({ 0: 1, 2: 3, 3: undefined, 4: undefined, 5: 9 }),
        );
        expect(Arr.set(numbers(), 2, 9)).toStrictEqual(listOf({ 0: 1, 2: 9 }));
        expect(Arr.set([numbers()], "0.2", 9)).toStrictEqual([
            listOf({ 0: 1, 2: 9 }),
        ]);
        expect(Arr.set([trailing()], "0.0", 9)).toStrictEqual([[9, 3]]);
    });
});

describe("add", () => {
    it("writes under a missing index, and keeps the gap otherwise", () => {
        // docs/php-parity/Arr/missing-index.json, "add"
        expect(Arr.add([numbers()], "0.1", 9)).toStrictEqual([[1, 9, 3]]);
        // JS-only: Arr::add() leaves a key that holds a value alone, and writes past the end as set() does.
        expect(Arr.add(numbers(), 2, 9)).toStrictEqual(numbers());
        expect(Arr.add([numbers()], "0.3", 9)).toStrictEqual([
            listOf({ 0: 1, 2: 3, 3: 9 }),
        ]);
        expect(Arr.add([trailing()], "0.2", 9)).toStrictEqual([[1, 3, 9]]);
    });
});

describe("push", () => {
    it("keeps the gap of the list it adds to", () => {
        // docs/php-parity/Arr/missing-index.json, "push"
        expect(Arr.push([numbers()], "0", 9)).toStrictEqual([
            listOf({ 0: 1, 2: 3, 3: 9 }),
        ]);
        // JS-only: Arr::push() starts from an empty array under a key that is missing.
        expect(call("push", numbers(), "1", 9)).toStrictEqual([1, [9], 3]);
    });
});

describe("forget", () => {
    it("renumbers a nested list without its gap only when it loses an item", () => {
        // docs/php-parity/Arr/missing-index.json, "forget", "forget-held"
        expect(Arr.forget([numbers()], "0.1")).toStrictEqual([numbers()]);
        expect(Arr.forget([numbers()], "0.0")).toStrictEqual([[3]]);
        // JS-only: PHP keeps the keys that are left, where a list is numbered again.
        expect(Arr.forget(listOf({ 0: 1, 2: 3, 4: 5 }), [0, 1])).toStrictEqual([
            3, 5,
        ]);
        expect(Arr.forget(listOf({ 0: 1, 2: 3, 4: 5 }), [0, 2])).toStrictEqual([
            5,
        ]);
    });
});

describe("pop", () => {
    it("keeps the keys of the items it leaves", () => {
        const items = listOf({ 0: 1, 2: 3, 4: 5 });

        // JS-only: array_pop() leaves the keys 0 and 2, so the gap between them stays.
        expect(Arr.pop(items)).toBe(5);
        expect(items).toStrictEqual(numbers());
        expect(Arr.pop(items, 5)).toStrictEqual([3, 1]);
        expect(Arr.pop(new Array(3))).toBeNull();
    });
});

describe("shift", () => {
    it("hands out the items only", () => {
        const items = listOf({ 1: 1, 3: 3, 4: 5 });

        // JS-only: shift() closes the gap at the start alone. Closing each one would read the whole list per call, so
        // a loop that empties a list would cost the square of its length.
        expect(Arr.shift(items)).toBe(1);
        expect(items).toStrictEqual([3, 5]);
        expect(Arr.shift(items, 5)).toStrictEqual([3, 5]);
        expect(Arr.shift(new Array(3))).toBeNull();

        const later = listOf({ 0: 1, 1: 3, 3: 5 });

        expect(Arr.shift(later)).toBe(1);
        expect(later).toStrictEqual(listOf({ 0: 3, 2: 5 }));
    });
});

describe.each([
    ["pop", "x", ["a"], ["x", "a"]],
    ["shift", "a", ["x"], ["a", "x"]],
])("%s", (name, taken, left, both) => {
    it("visits no more than some of the missing indexes", () => {
        const items = farList();

        // JS-only: a list keeps its length, so a visit to each index below 50,000,000 would take seconds.
        expect(call(name, items)).toBe(taken);
        expect(items).toStrictEqual(left);
        expect(call(name, farList(), 2)).toStrictEqual(both);
    });
});

describe("shift", () => {
    it("keeps the distance between the items after a far one", () => {
        const items = Object.assign(new Array<number>(5_000), {
            0: 1,
            2_000: 2,
            2_002: 3,
        });

        // JS-only: shift() closes the gap at the start alone, however long it is.
        expect(Arr.shift(items)).toBe(1);
        expect(items).toStrictEqual(
            Object.assign(new Array<number>(3_000), { 0: 2, 2: 3 }),
        );
    });

    it("leaves no index of a long list without an item", () => {
        const items = new Array<number>(5_000);

        // JS-only: PHP has no array of only missing indexes, so such a list is read as an empty one.
        expect(Arr.shift(items)).toBeNull();
        expect(items).toStrictEqual([]);
    });
});

describe.each(["pop", "shift"])("%s", (name) => {
    it("writes nothing to a frozen list without an item", () => {
        // JS-only: PHP cannot freeze an array.
        expect(call(name, Object.freeze([]))).toBeNull();
        expect(call(name, Object.freeze([]), 1)).toBeNull();
        expect(call(name, Object.freeze([]), 2)).toStrictEqual([]);
    });
});

describe.each(["pop", "shift"])("%s", (name) => {
    it("leaves the list as it is when it refuses the count", () => {
        const items = Object.assign(new Array<number>(6), { 1: 1, 3: 3 });

        // docs/php-parity/Collection/shift-and-pop-counts.json, "C32-B-pop-fractional-and-non-finite-counts",
        // "C32-B-shift-fractional-and-non-finite-counts": range() throws before an item is taken.
        expect(() => call(name, items, 1.5)).toThrow("range(): Argument #3");
        expect(items).toStrictEqual(
            Object.assign(new Array<number>(6), { 1: 1, 3: 3 }),
        );
    });

    it("counts the items only where the count depends on them", () => {
        // docs/php-parity/Collection/shift-and-pop-counts.json, "C32-B-pop-fractional-and-non-finite-counts",
        // "C32-B-shift-fractional-and-non-finite-counts": a single item caps a count of 1.5.
        expect(call(name, listOf({ 2: 9 }), 1.5)).toStrictEqual([9]);
        expect(
            call(name, Object.assign(new Array<number>(3), [9]), 1.5),
        ).toStrictEqual([9]);
        // JS-only: PHP has no array that holds only missing indexes.
        expect(call(name, new Array(3), 1.5)).toStrictEqual([]);
    });
});

describe("values", () => {
    it("visits no missing index", () => {
        // JS-only: a list has a length, so a walk over it would visit each index below 50,000,000.
        expect(Arr.values(farList())).toStrictEqual(["a", "x"]);
    });
});

describe("splice", () => {
    it.each([
        ["offset", [NaN, 1]],
        ["length", [0, NaN]],
    ])("leaves the list as it is when it refuses the %s", (_, args) => {
        const items = numbers();

        // docs/php-parity/Collection/splice.json, "C32-B-splice-fractional-and-non-finite-offsets",
        // "C32-B-splice-fractional-and-non-finite-lengths"
        expect(() => call("splice", items, ...args)).toThrow("array_splice()");
        expect(items).toStrictEqual(numbers());
    });

    it("counts its offset over the items only", () => {
        const items = listOf({ 0: 1, 2: 3, 5: 6 });

        // JS-only: PHP keeps no missing index for array_splice() to count.
        expect(Arr.splice(items, -2, 1)).toStrictEqual([3]);
        expect(items).toStrictEqual([1, 6]);
    });

    it("looks for a gap once", () => {
        const items = Array.from({ length: 100 }, (_, index) => index);
        let reads = 0;
        const counted = new Proxy(items, {
            get: (target, key, receiver): unknown => {
                if (/^\d+$/.test(String(key))) {
                    reads++;
                }

                return Reflect.get(target, key, receiver);
            },
        });

        // JS-only: a bound on the work. Each item is read once to find a gap, and the item that goes once more.
        expect(Arr.splice(counted, 99, 1)).toStrictEqual([99]);
        expect(reads).toBe(101);
    });

    it("inserts the items of a list without its gap", () => {
        const items: Array<string | number> = ["x", "y", "z"];

        // docs/php-parity/Collection/missing-index.json, "splice-operand"
        expect(Arr.splice(items, 1, 1, numbers())).toStrictEqual(["y"]);
        expect(items).toStrictEqual(["x", 1, 3, "z"]);
    });
});

describe("a list that holds undefined", () => {
    // JS-only: PHP has no undefined; an index that holds it is there, so it is an item as null is.
    it("keeps it as an item", () => {
        const items = () => [1, undefined, 3];
        const seen = vi.fn(() => true);

        expect(Arr.every(items(), seen)).toBe(true);
        expect(seen).toHaveBeenCalledTimes(3);
        expect(Arr.keys(items())).toStrictEqual([0, 1, 2]);
        expect(Arr.map(items(), (value) => value)).toStrictEqual(items());
        expect(Arr.flatten([items()])).toStrictEqual(items());
        expect(Arr.values(items())).toStrictEqual(items());
        expect(Arr.has(items(), 1)).toBe(true);
        expect(Arr.last([1, undefined])).toBeUndefined();
        expect(Arr.forget(items(), 0)).toStrictEqual([undefined, 3]);
        expect(Arr.set(items(), 0, 2)).toStrictEqual([2, undefined, 3]);
        expect(Arr.dot(items())).toStrictEqual({ 0: 1, 1: undefined, 2: 3 });
        expect(Arr.union(items(), [])).toStrictEqual(items());
        expect(Arr.pop(items(), 2)).toStrictEqual([3, undefined]);
        expect(Arr.shift(items(), 2)).toStrictEqual([1, undefined]);
    });
});

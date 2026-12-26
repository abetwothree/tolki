import * as Data from "@tolki/data";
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
    type CallbackRow,
    collectionAnswers,
    collectionCallbacks,
    collectionItemsAnswers,
    comparators,
    functionOf,
    listOf,
    mutators,
    numbers,
    trailing,
    trailingAnswers,
} from "../../arr/__tests__/missing-index-rows.js";

/** Call the function a label names, as `dataMap` for "map", for rows and callbacks the types reject. */
const call = (label: string, ...args: unknown[]): unknown =>
    Reflect.apply(
        Reflect.get(
            Data,
            functionOf(label).replace(/^./, (first) => {
                return `data${first.toUpperCase()}`;
            }),
        ),
        undefined,
        args,
    );

// docs/php-parity/Collection/missing-index.json, each row under the label it starts with
const answers: AnswerRow[] = [
    ["count", [], 2],
    ["search", [null], false],
    ["search-held", [3], 2],
    ["before", [3], 1],
    ["after", [1], 3],
    ["union", [["a", "b"]], { 0: 1, 1: "b", 2: 3 }],
    [
        "replace-missing-index",
        [listOf({ 1: "d", 2: "e" })],
        { 0: 1, 1: "d", 2: "e" },
    ],
    [
        "replaceRecursive",
        [listOf({ 1: "d", 2: "e" })],
        { 0: 1, 1: "d", 2: "e" },
    ],
];

// docs/php-parity/Collection/missing-index.json, each row under the label it starts with
const callbacks: CallbackRow[] = [
    ["search-callback", (v) => v == null, [], false],
    ["before-callback", (v) => v === 3, [], 1],
    ["after-callback", (v) => v === 1, [], 3, [[1, 0]]],
];

describe("a list with a missing index", () => {
    it.each([...arrAnswers, ...collectionAnswers, ...answers])(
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

    it.each([...arrCallbacks, ...collectionCallbacks, ...callbacks])(
        "runs the callback for the items only, for %s",
        (label, answer, rest, result, calls = bothCalls) => {
            const seen: unknown[][] = [];
            const callback = (...args: never[]) => {
                // A copy, as dataChunkWhile() goes on adding to the chunk it hands over.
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

describe("dataItem", () => {
    it("gives the default for a missing index", () => {
        // docs/php-parity/Arr/missing-index.json, "array-missing-index", "array-no-default"
        expect(Data.dataItem(numbers(), 1, ["default"])).toEqual(["default"]);
        expect(() => Data.dataItem(numbers(), 1)).toThrow(
            new InvalidArgumentException(
                "Array value for key [1] must be an array, NULL found.",
            ),
        );
    });
});

describe("dataMapSpread", () => {
    it("keeps the gap, and spreads each row without its own", () => {
        const count = vi.fn((...args: unknown[]) => args.length);

        // docs/php-parity/Arr/missing-index.json, "mapSpread", "mapSpread-nested"
        expect(
            Data.dataMapSpread(listOf({ 0: [1, "a"], 2: [3, "b"] }), count),
        ).toStrictEqual(listOf({ 0: 3, 2: 3 }));
        expect(Data.dataMapSpread({ a: numbers() }, count)).toStrictEqual({
            a: 3,
        });
        expect(count.mock.calls).toStrictEqual([
            [1, "a", 0],
            [3, "b", 2],
            [1, 3, "a"],
        ]);
    });
});

describe("dataSole", () => {
    it("counts the items only", () => {
        // docs/php-parity/Arr/missing-index.json, "sole"
        expect(() => Data.dataSole(numbers())).toThrow(
            new MultipleItemsFoundException(2),
        );
    });
});

describe("dataRandom", () => {
    it("draws the items only", () => {
        const drawn = Array.from({ length: 200 }, () =>
            Data.dataRandom(numbers()),
        );

        // docs/php-parity/Arr/missing-index.json, "random", "shuffle"
        expect([...new Set(drawn)].sort()).toStrictEqual([1, 3]);
        expect(Data.dataShuffle(numbers()).sort()).toStrictEqual([1, 3]);
    });
});

describe("dataUnion", () => {
    it("keeps the keys of the items while an index is missing", () => {
        // docs/php-parity/Collection/missing-index.json, "union", "union-operand"
        expect(Data.dataUnion(numbers(), { 3: 4 })).toStrictEqual({
            0: 1,
            2: 3,
            3: 4,
        });
        expect(
            Data.dataUnion(["x", "y", "z"], listOf({ 0: 1, 4: 3 })),
        ).toStrictEqual({ 0: "x", 1: "y", 2: "z", 4: 3 });
        expect(Data.dataUnion(numbers())).toStrictEqual({ 0: 1, 2: 3 });
        // JS-only: PHP adds the key 1 after the key 2, so no operand that fills the gap makes a list of the result.
        expect(Data.dataUnion(numbers(), new Map([[1, "b"]]))).toStrictEqual({
            0: 1,
            1: "b",
            2: 3,
        });
    });
});

describe("dataReplace", () => {
    it("keeps the keys of the items while an index is missing", () => {
        // docs/php-parity/Collection/missing-index.json, "replace-missing-index"
        // JS-only: this row leaves the key 1 out.
        expect(Data.dataReplace(numbers(), { 0: "x" })).toStrictEqual({
            0: "x",
            2: 3,
        });
    });
});

describe("dataReplaceRecursive", () => {
    it("keeps the keys of the items while an index is missing", () => {
        // docs/php-parity/Collection/missing-index.json, "replaceRecursive"
        // JS-only: this row leaves the key 1 out.
        expect(Data.dataReplaceRecursive(numbers(), { 0: "x" })).toStrictEqual({
            0: "x",
            2: 3,
        });
    });
});

describe.each([
    // docs/php-parity/Collection/missing-index.json, "union", "replace-missing-index", "replaceRecursive"
    ["union", ["b", "b", "z"]],
    ["replace", ["x", "y", "z"]],
    ["replaceRecursive", ["x", "y", "z"]],
])("%s of a list with text keys", (name, result) => {
    // JS-only: a PHP array holds a text key as an item, where a list holds only what is under its indexes.
    it("reads the indexes only", () => {
        const match = "abc".match(/(b)/);
        const named = Object.assign(["b", "b"], { name: "n" });

        expect(call(name, match, ["x", "y", "z"])).toStrictEqual(result);
        expect(call(name, named, ["x", "y", "z"])).toStrictEqual(result);
        expect(call(name, match, [])).toStrictEqual(["b", "b"]);
        expect(call(name, named)).toStrictEqual(["b", "b"]);
        expect(
            call(name, Object.assign(numbers(), { name: "n" }), []),
        ).toStrictEqual({ 0: 1, 2: 3 });
    });
});

describe.each(["pop", "shift"])("%s of a frozen list", (name) => {
    it("writes nothing to one without an item", () => {
        // JS-only: PHP cannot freeze an array.
        expect(call(name, Object.freeze([]))).toBeNull();
        expect(call(name, Object.freeze([]), 1)).toBeNull();
        expect(call(name, Object.freeze([]), 2)).toStrictEqual([]);
    });
});

describe("dataSet", () => {
    it("keeps the gap of the list it writes into", () => {
        // JS-only: a key that holds an item leaves the missing one beside it alone, as PHP leaves the keys 0 and 2.
        expect(Data.dataSet(numbers(), 2, 9)).toStrictEqual(
            listOf({ 0: 1, 2: 9 }),
        );
        expect(Data.dataAdd(numbers(), 3, 9)).toStrictEqual(
            listOf({ 0: 1, 2: 3, 3: 9 }),
        );
    });
});

describe("dataForget", () => {
    it("removes the items that several keys named before the call", () => {
        const items = ["x", "b", "c"];

        // docs/php-parity/Arr/missing-index.json, "forget-nested-keys", "forget-nested-keys-last-first"
        for (const keys of [
            [1, 2],
            [2, 1],
        ]) {
            expect(
                Data.dataForget(
                    { a: items },
                    keys.map((key) => `a.${key}`),
                ),
            ).toStrictEqual({ a: ["x"] });
            expect(
                Data.dataForget(
                    [items],
                    keys.map((key) => `0.${key}`),
                ),
            ).toStrictEqual([["x"]]);
        }
    });
});

describe("a list that holds undefined", () => {
    // JS-only: PHP has no undefined; an index that holds it is there, so it is an item as null is.
    it("keeps it as an item", () => {
        const items = () => [1, undefined, 3];
        const seen = vi.fn(() => true);

        expect(Data.dataEvery(items(), seen)).toBe(true);
        expect(seen).toHaveBeenCalledTimes(3);
        expect(Data.dataCount(items())).toBe(3);
        expect(Data.dataKeys(items())).toStrictEqual([0, 1, 2]);
        expect(Data.dataMap(items(), (value) => value)).toStrictEqual(items());
        expect(Data.dataFlatten([items()])).toStrictEqual(items());
        expect(Data.dataHas(items(), 1)).toBe(true);
        expect(Data.dataUnion(items(), [])).toStrictEqual(items());
        expect(Data.dataReplace(items(), {})).toStrictEqual(items());
        expect(Data.dataReplaceRecursive(items(), {})).toStrictEqual(items());
    });
});

describe("dataPull", () => {
    it("gives what dataForget() gives when a nested list has no such key", () => {
        const items = [Object.assign(new Array<number>(4), { 0: 1, 2: 3 })];

        // JS-only: PHP has no gap after the last item. For the gap between two items, see
        // docs/php-parity/Arr/missing-index.json, "pull"
        expect(Data.dataPull(items, "0.9").data).toStrictEqual([numbers()]);
        expect(Data.dataForget(items, "0.9")).toStrictEqual([numbers()]);
    });
});

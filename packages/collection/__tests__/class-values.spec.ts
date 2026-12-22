import { collect, Collection } from "@tolki/collection";
import type { PathKey } from "@tolki/types";
import {
    InvalidArgumentException,
    isFunction,
    ItemNotFoundException,
    MultipleItemsFoundException,
} from "@tolki/utils";
import { describe, expect, it } from "vitest";

class Panel {}

/** `gh196Rows()`: rows that hold no key named after the class. */
const rows = [{ a: 2 }, { a: 1 }];

/** `gh196Values()`: a list holding the class as a plain value. */
const values = [1, Panel, 2];

/** Rows in ascending order, which a descending sort by `a` would swap. */
const ascending = [{ a: 1 }, { a: 2 }];

/** The class at both ends, which skipWhile and takeWhile tell apart. */
const ends = [Panel, 1, Panel];

/** Two equal rows and one other, so a control has one answer to find. */
const repeated = [{ a: 1 }, { a: 1 }, { a: 2 }];

const keyed = (items: readonly unknown[]): [string, unknown][] =>
    items.map((item, index) => [`k${index}`, item]);

/** Each backing, with the key it gives the item at a transcript index. */
const backings = [
    {
        backing: "a list",
        make: (items: readonly unknown[]) => collect([...items]),
        keyAt: (index: number): number | string => index,
    },
    {
        backing: "a keyed object",
        make: (items: readonly unknown[]) =>
            collect(Object.fromEntries(keyed(items))),
        keyAt: (index: number): number | string => `k${index}`,
    },
    {
        backing: "a Map",
        make: (items: readonly unknown[]) => collect(new Map(keyed(items))),
        keyAt: (index: number): number | string => `k${index}`,
    },
];

/** Call a method through `Reflect.apply`, since the types reject a class at most of these sites. */
function call(target: object, method: string, ...args: unknown[]): unknown {
    return Reflect.apply(Reflect.get(target, method), target, args);
}

/** The values a returned collection or one of its parts holds, in order; the keys differ by backing. */
function held(result: unknown): unknown[] {
    return Object.values(
        (result instanceof Collection ? result.toArray() : result) as object,
    );
}

/** The values of each part of a partition or a chunking. */
function parts(result: unknown): unknown[][] {
    return held(result).map(held);
}

/** A returned collection as `toArray()` gives it, for results keyed by what the method computed. */
function arrayOf(result: unknown): unknown {
    return (result as Collection<unknown>).toArray();
}

/** Run one method on every backing of the same items and pin what it answers. */
function onEveryBacking(
    title: string,
    items: readonly unknown[],
    answer: (
        collection: object,
        keyAt: (index: number) => number | string,
    ) => unknown,
    expected: unknown,
): void {
    it.each(backings)(`${title} on $backing`, ({ make, keyAt }) => {
        expect(answer(make(items), keyAt)).toStrictEqual(expected);
    });
}

const isTwo = (value: unknown) => value === 2;
const isOne = (value: unknown) => value === 1;
const byA = (row: { a: number }) => row.a;

/** Wrap a callback so each read of a property descriptor, which a class check makes, is recorded. */
function counted<TArgs extends unknown[], TResult>(
    callback: (...args: TArgs) => TResult,
) {
    const checks: PropertyKey[] = [];
    const proxy = new Proxy(callback, {
        getOwnPropertyDescriptor(target, property) {
            checks.push(property);

            return Reflect.getOwnPropertyDescriptor(target, property);
        },
    });

    return { proxy, checks };
}

describe("contains", () => {
    // docs/php-parity/Collection/class-values.json, "contains-class-value"
    onEveryBacking(
        "compares a class as a value",
        values,
        (c) => call(c, "contains", Panel),
        true,
    );
    // docs/php-parity/Collection/class-values.json, "contains-class-key-operator"
    onEveryBacking(
        "reads a class key as a path no row holds",
        rows,
        (c) => call(c, "contains", Panel, 1),
        false,
    );
    onEveryBacking(
        "still calls an arrow",
        values,
        (c) => call(c, "contains", isTwo),
        true,
    );
});

describe("doesntContain", () => {
    // docs/php-parity/Collection/class-values.json, "doesntContain-class-value"
    onEveryBacking(
        "compares a class as a value",
        values,
        (c) => call(c, "doesntContain", Panel),
        false,
    );
    onEveryBacking(
        "still calls an arrow",
        values,
        (c) => call(c, "doesntContain", isTwo),
        false,
    );
});

describe("some", () => {
    // docs/php-parity/Collection/class-values.json, "some-class-value"
    onEveryBacking(
        "compares a class as a value",
        values,
        (c) => call(c, "some", Panel),
        true,
    );
    onEveryBacking(
        "still calls an arrow",
        values,
        (c) => call(c, "some", isTwo),
        true,
    );
});

describe("containsStrict", () => {
    // docs/php-parity/Collection/class-values.json, "containsStrict-class-value"
    onEveryBacking(
        "compares a class as a value",
        values,
        (c) => call(c, "containsStrict", Panel),
        true,
    );
    // docs/php-parity/Collection/class-values.json, "containsStrict-class-key-value"
    onEveryBacking(
        "reads a class key as a path no row holds",
        rows,
        (c) => call(c, "containsStrict", Panel, 1),
        false,
    );
    onEveryBacking(
        "still calls an arrow",
        values,
        (c) => call(c, "containsStrict", isTwo),
        true,
    );
});

describe("doesntContainStrict", () => {
    // docs/php-parity/Collection/class-values.json, "doesntContainStrict-class-value"
    onEveryBacking(
        "compares a class as a value",
        values,
        (c) => call(c, "doesntContainStrict", Panel),
        false,
    );
    onEveryBacking(
        "still calls an arrow",
        values,
        (c) => call(c, "doesntContainStrict", isTwo),
        false,
    );
});

describe("where", () => {
    // docs/php-parity/Collection/class-values.json, "where-class-key"
    onEveryBacking(
        "reads a class key as a path no row holds",
        rows,
        (c) => held(call(c, "where", Panel, 1)),
        [],
    );
    onEveryBacking(
        "still calls an arrow",
        rows,
        (c) => held(call(c, "where", (row: { a: number }) => row.a === 1)),
        [{ a: 1 }],
    );

    it("finds nothing even where a key is spelled like the class", () => {
        const named = [...rows, { [String(Panel)]: 1 }, { Panel: 1 }];

        for (const { make } of backings) {
            // docs/php-parity/Collection/class-values.json, "where-class-key-matches-fqcn-key"
            // JS-only: PHP keeps the row keyed by the class name; a minifier changes what a JS class spells, so the
            // port reads a class key as a path no data holds.
            expect(held(call(make(named), "where", Panel, 1))).toStrictEqual(
                [],
            );
        }
    });
});

describe("whereStrict", () => {
    // docs/php-parity/Collection/class-values.json, "whereStrict-class-key"
    onEveryBacking(
        "reads a class key as a path no row holds",
        rows,
        (c) => held(call(c, "whereStrict", Panel, 1)),
        [],
    );
    onEveryBacking(
        "still calls an arrow",
        rows,
        (c) =>
            held(
                call(
                    c,
                    "whereStrict",
                    (row: { a: number }) => row.a === 1,
                    null,
                ),
            ),
        [{ a: 1 }],
    );
});

describe("whereNull", () => {
    // docs/php-parity/Collection/class-values.json, "whereNull-class-key"
    onEveryBacking(
        "keeps every row, as none holds the path",
        rows,
        (c) => held(call(c, "whereNull", Panel)),
        rows,
    );
    onEveryBacking(
        "still calls an arrow",
        rows,
        (c) => held(call(c, "whereNull", (row: { a: number }) => row.a === 1)),
        [{ a: 1 }],
    );
});

describe("whereNotNull", () => {
    // docs/php-parity/Collection/class-values.json, "whereNotNull-class-key"
    onEveryBacking(
        "drops every row, as none holds the path",
        rows,
        (c) => held(call(c, "whereNotNull", Panel)),
        [],
    );
    onEveryBacking(
        "still calls an arrow",
        rows,
        (c) =>
            held(call(c, "whereNotNull", (row: { a: number }) => row.a === 1)),
        [{ a: 1 }],
    );
});

describe("whereBetween", () => {
    // docs/php-parity/Collection/class-values.json, "whereBetween-class-key"
    onEveryBacking(
        "compares the null a missing path reads",
        rows,
        (c) => held(call(c, "whereBetween", Panel, [0, 3])),
        rows,
    );
    onEveryBacking(
        "still calls an arrow",
        rows,
        (c) =>
            held(
                call(
                    c,
                    "whereBetween",
                    (row: { a: number }) => row.a === 1,
                    [0, 3],
                ),
            ),
        [{ a: 1 }],
    );
});

// whereNotBetween, whereIn and their variants only hand the key to data_get, so they have no callback form.
describe("whereNotBetween", () => {
    // docs/php-parity/Collection/class-values.json, "whereNotBetween-class-key"
    onEveryBacking(
        "compares the null a missing path reads",
        rows,
        (c) => held(call(c, "whereNotBetween", Panel, [0, 3])),
        [],
    );
});

describe("whereIn", () => {
    // docs/php-parity/Collection/class-values.json, "whereIn-class-key"
    onEveryBacking(
        "reads a class key as a path no row holds",
        rows,
        (c) => held(call(c, "whereIn", Panel, [1])),
        [],
    );
});

describe("whereInStrict", () => {
    // docs/php-parity/Collection/class-values.json, "whereInStrict-class-key"
    onEveryBacking(
        "reads a class key as a path no row holds",
        rows,
        (c) => held(call(c, "whereInStrict", Panel, [1])),
        [],
    );
});

describe("whereNotIn", () => {
    // docs/php-parity/Collection/class-values.json, "whereNotIn-class-key"
    onEveryBacking(
        "keeps every row, as none holds the path",
        rows,
        (c) => held(call(c, "whereNotIn", Panel, [1])),
        rows,
    );
});

describe("whereNotInStrict", () => {
    // docs/php-parity/Collection/class-values.json, "whereNotInStrict-class-key"
    onEveryBacking(
        "keeps every row, as none holds the path",
        rows,
        (c) => held(call(c, "whereNotInStrict", Panel, [1])),
        rows,
    );
});

describe("firstWhere", () => {
    // docs/php-parity/Collection/class-values.json, "firstWhere-class-key"
    onEveryBacking(
        "reads a class key as a path no row holds",
        rows,
        (c) => call(c, "firstWhere", Panel, 1),
        null,
    );
    onEveryBacking(
        "still calls an arrow",
        rows,
        (c) => call(c, "firstWhere", (row: { a: number }) => row.a === 1),
        { a: 1 },
    );
});

describe("every", () => {
    // docs/php-parity/Collection/class-values.json, "every-class-key-value"
    onEveryBacking(
        "reads a class key as a path no row holds",
        rows,
        (c) => call(c, "every", Panel, 1),
        false,
    );
    // docs/php-parity/Collection/class-values.json, "every-class-key"
    onEveryBacking(
        "reads a lone class as a path no row holds",
        rows,
        (c) => call(c, "every", Panel),
        false,
    );
    onEveryBacking(
        "still calls an arrow",
        rows,
        (c) => call(c, "every", byA),
        true,
    );
});

describe("partition", () => {
    // docs/php-parity/Collection/class-values.json, "partition-class-key-value"
    onEveryBacking(
        "reads a class key as a path no row holds",
        rows,
        (c) => parts(call(c, "partition", Panel, 1)),
        [[], rows],
    );
    // docs/php-parity/Collection/class-values.json, "partition-class-key"
    onEveryBacking(
        "reads a lone class as a path no row holds",
        rows,
        (c) => parts(call(c, "partition", Panel)),
        [[], rows],
    );
    onEveryBacking(
        "still calls an arrow",
        values,
        (c) => parts(call(c, "partition", isTwo)),
        [[2], [1, Panel]],
    );
});

describe("firstOrFail", () => {
    it.each(backings)(
        "reads a class key as a path no row holds on $backing",
        ({ make }) => {
            // docs/php-parity/Collection/class-values.json, "firstOrFail-class-key-value"
            expect(() => call(make(rows), "firstOrFail", Panel, 1)).toThrow(
                ItemNotFoundException,
            );
        },
    );
    onEveryBacking(
        "still calls an arrow",
        values,
        (c) => call(c, "firstOrFail", isTwo),
        2,
    );
});

describe("sole", () => {
    it.each(backings)(
        "reads a class key as a path every row lacks on $backing",
        ({ make }) => {
            const run = () => call(make(rows), "sole", Panel, null);

            // docs/php-parity/Collection/class-values.json, "sole-class-key-value"
            expect(run).toThrow(MultipleItemsFoundException);
            expect(run).toThrow("2 items were found.");
        },
    );
    onEveryBacking(
        "still calls an arrow",
        values,
        (c) => call(c, "sole", isTwo),
        2,
    );
});

describe("hasSole", () => {
    // docs/php-parity/Collection/class-values.json, "hasSole-class-key-value"
    onEveryBacking(
        "reads a class key as a path every row lacks",
        rows,
        (c) => call(c, "hasSole", Panel, null),
        false,
    );
    onEveryBacking(
        "still calls an arrow",
        values,
        (c) => call(c, "hasSole", isTwo),
        true,
    );
});

describe("hasMany", () => {
    // docs/php-parity/Collection/class-values.json, "hasMany-class-key-value"
    onEveryBacking(
        "reads a class key as a path every row lacks",
        rows,
        (c) => call(c, "hasMany", Panel, null),
        true,
    );
    onEveryBacking(
        "still calls an arrow",
        [2, 1, 2],
        (c) => call(c, "hasMany", isTwo),
        true,
    );
    onEveryBacking(
        "counts only the items an arrow accepts",
        values,
        (c) => call(c, "hasMany", isTwo),
        false,
    );
});

describe("search", () => {
    // docs/php-parity/Collection/class-values.json, "search-class-value"
    it.each(backings)(
        "compares a class as a value on $backing",
        ({ make, keyAt }) => {
            expect(call(make(values), "search", Panel)).toBe(keyAt(1));
        },
    );
    it.each(backings)("still calls an arrow on $backing", ({ make, keyAt }) => {
        expect(call(make(values), "search", isTwo)).toBe(keyAt(2));
    });
});

describe("before", () => {
    // docs/php-parity/Collection/class-values.json, "before-class-value"
    onEveryBacking(
        "compares a class as a value",
        values,
        (c) => call(c, "before", Panel),
        1,
    );
    onEveryBacking(
        "still calls an arrow",
        values,
        (c) => call(c, "before", isTwo),
        Panel,
    );
});

describe("after", () => {
    // docs/php-parity/Collection/class-values.json, "after-class-value"
    onEveryBacking(
        "compares a class as a value",
        values,
        (c) => call(c, "after", Panel),
        2,
    );
    onEveryBacking(
        "still calls an arrow",
        values,
        (c) => call(c, "after", isOne),
        Panel,
    );
});

describe("reject", () => {
    // docs/php-parity/Collection/class-values.json, "reject-class-value"
    onEveryBacking(
        "compares a class as a value",
        values,
        (c) => held(call(c, "reject", Panel)),
        [1, 2],
    );
    onEveryBacking(
        "still calls an arrow",
        values,
        (c) => held(call(c, "reject", isTwo)),
        [1, Panel],
    );
});

describe("random", () => {
    it.each(backings)(
        "throws for a class count, naming the class on $backing",
        ({ make }) => {
            const run = () => call(make(rows), "random", Panel);

            // docs/php-parity/Collection/class-values.json, "random-class-count"
            expect(run).toThrow(InvalidArgumentException);
            expect(run).toThrow(
                "You requested Panel items, but there are only 2 items available.",
            );
        },
    );
    onEveryBacking(
        "still calls an arrow",
        [7, 7],
        (c) => held(call(c, "random", () => 2)),
        [7, 7],
    );
});

describe("implode", () => {
    // docs/php-parity/Collection/class-values.json, "implode-class-key"
    onEveryBacking(
        "reads a class as a path no row holds",
        rows,
        (c) => call(c, "implode", Panel),
        "",
    );
    // docs/php-parity/Collection/class-values.json, "implode-class-glue"
    // JS-only: PHP glues with the class name; a JS class turns into its source text.
    onEveryBacking(
        "glues with a class as JavaScript spells it",
        ["a", "b"],
        (c) => call(c, "implode", Panel),
        `a${String(Panel)}b`,
    );
    onEveryBacking(
        "still calls an arrow",
        rows,
        (c) => call(c, "implode", byA, ","),
        "2,1",
    );
});

describe("join", () => {
    // docs/php-parity/Collection/class-values.json, "join-class-glue"
    // JS-only: PHP glues with the class name; a JS class turns into its source text.
    onEveryBacking(
        "glues with a class as JavaScript spells it",
        ["a", "b"],
        (c) => call(c, "join", Panel),
        `a${String(Panel)}b`,
    );
    onEveryBacking(
        "still calls an arrow",
        rows,
        (c) => call(c, "join", byA),
        "21",
    );
});

describe("groupBy", () => {
    // docs/php-parity/Collection/class-values.json, "groupBy-class-key"
    onEveryBacking(
        "groups every row under the missing key",
        rows,
        (c) => arrayOf(call(c, "groupBy", Panel)),
        { "": rows },
    );
    onEveryBacking(
        "still calls an arrow",
        rows,
        (c) => arrayOf(call(c, "groupBy", byA)),
        { 2: [{ a: 2 }], 1: [{ a: 1 }] },
    );
});

describe("keyBy", () => {
    // docs/php-parity/Collection/class-values.json, "keyBy-class-key"
    onEveryBacking(
        "keys every row by the missing key",
        rows,
        (c) => arrayOf(call(c, "keyBy", Panel)),
        { "": { a: 1 } },
    );
    onEveryBacking(
        "still calls an arrow",
        rows,
        (c) => arrayOf(call(c, "keyBy", byA)),
        { 2: { a: 2 }, 1: { a: 1 } },
    );
});

describe("unique", () => {
    // docs/php-parity/Collection/class-values.json, "unique-class-key"
    onEveryBacking(
        "finds every row alike",
        rows,
        (c) => held(call(c, "unique", Panel)),
        [{ a: 2 }],
    );
    onEveryBacking(
        "still calls an arrow",
        rows,
        (c) => held(call(c, "unique", byA)),
        rows,
    );
});

describe("uniqueStrict", () => {
    // docs/php-parity/Collection/class-values.json, "uniqueStrict-class-key"
    onEveryBacking(
        "finds every row alike",
        rows,
        (c) => held(call(c, "uniqueStrict", Panel)),
        [{ a: 2 }],
    );
    onEveryBacking(
        "still calls an arrow",
        rows,
        (c) => held(call(c, "uniqueStrict", byA)),
        rows,
    );
});

describe("duplicates", () => {
    // docs/php-parity/Collection/class-values.json, "duplicates-class-key"
    onEveryBacking(
        "finds the null a missing path reads twice",
        rows,
        (c) => held(call(c, "duplicates", Panel)),
        [null],
    );
    onEveryBacking(
        "still calls an arrow",
        repeated,
        (c) => held(call(c, "duplicates", byA)),
        [1],
    );
});

describe("duplicatesStrict", () => {
    // docs/php-parity/Collection/class-values.json, "duplicatesStrict-class-key"
    onEveryBacking(
        "finds the null a missing path reads twice",
        rows,
        (c) => held(call(c, "duplicatesStrict", Panel)),
        [null],
    );
    onEveryBacking(
        "still calls an arrow",
        repeated,
        (c) => held(call(c, "duplicatesStrict", byA)),
        [1],
    );
});

describe("sum", () => {
    // docs/php-parity/Collection/class-values.json, "sum-class-key"
    onEveryBacking("sums nothing", rows, (c) => call(c, "sum", Panel), 0);
    onEveryBacking("still calls an arrow", rows, (c) => call(c, "sum", byA), 3);
});

describe("avg", () => {
    // docs/php-parity/Collection/class-values.json, "avg-class-key"
    onEveryBacking(
        "averages nothing",
        rows,
        (c) => call(c, "avg", Panel),
        null,
    );
    onEveryBacking(
        "still calls an arrow",
        rows,
        (c) => call(c, "avg", byA),
        1.5,
    );
});

describe("average", () => {
    // docs/php-parity/Collection/class-values.json, "average-class-key"
    onEveryBacking(
        "averages nothing",
        rows,
        (c) => call(c, "average", Panel),
        null,
    );
    onEveryBacking(
        "still calls an arrow",
        rows,
        (c) => call(c, "average", byA),
        1.5,
    );
});

describe("min", () => {
    // docs/php-parity/Collection/class-values.json, "min-class-key"
    onEveryBacking("finds no value", rows, (c) => call(c, "min", Panel), null);
    onEveryBacking("still calls an arrow", rows, (c) => call(c, "min", byA), 1);
});

describe("max", () => {
    // docs/php-parity/Collection/class-values.json, "max-class-key"
    onEveryBacking("finds no value", rows, (c) => call(c, "max", Panel), null);
    onEveryBacking("still calls an arrow", rows, (c) => call(c, "max", byA), 2);
});

describe("countBy", () => {
    // docs/php-parity/Collection/class-values.json, "countBy-class-key"
    onEveryBacking(
        "counts every row under the missing key",
        rows,
        (c) => arrayOf(call(c, "countBy", Panel)),
        { "": 2 },
    );
    onEveryBacking(
        "still calls an arrow",
        rows,
        (c) => arrayOf(call(c, "countBy", byA)),
        { 2: 1, 1: 1 },
    );
    it.each(backings)(
        "rejects a class item as a key on $backing",
        ({ make }) => {
            // docs/php-parity/Collection/class-values.json, "countBy-class-items"
            // JS-only: PHP counts the class name; a JS class is no array key.
            expect(() => call(make([Panel, Panel]), "countBy")).toThrow(
                new TypeError(
                    "Cannot access offset of type Closure in isset or empty",
                ),
            );
        },
    );
});

describe("sortBy", () => {
    // docs/php-parity/Collection/class-values.json, "sortBy-class-key"
    onEveryBacking(
        "keeps the order",
        rows,
        (c) => held(call(c, "sortBy", Panel)),
        rows,
    );
    // docs/php-parity/Collection/class-values.json, "sortBy-class-key-list"
    onEveryBacking(
        "keeps the order for a class in a spec list",
        ascending,
        (c) => held(call(c, "sortBy", [[Panel, "desc"]])),
        ascending,
    );
    onEveryBacking(
        "still calls an arrow",
        rows,
        (c) => held(call(c, "sortBy", byA)),
        ascending,
    );
    onEveryBacking(
        "still calls a comparator in a list",
        rows,
        (c) =>
            held(
                call(c, "sortBy", [
                    (a: { a: number }, b: { a: number }) => a.a - b.a,
                ]),
            ),
        ascending,
    );
});

describe("sortByDesc", () => {
    // docs/php-parity/Collection/class-values.json, "sortByDesc-class-key"
    onEveryBacking(
        "keeps the order",
        ascending,
        (c) => held(call(c, "sortByDesc", Panel)),
        ascending,
    );
    // docs/php-parity/Collection/class-values.json, "sortByDesc-class-key-list"
    onEveryBacking(
        "keeps the order for a class in a spec list",
        ascending,
        (c) => held(call(c, "sortByDesc", [Panel])),
        ascending,
    );
    onEveryBacking(
        "still calls an arrow",
        ascending,
        (c) => held(call(c, "sortByDesc", byA)),
        rows,
    );
});

describe("chunkBy", () => {
    // docs/php-parity/Collection/class-values.json, "chunkBy-class-key"
    onEveryBacking(
        "puts every row in one chunk",
        rows,
        (c) => parts(call(c, "chunkBy", Panel)),
        [rows],
    );
    onEveryBacking(
        "still calls an arrow",
        rows,
        (c) => parts(call(c, "chunkBy", byA)),
        [[{ a: 2 }], [{ a: 1 }]],
    );
});

describe("skipUntil", () => {
    // docs/php-parity/Collection/class-values.json, "skipUntil-class-value"
    onEveryBacking(
        "compares a class as a value",
        values,
        (c) => held(call(c, "skipUntil", Panel)),
        [Panel, 2],
    );
    onEveryBacking(
        "still calls an arrow",
        values,
        (c) => held(call(c, "skipUntil", isTwo)),
        [2],
    );
});

describe("skipWhile", () => {
    // docs/php-parity/Collection/class-values.json, "skipWhile-class-value"
    onEveryBacking(
        "compares a class as a value",
        ends,
        (c) => held(call(c, "skipWhile", Panel)),
        [1, Panel],
    );
    onEveryBacking(
        "still calls an arrow",
        values,
        (c) => held(call(c, "skipWhile", isOne)),
        [Panel, 2],
    );
});

describe("takeUntil", () => {
    // docs/php-parity/Collection/class-values.json, "takeUntil-class-value"
    onEveryBacking(
        "compares a class as a value",
        values,
        (c) => held(call(c, "takeUntil", Panel)),
        [1],
    );
    onEveryBacking(
        "still calls an arrow",
        values,
        (c) => held(call(c, "takeUntil", isTwo)),
        [1, Panel],
    );
});

describe("takeWhile", () => {
    // docs/php-parity/Collection/class-values.json, "takeWhile-class-value"
    onEveryBacking(
        "compares a class as a value",
        ends,
        (c) => held(call(c, "takeWhile", Panel)),
        [Panel],
    );
    onEveryBacking(
        "still calls an arrow",
        values,
        (c) => held(call(c, "takeWhile", isOne)),
        [1],
    );
});

describe("pluck", () => {
    // docs/php-parity/Collection/class-values.json, "pluck-refusing-useAsCallable"
    it.each([
        { backing: "a list", items: rows },
        { backing: "a keyed object", items: Object.fromEntries(keyed(rows)) },
        { backing: "a Map", items: new Map(keyed(rows)) },
    ])("ignores an overridden useAsCallable on $backing", ({ items }) => {
        class Refusing extends Collection<unknown, string | number> {
            protected override useAsCallable(
                value: unknown,
            ): value is (...args: unknown[]) => unknown {
                return value === undefined;
            }
        }

        const read = (row: unknown) => (row as { a: number }).a;
        const refusing = new Refusing(items);

        expect(arrayOf(refusing.pluck(read, "a"))).toEqual({ 2: 2, 1: 1 });
        expect(arrayOf(refusing.pluck("a", read))).toEqual({ 2: 2, 1: 1 });
    });
    // JS-only: a class check reads a property descriptor, which PHP's `instanceof Closure` does not.
    it.each(backings)(
        "checks each callback once per call on $backing",
        ({ make }) => {
            const value = counted((row: { a: number }) => row.a);
            const key = counted((row: { a: number }) => `k${row.a}`);

            call(make(rows), "pluck", value.proxy, key.proxy);

            expect(value.checks).toEqual(["prototype"]);
            expect(key.checks).toEqual(["prototype"]);
        },
    );
    // docs/php-parity/Collection/class-values.json, "pluck-class-key"
    onEveryBacking(
        "reads a class value path as missing",
        rows,
        (c) => held(call(c, "pluck", Panel)),
        [null, null],
    );
    // docs/php-parity/Collection/class-values.json, "pluck-class-key-by"
    onEveryBacking(
        "reads a class key path as missing",
        rows,
        (c) => arrayOf(call(c, "pluck", "a", Panel)),
        { "": 1 },
    );
    // docs/php-parity/Collection/class-values.json, "pluck-class-value-keyed"
    onEveryBacking(
        "reads a class value path as missing beside a key",
        rows,
        (c) => arrayOf(call(c, "pluck", Panel, "a")),
        { 2: null, 1: null },
    );
    onEveryBacking(
        "still calls an arrow",
        rows,
        (c) =>
            arrayOf(
                call(
                    c,
                    "pluck",
                    (row: { a: number }) => row.a * 10,
                    (row: { a: number }) => `k${row.a}`,
                ),
            ),
        { k2: 20, k1: 10 },
    );
});

describe("median", () => {
    // docs/php-parity/Collection/class-values.json, "median-class-key"
    onEveryBacking(
        "finds no value",
        rows,
        (c) => call(c, "median", Panel),
        null,
    );
    onEveryBacking(
        "still calls an arrow",
        rows,
        (c) => call(c, "median", byA),
        1.5,
    );
});

describe("mode", () => {
    // docs/php-parity/Collection/class-values.json, "mode-class-key"
    onEveryBacking("finds no value", rows, (c) => call(c, "mode", Panel), null);
    onEveryBacking(
        "still calls an arrow",
        repeated,
        (c) => call(c, "mode", byA),
        [1],
    );
});

describe("value", () => {
    // docs/php-parity/Collection/class-values.json, "value-class-key-default"
    onEveryBacking(
        "gives the default for a class key",
        rows,
        (c) => call(c, "value", Panel, "none"),
        "none",
    );
    // JS-only: PHP reads a key spelled like the class name; this port does not, as a minifier renames classes.
    onEveryBacking(
        "gives the default even where a key is spelled like the class",
        [{ [String(Panel)]: "source", Panel: "name" }],
        (c) => call(c, "value", Panel, "none"),
        "none",
    );
});

describe("has", () => {
    it.each(backings)("rejects a class as a key on $backing", ({ make }) => {
        // docs/php-parity/Collection/class-values.json, "has-class-key"
        // JS-only: PHP answers false for the class name; a JS class is no array key.
        expect(() => call(make(rows), "has", Panel)).toThrow(
            new TypeError(
                "array_key_exists(): Argument #1 ($key) must be a valid array offset type",
            ),
        );
    });
});

describe("toJson", () => {
    // docs/php-parity/Collection/class-values.json, "toJson-class-item"
    // JS-only: PHP writes the class name; JSON.stringify drops a function, or nulls it in a list.
    it.each(backings)(
        "writes no class item on $backing",
        ({ backing, make }) => {
            expect(call(make(values), "toJson")).toBe(
                backing === "a list" ? "[1,null,2]" : '{"k0":1,"k2":2}',
            );
        },
    );
});

describe.each(["filter", "first", "map"])("%s", (method) => {
    // docs/php-parity/Collection/class-values.json, "filter-class-callable", "first-class-callable",
    // "map-class-callable"
    it.each(backings)(
        "throws a TypeError for a class callback on $backing",
        ({ make }) => {
            expect(() => call(make(values), method, Panel)).toThrow(TypeError);
        },
    );
});

describe("a class used as text or as a key", () => {
    const source = String(Panel);
    const heldKeys = { Panel: 1, [source]: 2, a: 3 };
    const classes = [Panel, Panel];
    const rowsOfClasses = [{ c: Panel, a: 1 }];
    const badKey = new TypeError(
        "array_key_exists(): Argument #1 ($key) must be a valid array offset type",
    );
    const badOffset = new TypeError(
        "Cannot access offset of type Closure on array",
    );
    const notText = new Error(
        "Object of class Closure could not be converted to string",
    );

    // JS-only: PHP uses the class name in each row; this port does not, because a minifier renames classes.
    it.each([
        // docs/php-parity/Collection/class-values.json, "flip-class-items"
        ["flip", [Panel, "a"], [], { a: 1 }],
        // docs/php-parity/Collection/class-values.json, "prepend-class-key"
        ["prepend", { a: 2 }, [1, Panel], { [source]: 1, a: 2 }],
        // docs/php-parity/Collection/class-values.json, "combine-class-items"
        ["combine", [Panel], [[1]], { [source]: 1 }],
        // docs/php-parity/Collection/class-values.json, "only-class-key-held"
        ["only", heldKeys, [Panel], {}],
    ])("%s uses no class name", (method, items, args, expected) => {
        const result = call(collect(items as object), method, ...args);

        expect(arrayOf(result)).toEqual(expected);
    });

    // JS-only: PHP uses the class name as the key or the text in each row; the port throws instead.
    it.each([
        // docs/php-parity/Collection/class-values.json, "mode-class-items"
        [
            "mode",
            classes,
            [],
            new TypeError(
                "Cannot access offset of type Closure in isset or empty",
            ),
        ],
        // docs/php-parity/Collection/class-values.json, "implode-class-items"
        ["implode", classes, [","], notText],
        ["join", classes, [","], notText],
        // docs/php-parity/Collection/class-values.json, "groupBy-class-value"
        ["groupBy", rowsOfClasses, ["c"], badKey],
        // docs/php-parity/Collection/class-values.json, "keyBy-class-value"
        ["keyBy", rowsOfClasses, ["c"], notText],
        // docs/php-parity/Collection/class-values.json, "pluck-class-value-as-key"
        ["pluck", rowsOfClasses, ["a", "c"], badOffset],
        // docs/php-parity/Collection/class-values.json, "hasAny-class-key-held"
        ["hasAny", heldKeys, [Panel], badKey],
        // docs/php-parity/Collection/class-values.json, "get-class-key-held"
        ["get", heldKeys, [Panel], badKey],
        // docs/php-parity/Collection/class-values.json, "pull-class-key-held"
        ["pull", heldKeys, [Panel], badKey],
        // docs/php-parity/Collection/class-values.json, "getOrPut-class-key-held"
        ["getOrPut", heldKeys, [Panel, 9], badKey],
        // docs/php-parity/Collection/class-values.json, "except-class-key-held"
        ["except", heldKeys, [Panel], badKey],
        // docs/php-parity/Collection/class-values.json, "forget-class-key-held"
        [
            "forget",
            heldKeys,
            [Panel],
            new TypeError("Cannot unset offset of type Closure on array"),
        ],
        // docs/php-parity/Collection/class-values.json, "put-class-key-held"
        ["put", heldKeys, [Panel, 9], badOffset],
        // docs/php-parity/Collection/class-values.json, "select-class-key-held"
        ["select", [heldKeys], [Panel], badKey],
    ])("%s throws", (method, items, args, error) => {
        const target = collect(items as object);

        expect(() => call(target, method, ...args)).toThrow(error);
    });

    it("finds nothing where a function key spells a stored one", () => {
        const key = () => 1;
        const items = collect([{ [String(key)]: 1 }]);

        // docs/php-parity/Collection/class-values.json, "value-closure-key", "whereIn-closure-key"
        // JS-only: PHP throws for a closure key; the port finds nothing, as it does for a class.
        expect(call(items, "value", key, "none")).toBe("none");
        expect(held(call(items, "whereIn", key, [1]))).toEqual([]);
    });

    it("finds nothing where a class key spells a stored one", () => {
        const items = collect([{ [source]: 1, a: 2 }]);

        // docs/php-parity/Collection/class-values.json, "where-class-key-matches-fqcn-key"
        // JS-only: PHP finds a key spelled as the class name; the port reads no key for a class, its source included.
        expect(arrayOf(call(items, "countBy", Panel))).toEqual({ "": 1 });
        expect(call(items, "implode", Panel)).toBe("");
        expect(arrayOf(call(items, "pluck", Panel, "a"))).toEqual({ 2: null });
    });
});

describe("useAsCallable", () => {
    const asked: unknown[] = [];

    class Counting extends Collection<unknown, string | number> {
        protected override useAsCallable(
            value: unknown,
        ): value is (...args: unknown[]) => unknown {
            asked.push(value);

            return super.useAsCallable(value);
        }
    }

    class Refusing extends Collection<unknown, string | number> {
        protected override useAsCallable(
            _value: unknown,
        ): _value is (...args: unknown[]) => unknown {
            return false;
        }
    }

    class Accepting extends Collection<unknown, string | number> {
        protected override useAsCallable(
            value: unknown,
        ): value is (...args: unknown[]) => unknown {
            return isFunction(value);
        }
    }

    const letters = ["a", "b", "c"];
    const isB = (value: unknown) => value === "b";

    // docs/php-parity/Collection/class-values.json, "useAsCallable-asking-methods",
    // "useAsCallable-asking-more-methods"
    it.each([
        ["containsStrict", byA],
        ["implode", byA],
        ["random", () => 1],
        ["where", byA],
        ["sum", byA],
        ["contains", byA],
        ["search", byA],
        ["before", byA],
        ["after", byA],
        ["reject", byA],
        ["chunkBy", byA],
    ])("asks an overridden useAsCallable in %s", (method, argument) => {
        asked.length = 0;
        call(new Counting([...rows]), method, argument);

        expect(asked).toContain(argument);
    });

    it.each([
        // docs/php-parity/Collection/class-values.json, "countBy-refusing-useAsCallable"
        ["countBy", rows, [byA], { 1: 1, 2: 1 }],
        // docs/php-parity/Collection/class-values.json, "implode-refusing-useAsCallable"
        ["implode", rows, [byA, ","], "2,1"],
        // docs/php-parity/Collection/class-values.json, "average-refusing-useAsCallable"
        ["average", [2, 4], [], 3],
        // docs/php-parity/Collection/class-values.json, "median-refusing-useAsCallable"
        ["median", [2, 4], [], 3],
    ])(
        "keeps the result of %s when an override refuses",
        (method, items, args, expected) => {
            const result = call(new Refusing([...items]), method, ...args);

            expect(
                result instanceof Collection ? result.toArray() : result,
            ).toEqual(expected);
        },
    );

    it("hands a callback an override refuses in implode the item alone", () => {
        const readKey = (_row: unknown, key: unknown = "no key") => key;

        // docs/php-parity/Collection/class-values.json, "implode-refusing-useAsCallable-arguments"
        expect(call(new Refusing([...rows]), "implode", readKey, ",")).toBe(
            "no key,no key",
        );
    });

    it.each([
        // docs/php-parity/Collection/class-values.json, "contains-refusing-useAsCallable"
        ["contains", false],
        // docs/php-parity/Collection/class-values.json, "containsStrict-refusing-useAsCallable"
        ["containsStrict", false],
        // docs/php-parity/Collection/class-values.json, "doesntContain-refusing-useAsCallable"
        ["doesntContain", true],
        // docs/php-parity/Collection/class-values.json, "doesntContainStrict-refusing-useAsCallable"
        ["doesntContainStrict", true],
        // docs/php-parity/Collection/class-values.json, "some-refusing-useAsCallable"
        ["some", false],
        // docs/php-parity/Collection/class-values.json, "search-refusing-useAsCallable"
        ["search", false],
        // docs/php-parity/Collection/class-values.json, "before-refusing-useAsCallable"
        ["before", null],
        // docs/php-parity/Collection/class-values.json, "after-refusing-useAsCallable"
        ["after", null],
    ])("compares a callback an override refuses in %s", (method, expected) => {
        expect(call(new Refusing([...letters]), method, isB)).toBe(expected);
    });

    it.each([
        // docs/php-parity/Collection/class-values.json, "contains-refusing-useAsCallable-true-item"
        ["contains", [], true],
        // docs/php-parity/Collection/class-values.json, "containsStrict-refusing-useAsCallable-true-item"
        ["containsStrict", [], false],
        // docs/php-parity/Collection/class-values.json, "search-refusing-useAsCallable-true-item"
        ["search", [], 1],
        // docs/php-parity/Collection/class-values.json, "search-strict-refusing-useAsCallable-true-item"
        ["search", [true], false],
        // docs/php-parity/Collection/class-values.json, "before-refusing-useAsCallable-true-item"
        ["before", [], 0],
        // docs/php-parity/Collection/class-values.json, "before-strict-refusing-useAsCallable-true-item"
        ["before", [true], null],
        // docs/php-parity/Collection/class-values.json, "after-refusing-useAsCallable-true-item"
        ["after", [], 2],
        // docs/php-parity/Collection/class-values.json, "after-strict-refusing-useAsCallable-true-item"
        ["after", [true], null],
    ])(
        "compares a callback an override refuses in %s with true, strict argument %j",
        (method, strict, expected) => {
            expect(
                call(new Refusing([0, true, 2]), method, isB, ...strict),
            ).toBe(expected);
        },
    );

    it("keeps every item when an override refuses the callback of reject", () => {
        // docs/php-parity/Collection/class-values.json, "reject-refusing-useAsCallable"
        expect(
            held(call(new Refusing([...rows]), "reject", () => true)),
        ).toEqual(rows);
    });

    // JS-only: PHP throws for a closure it reads as a key path; the port finds nothing, as it does for a class.
    it.each([
        // docs/php-parity/Collection/class-values.json, "where-refusing-useAsCallable"
        ["where", []],
        // docs/php-parity/Collection/class-values.json, "sum-refusing-useAsCallable"
        ["sum", 0],
        // docs/php-parity/Collection/class-values.json, "chunkBy-refusing-useAsCallable"
        ["chunkBy", [rows]],
    ])(
        "finds nothing for a callback an override refuses in %s",
        (method, expected) => {
            const result = call(new Refusing([...rows]), method, byA);

            expect(
                result instanceof Collection ? held(result) : result,
            ).toEqual(expected);
        },
    );

    it.each([
        // docs/php-parity/Collection/class-values.json, "contains-key-value-refusing-useAsCallable"
        ["contains", ["a", 1], false],
        // docs/php-parity/Collection/class-values.json, "contains-key-operator-refusing-useAsCallable"
        ["contains", ["a", "=", 1], false],
        // docs/php-parity/Collection/class-values.json, "some-key-value-refusing-useAsCallable"
        ["some", ["a", 1], false],
        // docs/php-parity/Collection/class-values.json, "containsStrict-key-value-refusing-useAsCallable"
        ["containsStrict", ["a", 1], false],
        // docs/php-parity/Collection/class-values.json, "doesntContain-key-value-refusing-useAsCallable"
        ["doesntContain", ["a", 1], true],
        // docs/php-parity/Collection/class-values.json, "doesntContainStrict-key-value-refusing-useAsCallable"
        ["doesntContainStrict", ["a", 1], true],
    ])(
        "lets an override refuse the test %s builds from %j",
        (method, args, expected) => {
            expect(call(new Refusing([...rows]), method, ...args)).toBe(
                expected,
            );
        },
    );

    // JS-only: a class is the one function the parent refuses, and calling it throws the native TypeError.
    it.each([
        "contains",
        "containsStrict",
        "search",
        "before",
        "after",
        "chunkBy",
        "implode",
        "random",
        "reject",
        "where",
        "sum",
        "avg",
        "min",
        "max",
        "groupBy",
        "keyBy",
        "sortBy",
        "unique",
        "duplicates",
        "every",
        "partition",
    ])("calls a class an override accepts in %s", (method) => {
        expect(() => call(new Accepting([...rows]), method, Panel)).toThrow(
            new TypeError(
                "Class constructor Panel cannot be invoked without 'new'",
            ),
        );
    });
});

describe("valueRetriever", () => {
    class UpperCasing extends Collection<unknown, string | number> {
        protected override valueRetriever(
            value: PathKey | ((...args: never[]) => unknown),
        ) {
            const retrieve = super.valueRetriever(value) as (
                ...args: unknown[]
            ) => unknown;

            return (...args: unknown[]) =>
                String(retrieve(...args)).toUpperCase();
        }
    }

    it.each([
        // docs/php-parity/Collection/class-values.json, "chunkBy-overriding-valueRetriever"
        ["uses", "chunkBy", [[{ a: "x" }, { a: "X" }]]],
        // docs/php-parity/Collection/class-values.json, "countBy-overriding-valueRetriever"
        ["ignores", "countBy", { x: 1, X: 1 }],
    ])("%s an overridden valueRetriever in %s", (_use, method, expected) => {
        const items = new UpperCasing([{ a: "x" }, { a: "X" }]);

        expect(arrayOf(call(items, method, "a"))).toEqual(expected);
    });
});

describe("filter", () => {
    it("never calls a class callback when there is no item", () => {
        // docs/php-parity/Collection/class-values.json, "filter-class-callable-empty"
        // JS-only: PHP rejects the class name at the parameter's type; the port only fails when it calls the class.
        expect(arrayOf(call(collect([]), "filter", Panel))).toEqual([]);
    });
});

describe("hasAny", () => {
    it("has none of a class key when it is empty", () => {
        // docs/php-parity/Collection/hasAny.json, "C32-B-hasAny-empty-reads-no-key"
        expect(call(collect([]), "hasAny", Panel)).toBe(false);
    });
});

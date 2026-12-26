import { createHash } from "node:crypto";

import {
    compareValues,
    distinctIndexes,
    phpSortBy,
    phpSortComparator,
    phpSortUsing,
    phpUniqueIndexes,
} from "@tolki/utils";
import { describe, expect, it } from "vitest";

import { transcript } from "./transcript.js";

type Uasorted = { input: number[]; order: string; pairs: string };

type Asorted = { input: number[]; keys: number[] };

type SortedList = {
    items: unknown[];
    "sort()": number[];
    "sortDesc()": number[];
    "sortBy([['k', 'desc']])": number[];
    "unique()": number[];
};

type SortedKeys = {
    keys: (number | string)[];
    "sortKeys()": (number | string)[];
    "sortKeysDesc()": (number | string)[];
}[];

/** The places of repeated items in a pool of four, and the indexes that unique() keeps of them. */
type Repeated = { places: number[]; "unique()": number[] };

const zendSort = transcript("Php/zend-sort");
const uncomparable = transcript("Collection/uncomparable-sort");

/** mulberry32, the generator that the probes draw their inputs from. */
function mulberry32(seed: number): () => number {
    let state = seed;

    return () => {
        state = (state + 0x6d2b79f5) | 0;

        let mixed = Math.imul(state ^ (state >>> 15), state | 1);

        mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);

        return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
    };
}

/** `gh201Drawn()`: numbers from 0 up to a limit, the same ones for the same seed. */
function drawn(seed: number, size: number, below: number): number[] {
    const next = mulberry32(seed);

    return Array.from({ length: size }, () => Math.floor(next() * below));
}

const places = (items: readonly unknown[]): number[] => [...items.keys()];

const md5 = (text: string): string =>
    createHash("md5").update(text).digest("hex");

/** `gh201Uasorted()`: the order the places are sorted in, and each pair the comparator got. */
function uasorted(
    size: number,
    compare: (a: number, b: number) => unknown,
): { order: string; pairs: string } {
    const pairs: string[] = [];
    const order = phpSortUsing(places(Array.from({ length: size })), (a, b) => {
        pairs.push(`${a},${b}`);

        return compare(a, b);
    });

    return { order: order.join(), pairs: pairs.join(";") };
}

describe("phpSortUsing", () => {
    // docs/php-parity/Php/zend-sort.json, "uasort-2" to "uasort-18"
    it.each(Array.from({ length: 17 }, (_, index) => index + 2))(
        "orders and compares %i items as PHP does",
        (size) => {
            const input = drawn(45 + size, size, 8);

            expect({
                input,
                ...uasorted(size, (a, b) => compareValues(input[a], input[b])),
            }).toEqual(zendSort.get(`uasort-${size}`));
        },
    );

    // docs/php-parity/Php/zend-sort.json, "uasort-100", "uasort-1023", "uasort-1024" and "uasort-1025"
    it.each([100, 1023, 1024, 1025])(
        "orders and compares %i items as PHP does",
        (size) => {
            const input = drawn(size, size, 100);
            const { order, pairs } = uasorted(size, (a, b) =>
                compareValues(input[a], input[b]),
            );

            expect({
                seed: size,
                "input-md5": md5(input.join()),
                "order-md5": md5(order),
                "pairs-md5": md5(pairs),
            }).toEqual(zendSort.get(`uasort-${size}`));
        },
    );

    it("asks again with the two swapped after a false, as PHP does", () => {
        // docs/php-parity/Php/zend-sort.json, "uasort-false-answers"
        const { result } = zendSort.get("uasort-false-answers") as {
            result: Uasorted;
        };
        const { input, ...expected } = result;

        expect(
            uasorted(18, (a, b) => (input[a] as number) > (input[b] as number)),
        ).toEqual(expected);
    });

    it("orders and compares as PHP does when the answer is always 1", () => {
        // docs/php-parity/Php/zend-sort.json, "uasort-always-one"
        const rows = zendSort.get("uasort-always-one") as { size: number }[];

        expect(rows.map(({ size }) => size)).toEqual([2, 3, 5, 16, 18]);
        expect(
            rows.map(({ size }) => ({ size, ...uasorted(size, () => 1) })),
        ).toEqual(rows);
    });

    it.each([5, 50, 2000])(
        "keeps each of %i items when the comparator contradicts itself",
        (size) => {
            const items = drawn(size, size, 10);
            const next = mulberry32(size);

            for (const compare of [
                () => 1,
                () => NaN,
                () => next() - 0.5,
                () => Math.round(next() * 2) - 1,
            ]) {
                const sorted = phpSortUsing(places(items), compare);

                expect(sorted.toSorted((a, b) => a - b)).toEqual(places(items));
            }
        },
    );

    it("reads an answer that is no number and no bool as a tie", () => {
        // JS-only: PHP casts null, "1" and NAN to an int, and has no undefined and no bigint.
        for (const answer of [undefined, null, NaN, "1", 1n, {}]) {
            expect(phpSortUsing([3, 1, 2], () => answer)).toEqual([3, 1, 2]);
        }
    });

    it("cuts an answer to an integer", () => {
        // docs/php-parity/Collection/sort.json, "C32-G-sort-comparator-int-cast" and
        // "C32-G-sort-comparator-past-int-range"
        expect(phpSortUsing([3, 1, 2], (a, b) => (a - b) / 10)).toEqual([
            3, 1, 2,
        ]);
        expect(
            phpSortUsing([3, 1, 2], (a, b) => Math.sign(a - b) * 1e19),
        ).toEqual([3, 2, 1]);
        expect(phpSortUsing([3, 1, 2], (a, b) => (a - b) * 1.5)).toEqual([
            1, 2, 3,
        ]);
    });

    it("sorts a copy, whatever the comparator does to the list", () => {
        // JS-only: uasort() gives its comparator no way to reach the array it sorts.
        const items = [3, 1, 2];

        expect(
            phpSortUsing(items, (a, b) => {
                items.length = 0;

                return a - b;
            }),
        ).toEqual([1, 2, 3]);
        expect(phpSortUsing(Object.freeze([2, 1]), () => 1)).toEqual([1, 2]);
    });

    it("gives an empty list and a single item back without a question", () => {
        const never = (): never => {
            throw new Error("asked");
        };

        expect(phpSortUsing([], never)).toEqual([]);
        expect(phpSortUsing(["a"], never)).toEqual(["a"]);
    });
});

describe("phpSortBy", () => {
    it.each([
        ["asort", false],
        ["arsort", true],
    ])("breaks ties by position, as %s() does", (name, descending) => {
        // docs/php-parity/Php/zend-sort.json, "asort-ties", "arsort-ties", "asort-ties-20" and "arsort-ties-20"
        const ties = {
            a: 1,
            b: 0,
            c: "1",
            d: 2,
            e: 1,
            f: "0",
            g: "01",
            h: "2.0",
        };
        const { input, keys } = zendSort.get(`${name}-ties-20`) as Asorted;

        expect(
            phpSortBy(Object.keys(ties), Object.values(ties), descending),
        ).toEqual(zendSort.get(`${name}-ties`));
        expect(phpSortBy(places(input), input, descending)).toEqual(keys);
    });

    const next = mulberry32(201);
    const below = (limit: number): number => Math.floor(next() * limit);
    const pick = <T>(pool: readonly T[]): T => pool[below(pool.length)] as T;
    const word = (): string =>
        Array.from({ length: 2 }, () => pick([..."aAbBzZ é日"])).join("");
    const listOf = (draw: () => unknown): unknown[] =>
        Array.from({ length: 200 }, draw);
    const date = (): Date => new Date(pick([below(50), below(50), NaN]));

    // JS-only: PHP has one sort, where the port takes JavaScript's for a list that it orders alike.
    it.each([
        ["numbers", listOf(() => pick([below(50), below(50) / 4, -below(9)]))],
        ["zeros and infinities", listOf(() => pick([0, -0, 1, 1 / 0, -1 / 0]))],
        ["words", listOf(word)],
        [
            "numeric text",
            listOf(() => pick([`${below(99)}`, "1e1", "x", " 7"])),
        ],
        ["emoji", listOf(() => pick(["😀", "\uFFFD", "\uE000", "a"]) + word())],
        ["NaN", listOf(() => pick([below(50), NaN]))],
        [
            "mixed",
            listOf(() => pick([below(20), word(), `${below(20)}`, null])),
        ],
        ["missing items", [...Array(20), 1, 0]],
        ["dates", listOf(() => new Date(below(50) - 25))],
        ["dates and one without a time", listOf(date)],
        ["dates and numbers", listOf(() => pick([date(), below(50)]))],
        [
            "numbers and numeric text",
            listOf(() => pick([below(20), `${below(20)}.0`, " -1e1 "])),
        ],
        ["integers past 2**53", listOf(() => `900719925474099${below(9)}`)],
        ["past PHP's int range", listOf(() => `1844674407370955${below(4e3)}`)],
        ["text past every number", listOf(() => pick(["1e999", "2e999", 1]))],
        [
            "integers below -(2**53)",
            listOf(() => `-900719925474099${below(9)}`),
        ],
    ])("orders %s as the sort without a shortcut does", (_name, keys) => {
        const before = [...keys];
        const items = places(keys);

        expect(phpSortBy(items, keys)).toEqual(
            phpSortUsing(items, (a, b) => compareValues(keys[a], keys[b])),
        );
        expect(phpSortBy(items, keys, true)).toEqual(
            phpSortUsing(items, (a, b) => -compareValues(keys[a], keys[b])),
        );
        expect(keys).toEqual(before);
        expect(items).toEqual(places(keys));
    });

    // docs/php-parity/Php/spaceship.json, "spaceship on integer strings one apart past 2^53"
    it("tells apart two integers that round to one number", () => {
        const keys = ["9007199254740993", "9007199254740992"];

        expect(phpSortBy([0, 1], keys)).toEqual([1, 0]);
    });

    const lists = [...uncomparable].filter(([, row]) => {
        return Object.hasOwn(row as object, "sort()");
    }) as [string, SortedList][];

    it("knows each recorded list", () => {
        expect(lists).toHaveLength(9);
    });

    // docs/php-parity/Collection/uncomparable-sort.json, "two-arrays" to "emoji-and-FFFD"
    it.each(lists)("orders the list %s as Laravel does", (_label, row) => {
        const { items } = row;
        const keys = places(items);

        expect(phpSortBy(keys, items)).toEqual(row["sort()"]);
        expect(phpSortBy(keys, items, true)).toEqual(row["sortDesc()"]);
        // A sort list swaps the two items where arsort() negates the answer.
        expect(
            phpSortUsing(keys, (a, b) => compareValues(items[b], items[a])),
        ).toEqual(row["sortBy([['k', 'desc']])"]);
        expect(phpUniqueIndexes(items)).toEqual(row["unique()"]);
    });

    it.each(["sortKeys-cycle", "sortKeys-emoji-and-FFFD"])(
        "orders the keys of %s as Laravel does",
        (label) => {
            // docs/php-parity/Collection/uncomparable-sort.json, "sortKeys-cycle" and "sortKeys-emoji-and-FFFD"
            const rows = uncomparable.get(label) as SortedKeys;

            expect(rows.length).toBeGreaterThan(0);

            for (const row of rows) {
                const { keys } = row;

                expect(phpSortBy(keys, keys)).toEqual(row["sortKeys()"]);
                expect(phpSortBy(keys, keys, true)).toEqual(
                    row["sortKeysDesc()"],
                );
            }
        },
    );
});

describe("phpUniqueIndexes", () => {
    it("keeps the first of the values that are equal, whatever their types", () => {
        // docs/php-parity/Php/zend-sort.json, "array_unique-mixed" and "array_unique-numeric-text"
        expect(phpUniqueIndexes([1, "1", 1, true, "a", "A", null, ""])).toEqual(
            zendSort.get("array_unique-mixed"),
        );
        expect(phpUniqueIndexes(["10", "1e1", 10])).toEqual(
            zendSort.get("array_unique-numeric-text"),
        );
    });

    it.each([8, 20])(
        "keeps two equal arrays that the sort of %i leaves apart",
        (size) => {
            // docs/php-parity/Php/zend-sort.json, "array_unique-arrays" and "array_unique-arrays-20"
            const label =
                size === 8 ? "array_unique-arrays" : "array_unique-arrays-20";
            const { input, keys } = zendSort.get(label) as {
                input: unknown[];
                keys: number[];
            };

            expect(input).toHaveLength(size);
            expect(phpUniqueIndexes(input)).toEqual(keys);
        },
    );

    it("finds the same items in a list of numbers or of words", () => {
        // JS-only: the port asks a Set there, where PHP has one way for every list.
        expect(phpUniqueIndexes([3, 1, 3, 0, -0, 1])).toEqual([0, 1, 3]);
        expect(phpUniqueIndexes(["b", "a", "b", "B"])).toEqual([0, 1, 3]);
        expect(phpUniqueIndexes([])).toEqual([]);
        expect(phpUniqueIndexes([undefined])).toEqual([0]);
    });

    it("finds equal numeric text and equal dates by their number", () => {
        // docs/php-parity/Php/spaceship.json, "spaceship on numeric strings spelled differently" and "spaceship on two
        // DateTime objects of the same instant"
        expect(phpUniqueIndexes(["10", "1e1", "9", " 10", "9.0"])).toEqual([
            0, 2,
        ]);
        expect(
            phpUniqueIndexes([new Date(5), new Date(6), new Date(5)]),
        ).toEqual([0, 1]);
        // docs/php-parity/Php/spaceship.json, "spaceship on integer strings one apart past 2^53"
        expect(
            phpUniqueIndexes(["9007199254740993", "9007199254740992"]),
        ).toEqual([0, 1]);
    });

    it("keeps each NaN, which equals nothing", () => {
        // docs/php-parity/Php/spaceship.json, "spaceship on NAN and NAN"
        expect(phpUniqueIndexes([NaN, NaN])).toEqual([0, 1]);
    });

    it("drops one array the second time, whatever it holds", () => {
        // docs/php-parity/Php/array-rank.json, "rank-Closure-and-itself"; PHP has the same rule for one array
        const list = [NaN];

        expect(phpUniqueIndexes([list, list, 1])).toEqual([0, 2]);
        expect(phpUniqueIndexes([[NaN], [NaN]])).toEqual([0, 1]);
    });

    it("never drops an object for a number, nor a number for an object", () => {
        // JS-only: PHP counts the object as 1 and raises a notice, which Laravel throws, so it gives no answer.
        // docs/php-parity/Collection/item-keys.json, "unique-number-and-object" and "handleError-notice"
        for (const object of [new (class Foo {})(), () => 1, new Date(1)]) {
            expect(phpUniqueIndexes([1, object, 1])).toEqual([0, 1]);
            expect(phpUniqueIndexes([object, 1])).toEqual([0, 1]);
            expect(phpUniqueIndexes([1, object])).toEqual([0, 1]);
        }
    });

    it("keeps each function, symbol and object that is not equal to another", () => {
        // docs/php-parity/Php/array-rank.json, "rank-two-Closures" and "rank-Carbon-and-stdClass", and
        // docs/php-parity/Collection/loose-equality.json, "private-field-other-values"; JS-only for symbols
        class Empty {}

        const [first, second] = [() => 1, () => 1];
        const [left, right] = [Symbol("a"), Symbol("a")];
        const [now, never] = [new Date(0), new Date(NaN)];

        expect(phpUniqueIndexes([first, second, first])).toEqual([0, 1]);
        expect(phpUniqueIndexes([left, right, left])).toEqual([0, 1]);
        expect(phpUniqueIndexes([/a/, /b/, /a/])).toEqual([0, 1]);
        expect(phpUniqueIndexes([first, new Empty(), now])).toEqual([0, 1, 2]);
        expect(phpUniqueIndexes([never, new Date(NaN)])).toEqual([0, 1]);
        expect(phpUniqueIndexes([left, 5, "a", [1], left])).toEqual([
            0, 1, 2, 3,
        ]);
    });

    it("drops each repeat of a class and of a symbol", () => {
        // docs/php-parity/Collection/uncomparable-sort.json, "unique-class-names"; JS-only for symbols
        const row = uncomparable.get("unique-class-names") as Repeated;
        const kept = row["unique()"];
        const symbols = ["a", "b", "c", "d"].map(Symbol);
        const classes = [class A {}, class B {}, class C {}, class D {}];

        for (const pool of [classes, symbols]) {
            const items = row.places.map((place) => pool[place]);

            expect(phpUniqueIndexes(items)).toEqual(kept);
            expect(phpUniqueIndexes([5, ...items, "5"])).toEqual([
                0,
                ...kept.map((index) => index + 1),
            ]);
        }
    });

    it("keeps the repeats of a function that the sort leaves apart", () => {
        // docs/php-parity/Collection/uncomparable-sort.json, "unique-closures"
        const row = uncomparable.get("unique-closures") as Repeated;
        const pool = [() => 0, () => 1, () => 2, () => 3];
        const items = row.places.map((place) => pool[place]);

        expect(phpUniqueIndexes(items)).toEqual(row["unique()"]);
    });

    it("leaves the list as it is", () => {
        const values = Object.freeze(["1", 1, "a"]);

        expect(phpUniqueIndexes(values)).toEqual([0, 2]);
    });
});

describe("distinctIndexes", () => {
    // JS-only: PHP has no such function; the answers are those that `===` and `==` give for the same values.
    it.each([true, false])(
        "gives the first index of each number or word, strict: %s",
        (strict) => {
            expect(distinctIndexes([3, 1, 3, 0, -0, Infinity], strict)).toEqual(
                [0, 1, 3, 5],
            );
            expect(distinctIndexes(["b", "a", "b", "B", ""], strict)).toEqual([
                0, 1, 3, 4,
            ]);
            expect(distinctIndexes([], strict)).toEqual([]);
        },
    );

    it("reads numeric text and dates as numbers unless strict", () => {
        // docs/php-parity/Php/spaceship.json, "spaceship on numeric strings spelled differently" and "spaceship on two
        // DateTime objects of the same instant"
        const texts = [10, "10", "1e1", "9"];
        const dates = [new Date(5), new Date(5), new Date(6)];

        expect(distinctIndexes(texts, false)).toEqual([0, 3]);
        expect(distinctIndexes(dates, false)).toEqual([0, 2]);
        expect(distinctIndexes(texts, true)).toBeUndefined();
        expect(distinctIndexes(dates, true)).toBeUndefined();
    });

    // docs/php-parity/Php/spaceship.json, "spaceship on numeric strings spelled differently": == can equate two texts
    // that === tells apart
    it.each<[string, string[]]>([
        ["numeric text", ["a", "10", "1e1", "10"]],
        ["an emoji", ["a", "\u{1F600}", "\uD83D", "a"]],
        [
            "text past 2**53",
            [
                "9007199254740992",
                "9007199254740993",
                "9007199254740992.0",
                "9007199254740992",
            ],
        ],
        [
            "text below -(2**53)",
            [
                "-9007199254740992",
                "-9007199254740993",
                "-9007199254740992.0",
                "-9007199254740992",
            ],
        ],
    ])("tells %s apart only when strict", (_kind, values) => {
        expect(distinctIndexes(values, true)).toEqual(
            places(values).slice(0, -1),
        );
        expect(distinctIndexes(values, false)).toBeUndefined();
    });

    it.each<[string, unknown[]]>([
        ["NAN, which equals nothing", [1, NaN]],
        ["a value of another type", [1, "a"]],
        ["an array", [[1]]],
        ["a date without a time", [new Date(NaN)]],
        ["a date and a number", [new Date(5), 5]],
        ["a missing index", Array(1)],
    ])("gives nothing for %s", (_kind, values) => {
        expect(distinctIndexes(values, false)).toBeUndefined();
        expect(distinctIndexes(values, true)).toBeUndefined();
    });
});

describe("phpSortComparator", () => {
    it("reads a number as PHP casts it to an int", () => {
        // docs/php-parity/Collection/sort.json, "C32-G-sort-comparator-int-cast" and
        // "C32-G-sort-comparator-past-int-range"
        const difference = phpSortComparator((a: number, b: number) => a - b);
        const tenth = phpSortComparator((a: number, b: number) => (a - b) / 10);

        expect(difference(5, 2)).toBe(1);
        expect(difference(2, 5)).toBe(-1);
        expect(tenth(5, 2)).toBe(0);
        expect(phpSortComparator(() => 1e19)(5, 2)).toBe(-1);
        expect(phpSortComparator(() => "1")(5, 2)).toBe(0);
    });

    it("asks again with the two swapped after a false", () => {
        const pairs: [number, number][] = [];
        const isGreater = phpSortComparator((a: number, b: number) => {
            pairs.push([a, b]);

            return a > b;
        });

        // docs/php-parity/Collection/sort.json, "C32-G-sort-bool-comparator"
        expect(isGreater(2, 1)).toBe(1);
        expect(isGreater(1, 2)).toBe(-1);
        expect(isGreater(1, 1)).toBe(0);
        expect(pairs).toEqual([
            [2, 1],
            [1, 2],
            [2, 1],
            [1, 1],
            [1, 1],
        ]);
    });

    it("casts a number past PHP's int range to its low 64 bits, so 1e19 sorts backwards and 2**64 ties", () => {
        // docs/php-parity/Collection/sort.json, "C32-G-sort-comparator-past-int-range"
        expect(
            [3, 1, 2].sort(
                phpSortComparator(
                    (a: number, b: number) => Math.sign(a - b) * 1e19,
                ),
            ),
        ).toEqual([3, 2, 1]);
        expect(
            [3, 1, 2].sort(
                phpSortComparator(
                    (a: number, b: number) => Math.sign(a - b) * 2 ** 64,
                ),
            ),
        ).toEqual([3, 1, 2]);
    });

    it("sorts by a comparator answering a bool, as PHP's usort() falls back for one", () => {
        // docs/php-parity/Collection/sort.json, "C32-G-sort-bool-comparator"
        expect(
            [3, 1, 2].sort(phpSortComparator((a: number, b: number) => a > b)),
        ).toEqual([1, 2, 3]);
        expect(
            [3, 1, 2].sort(phpSortComparator((a: number, b: number) => a < b)),
        ).toEqual([3, 2, 1]);
        expect(
            [5, 3, 9, 1, 7, 2, 8].sort(
                phpSortComparator((a: number, b: number) => a > b),
            ),
        ).toEqual([1, 2, 3, 5, 7, 8, 9]);
        expect([3, 1, 2].sort(phpSortComparator(() => false))).toEqual([
            3, 1, 2,
        ]);
    });

    it("casts a number to an int, so a fraction below 1, NAN or an infinity ties", () => {
        // docs/php-parity/Collection/sort.json, "C32-G-sort-comparator-int-cast"
        expect(
            [3, 1, 2].sort(
                phpSortComparator((a: number, b: number) => (a - b) / 10),
            ),
        ).toEqual([3, 1, 2]);
        expect(
            [3, 1, 2].sort(
                phpSortComparator(
                    (a: number, b: number) => Math.sign(a - b) * Infinity,
                ),
            ),
        ).toEqual([3, 1, 2]);
        expect([3, 1, 2].sort(phpSortComparator(() => NaN))).toEqual([3, 1, 2]);
        // CollectionTest::testSortWithCallback
        expect(
            [5, 3, 1, 2, 4].sort(
                phpSortComparator((a: number, b: number) => a - b),
            ),
        ).toEqual([1, 2, 3, 4, 5]);
    });
});

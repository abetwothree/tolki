import { collect, type Collection } from "@tolki/collection";
import { looseEqual, strictEqual } from "@tolki/utils";
import { describe, expect, it } from "vitest";

import { transcript } from "../../utils/__tests__/transcript.js";

/** What a recorded list gives: the keys each sort leaves, and the item or the error of the last three calls. */
type SortedList = Record<string, unknown> & { items: unknown[] };

type SortedKeys = {
    keys: (number | string)[];
    "sortKeys()": (number | string)[];
    "sortKeysDesc()": (number | string)[];
};

/** What the probe shows of the collection that a method gives. */
type Shown = { all: unknown; values: unknown[]; keys: (number | string)[] };

const recorded = transcript("Collection/uncomparable-sort");
const sorts = transcript("Php/zend-sort");
const lists = [...recorded].filter(([, row]) => {
    return Object.hasOwn(row as object, "sort()");
}) as [string, SortedList][];

/** The keys of a collection, in the order it holds them. */
const keysOf = (collection: { keys(): { all(): unknown } }) => {
    return collection.keys().all();
};

/** The values of a collection, in the order it holds them. */
const valuesOf = (collection: { values(): { all(): unknown } }) => {
    return collection.values().all();
};

/** A collection that keeps the keys of a list, which a list itself renumbers. */
const keyed = <TItem>(items: readonly TItem[]) => {
    return collect(new Map(items.entries()));
};

/** A recorded answer without the warnings that PHP raises beside it, which nothing raises here. */
const answerOf = (value: unknown): unknown => {
    return Object.hasOwn(Object(value), "notices")
        ? (value as { result: unknown }).result
        : value;
};

/** What a recorded call shows of the collection it gives. */
const shownBy = (label: string) => answerOf(recorded.get(label)) as Shown;

describe("a collection of items that PHP puts in no single order", () => {
    // docs/php-parity/Collection/uncomparable-sort.json, "two-arrays" to "emoji-and-FFFD"
    describe.each(lists)("%s", (_label, row) => {
        const { items } = row;
        const itemsAt = (keys: unknown) => {
            return (keys as number[]).map((key) => items[key]);
        };
        const rows = keyed(items.map((k) => ({ k })));

        it("is sorted as Laravel sorts it", () => {
            expect(row).toMatchObject({
                "sort()": keysOf(keyed(items).sort()),
                "sortBy('k')": keysOf(rows.sortBy("k")),
                "sortBy(['k'])": keysOf(rows.sortBy(["k"])),
                "sortBy([['k', 'desc']])": keysOf(rows.sortBy([["k", "desc"]])),
            });
            expect(keysOf(rows.sortBy(({ k }) => k))).toEqual(
                row["sortBy('k')"],
            );
            expect(collect(items).sort().all()).toEqual(itemsAt(row["sort()"]));
        });

        it("is sorted in descending order as Laravel sorts it", () => {
            expect(row).toMatchObject({
                "sortDesc()": keysOf(keyed(items).sortDesc()),
                "sortByDesc('k')": keysOf(rows.sortByDesc("k")),
                "sortByDesc(['k'])": keysOf(rows.sortByDesc(["k"])),
            });
            expect(collect(items).sortDesc().all()).toEqual(
                itemsAt(row["sortDesc()"]),
            );
        });

        it("loses the items that array_unique() drops", () => {
            expect(keysOf(keyed(items).unique())).toEqual(row["unique()"]);
            expect(keysOf(collect(items).duplicates())).toEqual(
                row["duplicates()"],
            );
        });

        it("has the least, the greatest and the middle item that Laravel gives", () => {
            const list = collect(items);
            const median = answerOf(row["median()"]);

            expect(row).toMatchObject({
                "min()": list.min(),
                "max()": list.max(),
            });

            if (Array.isArray(median) && median[0] === "TypeError") {
                expect(() => list.median()).toThrow(new TypeError(median[1]));
            } else {
                expect(list.median()).toEqual(median);
            }
        });
    });

    it("knows each recorded row", () => {
        expect([
            ...lists.map(([label]) => label),
            "objects-of-two-classes",
            "sortKeys-cycle",
            "sortKeys-emoji-and-FFFD",
            "sortBy-callback-writes",
            "sortBy-callback-writes-forget",
            "sortBy-callback-writes-put-index",
            "sortBy-callback-writes-push",
            "sortBy-callback-writes-shift",
            "sortKeys-text-cycle",
            "sort-and-unique-callback-writes",
            "sort-comparator-circle",
            "whereBetween-arrays",
            "whereBetween-mixed",
            "whereBetween-NAN",
            "unique-class-names",
            "unique-closures",
            "unique-callback-changes-kept-item",
            "unique-callback-gives-one-date",
            "unique-callback-changes-kept-date",
            "unique-true-among-text",
            "duplicates-true-among-text",
            "objects-with-own-closure",
            "arrays-with-own-closure",
        ]).toEqual([...recorded.keys()]);
    });
});

describe("two objects of different classes", () => {
    it("are sorted by their fields, where PHP has no order for them", () => {
        class Point {
            constructor(readonly x: number) {}
        }

        class Other {
            constructor(readonly x: number) {}
        }

        const orders = [
            [new Point(1), new Other(2)],
            [new Other(2), new Point(1)],
            [new Point(1), new Other(1)],
            [new Other(1), new Point(1)],
        ];

        // Recorded difference: PHP finds each greater than the other, so its sort always swaps the two.
        // docs/php-parity/Collection/uncomparable-sort.json, "objects-of-two-classes"
        expect(
            Object.values(recorded.get("objects-of-two-classes") as object),
        ).toEqual(orders.map(() => [1, 0]));
        expect(orders.map((items) => keysOf(keyed(items).sort()))).toEqual([
            [0, 1],
            [1, 0],
            [0, 1],
            [0, 1],
        ]);
    });
});

describe("objects that each hold a function of their own", () => {
    class ClosureFirst {
        toggle = () => {};
        n: number;

        constructor(n: number) {
            this.n = n;
        }
    }

    class ClosureLast {
        n: number;
        toggle: () => void;

        constructor(n: number) {
            this.n = n;
            this.toggle = () => {};
        }
    }

    type Make = (n: number) => { n: number };

    it.each<[string, string, Make]>([
        [
            "objects-with-own-closure",
            "closure before n",
            (n) => new ClosureFirst(n),
        ],
        [
            "objects-with-own-closure",
            "closure after n",
            (n) => new ClosureLast(n),
        ],
        [
            "arrays-with-own-closure",
            "closure before n",
            (n) => ({ toggle: () => {}, n }),
        ],
        [
            "arrays-with-own-closure",
            "closure after n",
            (n) => ({ n, toggle: () => {} }),
        ],
    ])("are ordered as Laravel orders them: %s, %s", (row, label, make) => {
        // docs/php-parity/Collection/uncomparable-sort.json, the row that each case names
        const items = [3, 1, 2, 5, 4].map(make);
        const rows = keyed(items.map((o) => ({ o })));

        expect(recorded.get(row)).toHaveProperty([label], {
            "sort()": keysOf(keyed(items).sort()),
            "max()": collect(items).max()?.n,
            "min()": collect(items).min()?.n,
            "where('o', '<', $third)": keysOf(rows.where("o", "<", items[0])),
            "sortBy('n')": keysOf(keyed(items).sortBy("n")),
        });
    });
});

describe("sortKeys", () => {
    // docs/php-parity/Collection/uncomparable-sort.json, the row that each case names
    it.each([
        "sortKeys-cycle",
        "sortKeys-emoji-and-FFFD",
        "sortKeys-text-cycle",
    ])("sorts as ksort() and krsort() do: %s", (label) => {
        const orders = recorded.get(label) as SortedKeys[];

        expect(orders).not.toHaveLength(0);

        for (const row of orders) {
            const collection = collect(
                new Map(row.keys.map((key, index) => [key, index])),
            );

            expect(keysOf(collection.sortKeys())).toEqual(row["sortKeys()"]);
            expect(keysOf(collection.sortKeysDesc())).toEqual(
                row["sortKeysDesc()"],
            );
        }
    });
});

describe("a comparator that puts the items in no single order", () => {
    // docs/php-parity/Collection/uncomparable-sort.json, "sort-comparator-circle"
    const row = recorded.get("sort-comparator-circle") as Record<
        "items" | "sort($circle)" | "keys" | "sortKeysUsing($circle)",
        number[]
    >;

    /** 1 goes after 0, 2 after 1, and 0 after 2. */
    const circle = (a: number, b: number) => {
        return [0, 1, -1][(a - b + 6) % 3] ?? 0;
    };

    it("sorts the items as uasort() does", () => {
        expect(collect(row.items).sort(circle).all()).toEqual(
            row["sort($circle)"],
        );
    });

    it("sorts the keys as uksort() does", () => {
        const items = new Map(row.keys.map((key, index) => [key, index]));

        expect(keysOf(collect(items).sortKeysUsing(circle))).toEqual(
            row["sortKeysUsing($circle)"],
        );
    });
});

describe("sortBy", () => {
    it("reads an item again after its callbacks", () => {
        const collection = collect({ b: 2, a: 1 });
        const sorted = collection.sortBy((value) => {
            collection.put("a", 9);

            return value;
        });
        const row = shownBy("sortBy-callback-writes");

        // docs/php-parity/Collection/uncomparable-sort.json, "sortBy-callback-writes"
        expect(keysOf(sorted)).toEqual(row.keys);
        expect(valuesOf(sorted)).toEqual(row.values);
    });

    it("gives null for an item that a callback removes", () => {
        const collection = collect({ b: 2, a: 1 });
        const sorted = collection.sortBy((value) => {
            collection.forget("b");

            return value;
        });
        const row = shownBy("sortBy-callback-writes-forget");

        // docs/php-parity/Collection/uncomparable-sort.json, "sortBy-callback-writes-forget"
        expect(keysOf(sorted)).toEqual(row.keys);
        expect(valuesOf(sorted)).toEqual(row.values);
    });

    it("gives null for a removed item whose key each object inherits", () => {
        const collection = collect({ toString: 2, a: 1 });
        const sorted = collection.sortBy((value) => {
            collection.forget("toString");

            return value;
        });

        // JS-only: a PHP array inherits no key, so this is "sortBy-callback-writes-forget" under another name.
        expect(keysOf(sorted)).toEqual(["a", "toString"]);
        expect(valuesOf(sorted)).toEqual([1, null]);
    });

    it("reads the items of a list again after its callbacks", () => {
        const written = collect<number | string>([3, 1]);
        const pushed = collect([3, 1]);
        const shifted = collect([3, 1, 2]);
        const byWritten = written.sortBy((value) => {
            written.put(0, "new");

            return value;
        });
        const byPushed = pushed.sortBy((value) => {
            pushed.push(7);

            return value;
        });
        const byShifted = shifted.sortBy((value) => {
            if (shifted.count() === 3) {
                shifted.shift();
            }

            return value;
        });

        // docs/php-parity/Collection/uncomparable-sort.json, "sortBy-callback-writes-put-index",
        // "sortBy-callback-writes-push" and "sortBy-callback-writes-shift"
        expect([byWritten.all(), byPushed.all(), byShifted.all()]).toEqual([
            shownBy("sortBy-callback-writes-put-index").values,
            shownBy("sortBy-callback-writes-push").values,
            shownBy("sortBy-callback-writes-shift").values,
        ]);
    });
});

describe("sortByDesc", () => {
    it("swaps the operands for a list of keys, where it negates the answer for one key", () => {
        const first = { k: { a: 1 } };
        const second = { k: { b: 1 } };
        const rows = collect([first, second]);

        // docs/php-parity/Collection/uncomparable-sort.json, "two-arrays"
        expect(rows.sortByDesc("k").all()).toEqual([first, second]);
        expect(rows.sortByDesc(["k"]).all()).toEqual([second, first]);
    });
});

describe("a callback that writes into the collection", () => {
    // docs/php-parity/Collection/uncomparable-sort.json, "sort-and-unique-callback-writes"
    const row = recorded.get("sort-and-unique-callback-writes") as Record<
        string,
        Shown
    >;
    type Numbers = Collection<number, number, "list">;

    const compareOver = (list: Numbers) => (a: number, b: number) => {
        list.put(2, 9);

        return a - b;
    };
    const identifyOver = (list: Numbers) => (value: number) => {
        list.put(2, 9);

        return value;
    };

    it("changes nothing in what a comparator sorts", () => {
        const sorted = collect([3, 1, 3]);
        const sortedBy = collect([3, 1, 3]);

        expect(sorted.sort(compareOver(sorted)).all()).toEqual(
            row["sort($compare)"]?.values,
        );
        expect(sortedBy.sortBy([compareOver(sortedBy)]).all()).toEqual(
            row["sortBy([$compare])"]?.values,
        );
    });

    it("changes nothing in what unique() reads", () => {
        const loose = collect([3, 1, 3]);
        const strict = collect([3, 1, 3]);

        expect(loose.unique(identifyOver(loose)).all()).toEqual(
            row["unique($identify)"]?.values,
        );
        expect(strict.uniqueStrict(identifyOver(strict)).all()).toEqual(
            row["uniqueStrict($identify)"]?.values,
        );
    });
});

describe("a callback of unique() that changes an item", () => {
    class Point {
        constructor(public x: number) {}
    }

    // docs/php-parity/Collection/uncomparable-sort.json, "unique-callback-changes-kept-item"
    const rows = recorded.get("unique-callback-changes-kept-item") as {
        numbers: number[];
        new: number;
        points: number[];
        dates: number[];
    }[];

    /** The keys that unique() leaves when the callback for the last item changes the first one. */
    const keptOf = <TItem>(items: TItem[], change: (item: TItem) => void) => {
        return keysOf(
            keyed(items).unique((item, key) => {
                if (key === items.length - 1) {
                    change(items[0] as TItem);
                }

                return item;
            }),
        );
    };

    it("undoes no answer that was given before", () => {
        expect(rows).toHaveLength(3);

        for (const { numbers, new: x, points } of rows) {
            const items = numbers.map((number) => new Point(number));

            expect(keptOf(items, (item) => Object.assign(item, { x }))).toEqual(
                points,
            );
        }
    });

    it("never drops a date for the time that another one had", () => {
        const kept = rows.map(({ numbers, new: time }) => {
            return keptOf(
                numbers.map((number) => new Date(number)),
                (date) => date.setTime(time),
            );
        });

        expect(kept.slice(0, 2)).toEqual(
            rows.slice(0, 2).map(({ dates }) => dates),
        );
        // Recorded difference: PHP finds the changed date for another one with its new time, where the port keeps both.
        expect(rows[2]).toMatchObject({ numbers: [1, 2], new: 2, dates: [0] });
        expect(kept[2]).toEqual([0, 1]);
    });

    it("finds one date that it gives for each item", () => {
        const date = new Date();

        // docs/php-parity/Collection/uncomparable-sort.json, "unique-callback-gives-one-date"
        expect(
            collect([1, 2, 1])
                .unique((time) => {
                    date.setTime(time);

                    return date;
                })
                .all(),
        ).toEqual(recorded.get("unique-callback-gives-one-date"));
    });

    it("finds a date again that it has changed since", () => {
        const [a, b] = [new Date(0), new Date(1e9)];
        const rowsOfDates = [{ date: a }, { date: b }, { date: a }];
        const shared = keyed(rowsOfDates).unique(({ date }) => {
            date.setDate(date.getDate() + 1);

            return date;
        });
        const inTurn = keyed([1, 2, 3, 4, 5, 6]).unique((time) => {
            const date = time % 2 === 0 ? b : a;

            date.setTime(time);

            return date;
        });

        // docs/php-parity/Collection/uncomparable-sort.json, "unique-callback-changes-kept-date"
        expect({ shared: keysOf(shared), "in turn": keysOf(inTurn) }).toEqual(
            recorded.get("unique-callback-changes-kept-date"),
        );
    });
});

describe("unique", () => {
    const arrays = ["array_unique-arrays", "array_unique-arrays-20"].map(
        (label) => {
            return sorts.get(label) as { input: unknown[]; keys: number[] };
        },
    );

    it("keeps the first of equal records", () => {
        const first = { a: 1, b: 2 };
        const other = { a: 1, b: 3 };

        // docs/php-parity/Collection/loose-equality.json, "arrays-other-item" and "arrays-other-order"
        expect(
            collect([first, other, { b: 2, a: 1 }])
                .unique()
                .all(),
        ).toEqual([first, other]);
    });

    it("keeps the first of equal numeric text", () => {
        // docs/php-parity/Php/zend-sort.json, "array_unique-numeric-text" and "array_unique-mixed"
        expect(collect(["10", "1e1", 10]).unique().all()).toEqual(["10"]);
        expect(
            keysOf(keyed([1, "1", 1.0, true, "a", "A", null, ""]).unique()),
        ).toEqual(sorts.get("array_unique-mixed"));
    });

    it("keeps the arrays that array_unique() keeps, two equal ones among them", () => {
        // docs/php-parity/Php/zend-sort.json, "array_unique-arrays" and "array_unique-arrays-20"
        for (const { input, keys } of arrays) {
            expect(keysOf(keyed(input).unique())).toEqual(keys);
        }
    });

    it.each<[string, unknown[]]>([
        ["numbers", [3, 1.5, 0, 3, 0, 1.5, Infinity, Infinity]],
        ["words", ["b", "a", "B", "b", "", "a"]],
        ["numbers and NAN", [NaN, 1, NaN, 1]],
        ["numeric text", ["10", "1e1", "a", "10.0", "a"]],
        ["numbers and numeric text", [10, "1e1", "9", 9, " 10", "9.0"]],
        ["dates", [new Date(5), new Date(6), new Date(5)]],
        ["mixed items", [1, "1", "a", 0, null, "", [1], [1], { a: 1 }]],
        ["words and null", ["b", null, "a", "", "b", null, "0", 0]],
        ["dates and null", [new Date(5), null, new Date(5), 5, null]],
        ["arrays", arrays[0]?.input ?? []],
    ])(
        "compares the answers of a key one by one, as in_array() does: %s",
        (_kind, items) => {
            const rows = collect(items.map((k) => ({ k })));

            // JS-only: a Set finds the numbers, words and dates here, and must give what the comparisons give.
            for (const strict of [false, true]) {
                const isEqual = strict ? strictEqual : looseEqual;
                const firsts: unknown[] = [];

                for (const item of items) {
                    if (!firsts.some((first) => isEqual(item, first))) {
                        firsts.push(item);
                    }
                }

                expect(rows.unique("k", strict).pluck("k").all()).toEqual(
                    firsts,
                );
            }
        },
    );
});

describe("unique and duplicates", () => {
    // docs/php-parity/Collection/uncomparable-sort.json, the row that each case names
    it.each<[string, unknown[]]>([
        [
            "unique-class-names",
            [class A {}, class B {}, class C {}, class D {}],
        ],
        ["unique-closures", [() => 0, () => 1, () => 2, () => 3]],
    ])("find the repeats that Laravel finds: %s", (label, pool) => {
        const row = recorded.get(label) as { places: number[] };
        const items = row.places.map((place) => pool[place]);

        expect({
            places: row.places,
            "unique()": keysOf(keyed(items).unique()),
            "duplicates()": keysOf(collect(items).duplicates()),
        }).toEqual(row);
    });
});

describe("true among text", () => {
    it("is found by unique() with a callback, and parts two texts without one", () => {
        const items = ["a", "b", true, "a"];

        // docs/php-parity/Collection/uncomparable-sort.json, "unique-true-among-text"
        expect({
            "unique()": keysOf(keyed(items).unique()),
            "duplicates()": keysOf(collect(items).duplicates()),
            "unique($callback)": keysOf(keyed(items).unique((item) => item)),
        }).toEqual(recorded.get("unique-true-among-text"));
    });

    it("is missed by duplicates() with a key or a callback too", () => {
        const items = ["a", "b", true, "a"];
        const rows = items.map((k) => ({ k }));

        // docs/php-parity/Collection/uncomparable-sort.json, "duplicates-true-among-text"
        expect({
            "duplicates($callback)": collect(items)
                .duplicates((item) => item)
                .all(),
            "duplicates('k')": collect(rows).duplicates("k").all(),
        }).toEqual(recorded.get("duplicates-true-among-text"));
    });
});

describe("whereBetween and whereNotBetween", () => {
    const a1 = { a: 1 };
    const b1 = { b: 1 };

    // docs/php-parity/Collection/uncomparable-sort.json, the row that each case names
    it.each<[string, unknown[], Record<string, [unknown, unknown]>]>([
        [
            "whereBetween-arrays",
            [a1, b1, { a: 3 }, { a: 1, b: 1 }, []],
            {
                "[['a' => 1], ['a' => 2]]": [a1, { a: 2 }],
                "[['a' => 1], ['b' => 1]]": [a1, b1],
            },
        ],
        [
            "whereBetween-mixed",
            [5, 10, "9", "1a", "z", [1], a1],
            { "[6, [1]]": [6, [1]], "['9', 'a']": ["9", "a"] },
        ],
        [
            "whereBetween-NAN",
            [1, NaN, 5, [1]],
            { "[0, 3]": [0, 3], "[NAN, NAN]": [NaN, NaN] },
        ],
    ])("keep the items that Laravel keeps: %s", (label, items, bounds) => {
        const rows = keyed(items.map((k) => ({ k })));

        expect(
            Object.entries(bounds).map(([values, bound]) => ({
                values,
                "whereBetween()": keysOf(rows.whereBetween("k", bound)),
                "whereNotBetween()": keysOf(rows.whereNotBetween("k", bound)),
            })),
        ).toEqual(recorded.get(label));
    });
});

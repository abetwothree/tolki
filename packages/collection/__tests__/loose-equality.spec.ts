import { collect, Collection } from "@tolki/collection";
import { describe, expect, it } from "vitest";

import { listOf } from "../../arr/__tests__/missing-index-rows.js";
import { Hidden, mutes, textRows } from "../../utils/__tests__/text-rows.js";
import { transcript } from "../../utils/__tests__/transcript.js";
import { operatorRows } from "../../utils/__tests__/where-operator-rows.js";
import { call } from "./helpers.js";

/** The keys of a collection, in the order it holds them. */
const keysOf = (collection: { keys(): { all(): unknown } }) => {
    return collection.keys().all();
};

/** What each expression of a recorded row gives here for its two values. */
const answers = (left: unknown, right: unknown): Record<string, unknown> => {
    const row = collect([{ v: left }]);

    return {
        "unique()": keysOf(collect([left, right]).unique()),
        "unique('v')": keysOf(collect([{ v: left }, { v: right }]).unique("v")),
        "duplicates()": keysOf(collect([left, right]).duplicates()),
        "contains($b)": collect([left]).contains(right),
        "search($b)": collect([left]).search(right),
        "where('v', $b)": keysOf(row.where("v", right)),
        "whereIn('v', [$b])": keysOf(row.whereIn("v", [right])),
    };
};

const recorded = transcript("Collection/loose-equality");

/** An object with a __toString() of PHP. */
class Text {
    toString(): string {
        return "1e1";
    }
}

/** An object without a __toString(), as PHP's stdClass. */
class Fields {}

/** An object of another class than Fields, as D4Point of the probes. */
class Point {
    /** @param x - The one field it holds */
    constructor(readonly x: number) {}
}

const users = collect([{ id: 5 }, { id: 2 }]).keyBy("id");

/** A collection of a row that holds itself, which JSON cannot write. */
const ofRing = () => {
    const row: Record<string, unknown> = { id: 1 };

    row["self"] = row;

    return collect([row]);
};

const pairs: Record<string, [left: unknown, right: unknown]> = {
    "dates-same-instant": [new Date(0), new Date(0)],
    "dates-other-instant": [new Date(0), new Date(1000)],
    "arrays-other-item": [
        { a: 1, b: 2 },
        { a: 1, b: 3 },
    ],
    "arrays-other-key": [{ a: 1 }, { b: 1 }],
    "arrays-other-order": [
        { a: 1, b: 2 },
        { b: 2, a: 1 },
    ],
    "arrays-one-key-more": [{ a: 1 }, { a: 1, b: 2 }],
    "date-and-array": [new Date(0), { a: 1 }],
    "date-and-empty-array": [new Date(0), []],
    "date-and-its-text": [new Date(0), "1970-01-01 00:00:00"],
    "arrays-list-and-other-order": [[1, 2], { 1: 2, 0: 1 }],
    "arrays-missing-index-and-null": [listOf({ 1: 1 }), [null, 1]],
    "arrays-missing-index-and-unset": [listOf({ 1: 1 }), listOf({ 1: 1 })],
    "text-object-and-10": [new Text(), "10"],
    "text-object-and-1e1": [new Text(), "1e1"],
    "private-field-equal-values": [new Hidden("1e1"), new Hidden("1e1")],
    "private-field-other-values": [new Hidden("1e1"), new Hidden("1e2")],
    "collections-equal-items": [collect([1]), collect(["1"])],
    "collections-other-order": [
        collect({ a: 1, b: 2 }),
        collect({ b: 2, a: 1 }),
    ],
    "collections-other-order-of-integer-keys": [users, users.sortKeys()],
    "object-and-its-fields": [
        Object.assign(new Fields(), { a: 1, b: 2 }),
        { a: 1, b: 2 },
    ],
};

/** PHP raises a notice in all but where() for these, and Laravel throws it. */
const raised: Record<string, [left: unknown, right: unknown]> = {
    "date-and-5": [new Date(0), 5],
    "date-and-1": [new Date(0), 1],
};

/** The answers of a row but diff()'s, which compares text rather than with ==. */
const laravelAnswers = (label: string) => {
    const { "diff([$b])": _, ...rest } = recorded.get(label) as Record<
        string,
        unknown
    >;

    return rest;
};

/** A number and the text that PHP writes for it, by the name of their row. */
const numberTexts: [label: string, value: number, text: string][] = [
    ["INF-and-its-text", Infinity, "INF"],
    ["1.5e25-and-its-text", 1.5e25, "1.5E+25"],
    ["sum-and-0.3", 0.1 + 0.2, "0.3"],
    ["NAN-and-its-text", NaN, "NAN"],
];

describe("loose equality of two values", () => {
    it("knows each recorded row", () => {
        const others = new Set([
            ...operatorRows.map(([label]) => label),
            ...textRows.map(({ label }) => label),
        ]);

        expect(
            [
                ...Object.keys({ ...pairs, ...raised }),
                "objects-of-two-classes",
                "where-component",
                "where-class-name-and-text-object",
                "diff-collection-of-a-ring-and-5",
                "diff-collection-of-a-ring-and-empty-text",
                "diff-object-whose-text-throws",
                "where-date-text-rows-and-date",
                "whereBetween-date-text-rows-and-dates",
                "where-date-rows-and-date-text",
                "where-date-rows-and-laravel-date-text",
                ...numberTexts.map(([label]) => `diff-${label}`),
                ...others,
            ].toSorted(),
        ).toEqual([...recorded.keys()].toSorted());
    });

    // docs/php-parity/Collection/loose-equality.json, the row of each label in `pairs`
    it.each(Object.entries(pairs))(
        "answers as Laravel for %s",
        (label, [left, right]) => {
            expect(answers(left, right)).toEqual(laravelAnswers(label));
        },
    );

    it.each(Object.entries(raised))(
        "equates a date with no number: %s",
        (label, [left, right]) => {
            // docs/php-parity/Collection/loose-equality.json, "date-and-5" and "date-and-1"
            expect(answers(left, right)["where('v', $b)"]).toEqual(
                laravelAnswers(label)["where('v', $b)"],
            );

            // Recorded difference: the other methods throw in Laravel, where they find two different values here.
            expect(answers(left, right)).toEqual(
                laravelAnswers("dates-other-instant"),
            );
        },
    );

    it("equates two objects of different classes whose fields are equal", () => {
        const fields = Object.assign(new Fields(), { x: 1 });

        // Recorded difference: PHP compares the classes too.
        // docs/php-parity/Collection/loose-equality.json, "objects-of-two-classes"
        expect(laravelAnswers("objects-of-two-classes")).toEqual(
            laravelAnswers("private-field-other-values"),
        );
        expect(answers(new Point(1), fields)).toEqual(
            laravelAnswers("private-field-equal-values"),
        );
    });

    it.each(
        Object.entries(pairs).filter(([label]) => label.startsWith("arrays-")),
    )("answers as Laravel for two Maps: %s", (label, [left, right]) => {
        // JS-only: a Map stands for the same PHP array as a plain object with its pairs.
        const first = new Map(Object.entries(left as object));
        const second = new Map(Object.entries(right as object));

        expect(answers(first, second)).toEqual(laravelAnswers(label));
        expect(answers(first, right)).toEqual(laravelAnswers(label));
        expect(answers(left, second)).toEqual(laravelAnswers(label));
    });

    // docs/php-parity/Collection/loose-equality.json, the row of each label in `operatorRows`
    it.each(operatorRows)(
        "keeps the items Laravel keeps: %s, with %s",
        (label, _, items, value) => {
            // Keyed, as a list numbers the items that are left anew.
            const rows = collect({ ...items.map((k) => ({ k })) });
            const kept = Object.keys(laravelAnswers(label)).map((operator) => {
                const left = call(rows, "where", "k", operator, value);

                return [operator, keysOf(left as typeof rows)];
            });

            expect(Object.fromEntries(kept)).toEqual(laravelAnswers(label));
        },
    );
});

describe("where() of a class, a closure and an object", () => {
    class Gh196Panel {}

    const rows = () => {
        return collect([
            { id: 1, component: Gh196Panel },
            { id: 2, component: null },
            { id: 3, component: () => 1 },
            { id: 4, component: new Gh196Panel() },
        ]);
    };

    const idsOf = (kept: unknown): unknown => {
        return (kept as ReturnType<typeof rows>).pluck("id").values().all();
    };

    const alone = (method: string) => {
        return rows()
            .all()
            .map((row) => call(collect([row]), method, "component", true));
    };

    it("keeps the rows Laravel keeps", () => {
        // docs/php-parity/Collection/loose-equality.json, "where-component"
        const laravel = recorded.get("where-component") as Record<
            string,
            unknown
        >;
        // A class stands for the text of its name in PHP.
        const values: Record<string, unknown> = {
            true: true,
            null: null,
            false: false,
            "5": 5,
            "'z'": "z",
            class: Gh196Panel,
        };
        const answered = Object.keys(laravel).map((cell) => {
            const [operator = "", name = ""] = cell.split(" ");

            switch (cell) {
                case "where(component)":
                    return [cell, idsOf(rows().where("component"))];
                case "every()":
                    return [cell, alone("every")];
                case "contains()":
                    return [cell, alone("contains")];
                case "firstWhere()":
                    return [cell, rows().firstWhere("component", true)?.id];
                case "partition()":
                    return [
                        cell,
                        rows().partition("component", true).all().map(idsOf),
                    ];
                default:
                    return [
                        cell,
                        idsOf(
                            call(
                                rows(),
                                "where",
                                "component",
                                operator,
                                values[name],
                            ),
                        ),
                    ];
            }
        });

        // Recorded difference: PHP orders a class name as a text, below 'z'. This port puts a class after every text.
        expect(Object.fromEntries(answered)).toEqual({
            ...laravel,
            "< 'z'": [2],
            "<= 'z'": [2],
            "> 'z'": [1],
            ">= 'z'": [1],
        });
    });

    it("tells a class from an object with a text", () => {
        // docs/php-parity/Collection/loose-equality.json, "where-class-name-and-text-object"
        const laravel = recorded.get(
            "where-class-name-and-text-object",
        ) as Record<string, number[]>;
        // An instance, as a plain object is an array here.
        const text = new (class {
            toString(): string {
                return "z";
            }
        })();
        const answered = Object.keys(laravel).map((operator) => {
            const kept = call(
                collect([{ k: Gh196Panel }]),
                "where",
                "k",
                operator,
                text,
            );

            return [operator, keysOf(kept as ReturnType<typeof collect>)];
        });

        // Recorded difference: PHP orders the class name below "z", and a class has no name here to order.
        expect(Object.fromEntries(answered)).toEqual({
            ...laravel,
            "<": [],
            "<=": [],
        });
    });
});

describe("two values that no field tells apart", () => {
    // JS-only: PHP compares every property of an object, and has no symbols, so these follow the row of two objects
    // with other private properties: docs/php-parity/Collection/loose-equality.json, "private-field-other-values"
    it.each<[string, unknown, unknown]>([
        ["URLs", new URL("https://a.test"), new URL("https://b.test")],
        ["regular expressions", /a/, /b/],
        ["errors", new Error("a"), new Error("b")],
        ["symbols", Symbol("a"), Symbol("a")],
        ["invalid dates", new Date(NaN), new Date(NaN)],
        ["a date and an object", new Date(0), new Fields()],
    ])("stay two: %s", (_kind, left, right) => {
        expect(answers(left, right)).toEqual(
            laravelAnswers("private-field-other-values"),
        );
        expect(collect([left, right, left]).unique().count()).toBe(2);
        expect(collect([left, right, left]).duplicates().all()).toEqual({
            2: left,
        });
    });

    it("are equal where they are files, which hide what they hold", () => {
        const file = new File(["a"], "a.txt");
        const another = new File(["b"], "b.txt");
        const files = collect([file, another]);

        // JS-only: PHP compares what two objects hold, and a File keeps that out of reach and has no text of its own.
        expect(files.unique().count()).toBe(1);
        expect(collect([file]).contains(another)).toBe(true);
        expect(files.uniqueStrict().count()).toBe(2);
        expect(collect([file]).containsStrict(another)).toBe(false);
        expect(files.unique((item) => item.name).count()).toBe(2);
        // A key path does not read the getter of a File's prototype.
        expect(files.unique("name").count()).toBe(1);
    });

    it("stay two functions, as two Closures do", () => {
        const [left, right] = [() => 1, () => 1];
        const rows = collect([{ v: left }, { v: right }, { v: left }]);

        // docs/php-parity/Php/array-rank.json, "rank-two-Closures"
        expect(collect([left, right, left]).unique().all()).toEqual([
            left,
            right,
        ]);
        expect(collect([left, new Fields()]).unique().count()).toBe(2);
        expect(rows.unique("v").count()).toBe(2);
        expect(rows.whereIn("v", [right]).count()).toBe(1);
        expect(keysOf(collect([left, right, left]).duplicates())).toEqual([2]);
    });

    it("sort without an error where one is a symbol", () => {
        const symbol = Symbol("a");
        const other = Symbol("b");

        // JS-only: PHP has no symbols, so one counts as an object without text, which is above all but an object.
        expect(
            collect([symbol, "a", [1], 5])
                .sort()
                .all(),
        ).toEqual([5, "a", [1], symbol]);
        expect(collect([symbol, other]).sortDesc().count()).toBe(2);
        expect(collect([symbol, 5]).max()).toBe(symbol);
        expect(
            collect([{ k: symbol }, { k: 5 }])
                .where("k", ">", 1)
                .count(),
        ).toBe(1);
    });
});

describe("two collections as items", () => {
    it("are different when their items are", () => {
        // docs/php-parity/Collection/loose-equality.json, "arrays-other-item"
        const list = collect([collect([1]), collect([2])]);

        expect(list.unique().count()).toBe(2);
    });

    it("are equal when they hold one bigint, which has no JSON", () => {
        // JS-only: PHP has no bigint, and the text of a collection is its JSON.
        const list = collect([collect([1n]), collect([1n])]);

        expect(list.unique().count()).toBe(1);
    });
});

describe("two collections with the same integer keys in another order", () => {
    it("are equal when they are of a class that extends Collection", () => {
        // docs/php-parity/Collection/loose-equality.json, "collections-other-order-of-integer-keys"
        class Users extends Collection<unknown, string | number> {}

        const [first, second] = [new Users(users), new Users(users).sortKeys()];

        expect([first, second].map(keysOf)).toEqual([
            [5, 2],
            [2, 5],
        ]);
        expect(answers(first, second)).toEqual(
            laravelAnswers("collections-other-order-of-integer-keys"),
        );
    });

    it("are different when an item differs", () => {
        // docs/php-parity/Collection/loose-equality.json, "arrays-other-item"
        const others = collect([{ id: 5, n: 1 }, { id: 2 }]).keyBy("id");

        expect(answers(users, others.sortKeys())).toEqual(
            laravelAnswers("arrays-other-item"),
        );
    });
});

describe("diff, diffAssoc, intersect and intersectAssoc", () => {
    /** The keys each method leaves of a collection, by the name of its row. */
    const kept = (items: Collection<unknown, number>, other: unknown[]) => ({
        "diff([$b])": keysOf(items.diff(other)),
        "diffAssoc([$b])": keysOf(items.diffAssoc(other)),
        "intersect([$b])": keysOf(items.intersect(other)),
        "intersectAssoc([$b])": keysOf(items.intersectAssoc(other)),
    });

    it("compare no text of a collection that JSON cannot write", () => {
        // docs/php-parity/Collection/loose-equality.json, "diff-collection-of-a-ring-and-5"
        expect(kept(collect<unknown>([ofRing()]), [5])).toEqual(
            recorded.get("diff-collection-of-a-ring-and-5"),
        );

        // Recorded difference: json_encode() gives PHP an empty text there, where JSON throws here.
        // docs/php-parity/Collection/loose-equality.json, "diff-collection-of-a-ring-and-empty-text"
        const row = recorded.get("diff-collection-of-a-ring-and-empty-text");

        expect(row).toMatchObject({ "diff([$b])": [] });
        expect(kept(collect<unknown>([ofRing()]), [""])).toEqual(
            recorded.get("diff-collection-of-a-ring-and-5"),
        );
    });

    // docs/php-parity/Collection/loose-equality.json, the row of each label in `textRows`
    it.each(textRows)(
        "compare the text of two objects: $label",
        ({ left, right, kept }) => {
            const list = collect([left]);
            const record = collect({ a: left });

            expect([
                list.diff([right]).count(),
                list.diffAssoc([right]).count(),
                list.intersect([right]).count(),
                list.intersectAssoc([right]).count(),
            ]).toEqual(kept);
            expect([
                record.diff({ a: right }).count(),
                record.diffAssoc({ a: right }).count(),
                record.intersect({ a: right }).count(),
                record.intersectAssoc({ a: right }).count(),
            ]).toEqual(kept);
        },
    );
});

describe("a number whose text PHP writes in another way", () => {
    it.each(numberTexts)(
        "does not match that text: %s",
        (label, value, text) => {
            const list = collect<unknown>([value]);

            // docs/php-parity/Collection/loose-equality.json, "diff-INF-and-its-text", "diff-1.5e25-and-its-text",
            // "diff-sum-and-0.3", "diff-NAN-and-its-text"
            expect(recorded.get(`diff-${label}`)).toMatchObject({
                "diff([$b])": [],
                "intersect([$b])": [0],
            });
            // Recorded difference: the text of a number here is JavaScript's, so the two do not match.
            expect([
                keysOf(list.diff([text])),
                keysOf(list.intersect([text])),
            ]).toEqual([[0], []]);
        },
    );
});

describe("a date beside a date text", () => {
    const texts = ["2026-01-02", "2025-01-01", "2027-05-05T00:00:00Z"];
    const dates = [
        "2026-01-02T00:00:00Z",
        "2025-01-01T00:00:00Z",
        "2027-05-05T00:00:00Z",
        "2026-01-01T00:00:00Z",
    ];
    const date = new Date("2026-01-01T00:00:00Z");

    /** The keys that where('k', operator, value) leaves of a row of each item, for each operator of a recorded row. */
    const keptBy = (label: string, items: unknown[], value: unknown) => {
        const rows = collect({ ...items.map((k) => ({ k })) });
        const kept = Object.keys(laravelAnswers(label)).map((operator) => {
            const left = call(rows, "where", "k", operator, value);

            return [operator, keysOf(left as typeof rows)];
        });

        return Object.fromEntries(kept);
    };

    it("sorts a date as the text that JavaScript gives it, beside a date text", () => {
        // docs/php-parity/Collection/loose-equality.json, "where-date-text-rows-and-date"
        expect(laravelAnswers("where-date-text-rows-and-date")).toMatchObject({
            "<": [1],
            ">": [0, 2],
        });
        // Recorded difference: Laravel compares the text of a Carbon date, which starts with the year.
        expect(keptBy("where-date-text-rows-and-date", texts, date)).toEqual({
            "=": [],
            "!=": [0, 1, 2],
            "<": [0, 1, 2],
            ">": [],
            "<=": [0, 1, 2],
            ">=": [],
            "<=>": [0, 1, 2],
        });
    });

    it("finds no date text between two dates", () => {
        const rows = collect({ ...texts.map((k) => ({ k })) });
        const range = [
            new Date("2025-06-01T00:00:00Z"),
            new Date("2026-06-01T00:00:00Z"),
        ];

        // docs/php-parity/Collection/loose-equality.json, "whereBetween-date-text-rows-and-dates"
        expect(recorded.get("whereBetween-date-text-rows-and-dates")).toEqual({
            whereBetween: [0],
            whereNotBetween: [1, 2],
        });
        // Recorded difference: Laravel compares the text of a Carbon date, which starts with the year.
        expect(keysOf(rows.whereBetween("k", range))).toEqual([]);
        expect(keysOf(rows.whereNotBetween("k", range))).toEqual([0, 1, 2]);
    });

    it.each([
        ["where-date-rows-and-date-text", "2026-01-01"],
        ["where-date-rows-and-laravel-date-text", "2026-01-01 00:00:00"],
    ])("puts every date after a date text: %s", (label, text) => {
        const items = dates.map((iso) => new Date(iso));

        // docs/php-parity/Collection/loose-equality.json, "where-date-rows-and-date-text",
        // "where-date-rows-and-laravel-date-text"
        expect(laravelAnswers(label)["<"]).toEqual([1]);
        // Recorded difference: Laravel compares the text of a Carbon date, so its own text equals it.
        expect(keptBy(label, items, text)).toEqual({
            "=": [],
            "!=": [0, 1, 2, 3],
            "<": [],
            ">": [0, 1, 2, 3],
            "<=": [],
            ">=": [0, 1, 2, 3],
            "<=>": [0, 1, 2, 3],
        });
    });

    it("finds the rows Laravel finds when a filter compares two dates", () => {
        const rows = collect({ ...texts.map((k) => ({ k })) });

        // docs/php-parity/Collection/loose-equality.json, "where-date-text-rows-and-date"
        expect(keysOf(rows.filter(({ k }) => new Date(k) > date))).toEqual(
            laravelAnswers("where-date-text-rows-and-date")[">"],
        );
    });
});

describe("an item that cannot give its text", () => {
    // JS-only: Laravel passes on the exception of a __toString(), and PHP has no bigint and no proxy.
    // docs/php-parity/Collection/loose-equality.json, "diff-object-whose-text-throws"
    it.each<[string, () => object]>([
        ...mutes,
        ["a collection of a bigint", () => collect([1n])],
        ["a collection of a row that holds itself", ofRing],
    ])("matches itself only: %s", (_kind, make) => {
        const [item, another] = [make(), make()];
        const isSame = (a: unknown, b: unknown) => a === b;
        const counts = (items: object, other: unknown) => {
            return [
                "diff",
                "diffAssoc",
                "diffAssocUsing",
                "intersect",
                "intersectAssoc",
                "intersectAssocUsing",
            ].map((method) => {
                return (
                    call(items, method, other, isSame) as Collection
                ).count();
            });
        };

        expect(counts(collect([item]), [item])).toEqual([0, 0, 0, 1, 1, 1]);
        expect(counts(collect([item]), [another])).toEqual([1, 1, 1, 0, 0, 0]);
        expect(counts(collect({ a: item }), { a: item })).toEqual([
            0, 0, 0, 1, 1, 1,
        ]);
        expect(counts(collect({ a: item }), { a: another })).toEqual([
            1, 1, 1, 0, 0, 0,
        ]);
    });
});

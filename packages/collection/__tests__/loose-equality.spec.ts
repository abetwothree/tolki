import { collect } from "@tolki/collection";
import { describe, expect, it } from "vitest";

import { transcript } from "../../utils/__tests__/transcript.js";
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
    "text-object-and-10": [new Text(), "10"],
    "text-object-and-1e1": [new Text(), "1e1"],
};

/** The values whose rows hold the keys that each operator of where() leaves. */
const operands: Record<string, unknown> = {
    "where-operators-array": { a: 1 },
    "where-operators-5": 5,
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

describe("loose equality of two values", () => {
    it("knows each recorded row", () => {
        expect(
            Object.keys({ ...pairs, ...raised, ...operands }).toSorted(),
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

    // docs/php-parity/Collection/loose-equality.json, the row of each label in `operands`
    it.each(Object.entries(operands))(
        "keeps the items Laravel keeps for each operator of where(): %s",
        (label, value) => {
            const scalars = [5, "x", null, () => 1];
            // JS-only: a Map and a Set stand for the same arrays as the plain object and the lists.
            const spellings = [
                [{ a: 1 }, [1, 2], [], ...scalars],
                [new Map([["a", 1]]), new Set([1, 2]), new Map(), ...scalars],
            ];

            for (const items of spellings) {
                // Keyed, as a list numbers the items that are left anew.
                const rows = collect({ ...items.map((k) => ({ k })) });
                const kept = Object.keys(laravelAnswers(label)).map(
                    (operator) => [
                        operator,
                        keysOf(
                            call(
                                rows,
                                "where",
                                "k",
                                operator,
                                value,
                            ) as typeof rows,
                        ),
                    ],
                );

                expect(Object.fromEntries(kept)).toEqual(laravelAnswers(label));
            }
        },
    );
});

import { collect, type Collection } from "@tolki/collection";
import { setDateTimezone } from "@tolki/utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
    carbon,
    dateZones,
    refusedKeys,
} from "../../utils/__tests__/date-rows.js";
import { transcript } from "../../utils/__tests__/transcript.js";
import { call } from "./helpers.js";

const recorded = transcript("Collection/date-as-text");
const text = "2026-01-01 00:00:00";
const row = { d: carbon, v: 1 };
const keyError = new TypeError(
    "array_key_exists(): Argument #1 ($key) must be a valid array offset type",
);

/** The array of the probes, which holds a value under the text of the date. */
const held = () => collect({ [text]: 1, x: 2 });

/** The date of the probes, some milliseconds later. */
const after = (milliseconds: number) => {
    return new Date(carbon.getTime() + milliseconds);
};

/** The items and the keys of a returned collection, in its order. */
const entriesOf = (result: unknown) => {
    const collection = result as Collection<unknown>;

    return [collection.keys().all(), collection.values().all()];
};

beforeEach(() => setDateTimezone("UTC"));
afterEach(() => setDateTimezone(null));

describe("collect", () => {
    it("has no items for a date", () => {
        // docs/php-parity/Collection/date-as-text.json, "collect-date-utc"
        // JS-only: Laravel collects the JSON of a Carbon, a text; a date here is no array, so it has no items.
        expect(entriesOf(collect(carbon))).toEqual([[], []]);
    });
});

describe("only", () => {
    it("keeps nothing for a date", () => {
        // docs/php-parity/Collection/date-as-text.json, "only-utc"
        expect(entriesOf(call(held(), "only", [carbon]))).toEqual([[], []]);
    });
});

describe("except", () => {
    it("throws for a date", () => {
        // docs/php-parity/Collection/date-as-text.json, "except-utc"
        expect(() => call(held(), "except", [carbon])).toThrow(keyError);
    });
});

describe("put", () => {
    it("throws for a date as the key", () => {
        // docs/php-parity/Collection/date-as-text.json, "put-utc"
        expect(() => call(collect({}), "put", carbon, 1)).toThrow(
            new TypeError("Cannot access offset of type Date on array"),
        );
    });
});

describe("get", () => {
    it("throws for a date as the key", () => {
        // docs/php-parity/Collection/date-as-text.json, "get-date-key"
        expect(() => call(held(), "get", carbon)).toThrow(keyError);
    });
});

describe("pull", () => {
    it("throws for a date as the key", () => {
        // docs/php-parity/Collection/date-as-text.json, "pull-utc"
        expect(() => call(held(), "pull", carbon)).toThrow(keyError);
    });
});

describe("prepend", () => {
    /** Keys that a record would sort, so the collection keeps their order itself. */
    const outOfOrder = () => {
        return collect(
            new Map([
                [2, "c"],
                [0, "a"],
            ]),
        );
    };

    it.each(refusedKeys)("throws for $kind as the key", ({ key, error }) => {
        // docs/php-parity/Collection/date-as-text.json, "prepend-date-key-utc"
        // docs/php-parity/Arr/date-as-text.json, "prepend-date-key-utc", "prepend-stringable-key",
        // "prepend-object-key", "prepend-array-key", "prepend-closure-key"
        for (const make of [() => collect([1, 2]), held, outOfOrder]) {
            const collection = make();

            expect(() => call(collection, "prepend", 9, key)).toThrow(error);
            expect(entriesOf(collection)).toEqual(entriesOf(make()));
        }
    });
});

describe("forget", () => {
    it("leaves the item under the text of a date", () => {
        // docs/php-parity/Collection/date-as-text.json, "forget-utc"
        expect(entriesOf(call(held(), "forget", carbon))).toEqual([
            [text, "x"],
            [1, 2],
        ]);
    });

    it("leaves the item under the ISO text of a date", () => {
        const iso = "2026-01-01T00:00:00.000000Z";
        const items = collect({ [text]: 1, [iso]: 2, x: 3 });

        // docs/php-parity/Collection/date-as-text.json, "forget-iso-text-key-utc"
        // JS-only: Laravel removes the item, as it takes the JSON of a Carbon for the key.
        expect(entriesOf(call(items, "forget", carbon))).toEqual([
            [text, iso, "x"],
            [1, 2, 3],
        ]);
    });

    it("throws for a date in a list of keys", () => {
        // docs/php-parity/Collection/date-as-text.json, "forget-list-utc"
        expect(() => call(held(), "forget", [carbon])).toThrow(
            new TypeError("Cannot unset offset of type Date on array"),
        );
    });
});

describe("has", () => {
    it("throws for a date as the key", () => {
        // docs/php-parity/Collection/date-as-text.json, "has-utc"
        expect(() => call(held(), "has", carbon)).toThrow(keyError);
    });
});

describe("pluck", () => {
    it("files a value under the text of a date", () => {
        // docs/php-parity/Collection/date-as-text.json, "pluck-key-utc"
        expect(entriesOf(collect([row]).pluck("v", "d"))).toEqual([
            [text],
            [1],
        ]);
    });
});

describe("a Map in an item, with a date as a key", () => {
    it("is read under the text of the date", () => {
        // JS-only: no PHP array holds a date as its key.
        const items = collect([{ m: new Map([[carbon, 1]]) }]);

        expect(items.pluck(`m.${text}`).all()).toEqual([1]);
        expect(items.where(`m.${text}`, 1).count()).toBe(1);
    });
});

describe("countBy", () => {
    it("throws for a date to count by", () => {
        const error = new TypeError(
            "Cannot access offset of type Date in isset or empty",
        );

        // docs/php-parity/Collection/date-as-text.json, "countBy-key-utc" and "countBy-utc"
        expect(() => collect([row]).countBy("d")).toThrow(error);
        expect(() => collect([carbon]).countBy()).toThrow(error);
    });
});

describe("mode", () => {
    it("throws for a date", () => {
        // docs/php-parity/Collection/date-as-text.json, "mode-utc"
        expect(() => collect([carbon, carbon]).mode()).toThrow(
            new TypeError(
                "Cannot access offset of type Date in isset or empty",
            ),
        );
    });
});

describe("groupBy", () => {
    it.each(dateZones)(
        "groups by the text a date has in $timezone",
        ({ timezone, text }) => {
            setDateTimezone(timezone);

            // docs/php-parity/Collection/date-as-text.json, "groupBy-utc" and "groupBy-new-york"
            const groups = collect([row]).groupBy("d");

            expect(groups.keys().all()).toEqual([text]);
            expect(groups.get(text)?.all()).toEqual([row]);
        },
    );

    it("groups by the text of the date a callback gives", () => {
        // docs/php-parity/Collection/date-as-text.json, "groupBy-callback-utc"
        const groups = collect([row]).groupBy((item) => item.d);

        expect(groups.keys().all()).toEqual([text]);
        expect(groups.get(text)?.all()).toEqual([row]);
    });

    it("puts two dates of one second in one group", () => {
        // docs/php-parity/Collection/date-as-text.json, "groupBy-other-milliseconds-utc"
        const rows = [
            { id: 1, at: after(100) },
            { id: 2, at: after(200) },
        ];
        const groups = collect(rows).groupBy("at");

        expect(groups.keys().all()).toEqual([text]);
        expect(groups.get(text)?.all()).toEqual(rows);
    });

    it("keeps the keys of the items under the text of a date", () => {
        // docs/php-parity/Collection/date-as-text.json, "groupBy-preserveKeys-utc"
        const rows = { a: { d: carbon }, b: { d: carbon } };
        const groups = collect(rows).groupBy("d", true);

        expect(groups.keys().all()).toEqual([text]);
        expect(entriesOf(groups.get(text))).toEqual([
            ["a", "b"],
            [rows.a, rows.b],
        ]);
    });
});

describe("keyBy", () => {
    it.each(dateZones)(
        "files an item under the text its date has in $timezone",
        ({ timezone, text }) => {
            setDateTimezone(timezone);

            // docs/php-parity/Collection/date-as-text.json, "keyBy-utc" and "keyBy-new-york"
            expect(entriesOf(collect([row]).keyBy("d"))).toEqual([
                [text],
                [row],
            ]);
        },
    );

    it("keeps the last of two items whose dates share a text", () => {
        // docs/php-parity/Collection/date-as-text.json, "keyBy-shared-text-utc"
        const last = { id: 2, at: after(200) };

        expect(
            entriesOf(collect([{ id: 1, at: after(100) }, last]).keyBy("at")),
        ).toEqual([[text], [last]]);
    });
});

describe("mapToDictionary", () => {
    it("keeps a date as a value", () => {
        // docs/php-parity/Collection/date-as-text.json, "mapToDictionary-utc"
        const dictionary = collect([1]).mapToDictionary(() => ({ a: carbon }));

        expect(dictionary.all()).toEqual({ a: [carbon] });
    });
});

describe("flip", () => {
    it("skips a date", () => {
        // docs/php-parity/Collection/date-as-text.json, "flip-utc"
        expect(entriesOf(collect([carbon]).flip())).toEqual([[], []]);
    });
});

describe("combine", () => {
    it("files a value under the text of a date", () => {
        // docs/php-parity/Collection/date-as-text.json, "combine-utc"
        expect(entriesOf(call(collect([carbon]), "combine", [1]))).toEqual([
            [text],
            [1],
        ]);
    });
});

describe("toJson", () => {
    it("writes a date as an ISO text, whatever the zone", () => {
        // docs/php-parity/Collection/date-as-text.json, "toJson-utc" and "toJson-new-york"
        // JS-only: a Date has milliseconds, where Laravel writes six digits after the second.
        for (const { timezone } of dateZones) {
            setDateTimezone(timezone);

            expect(collect({ d: carbon }).toJson()).toBe(
                '{"d":"2026-01-01T00:00:00.000Z"}',
            );
        }
    });
});

describe("implode", () => {
    it("gives nothing for dates without a key, as it takes them for rows", () => {
        // docs/php-parity/Collection/date-as-text.json, "implode-date-first-utc"
        expect(collect([carbon, carbon]).implode(",")).toBe("");
    });

    it("writes a date after a text", () => {
        // docs/php-parity/Collection/date-as-text.json, "implode-text-first-utc"
        expect(collect(["a", carbon]).implode(",")).toBe(`a,${text}`);
    });

    it("writes the dates under a key", () => {
        // docs/php-parity/Collection/date-as-text.json, "implode-key-utc" and "implode-key-two-rows-utc"
        expect(collect([row]).implode("d", ",")).toBe(text);
        expect(
            collect([{ at: carbon }, { at: carbon }]).implode("at", ", "),
        ).toBe(`${text}, ${text}`);
    });

    it("writes the date a callback gives", () => {
        // docs/php-parity/Collection/date-as-text.json, "implode-callback-utc"
        expect(collect([row]).implode((item) => item.d, ",")).toBe(text);
    });

    it("glues with the text of a date", () => {
        // docs/php-parity/Collection/date-as-text.json, "implode-glue"
        expect(call(collect(["a", "b"]), "implode", carbon)).toBe(`a${text}b`);
        expect(
            call(collect([{ v: "a" }, { v: "b" }]), "implode", "v", carbon),
        ).toBe(`a${text}b`);
        expect(
            call(
                collect(["a", "b"]),
                "implode",
                (item: string) => item,
                carbon,
            ),
        ).toBe(`a${text}b`);
    });
});

describe("join", () => {
    it("gives nothing for dates, as implode() takes them for rows", () => {
        // docs/php-parity/Collection/date-as-text.json, "join-date-first-utc"
        expect(collect([carbon, carbon]).join(", ")).toBe("");
    });

    it("writes a date after a text", () => {
        // docs/php-parity/Collection/date-as-text.json, "join-text-first-utc"
        expect(collect(["a", carbon]).join(", ")).toBe(`a, ${text}`);
    });

    it("writes a date after the final glue", () => {
        // docs/php-parity/Collection/date-as-text.json, "join-final-glue-utc" and "join-final-glue-date-first-utc"
        expect(collect(["a", carbon]).join(", ", " and ")).toBe(
            `a and ${text}`,
        );
        expect(collect([carbon, carbon]).join(", ", " and ")).toBe(
            ` and ${text}`,
        );
    });

    it("hands back a lone date as it is", () => {
        // docs/php-parity/Collection/date-as-text.json, "join-final-glue-one-item-utc"
        expect(collect([carbon]).join(", ", " and ")).toBe(carbon);
    });

    it("glues with the text of a date", () => {
        // docs/php-parity/Collection/date-as-text.json, "join-glue"
        const items = collect(["a", "b", "c"]);

        expect(call(items, "join", carbon)).toBe(`a${text}b${text}c`);
        expect(call(items, "join", ", ", carbon)).toBe(`a, b${text}c`);
        expect(call(items, "join", carbon, carbon)).toBe(`a${text}b${text}c`);
    });
});

describe("sum", () => {
    it("throws for a date", () => {
        // docs/php-parity/Collection/date-as-text.json, "sum-utc"
        expect(() => call(collect([carbon]), "sum")).toThrow(
            new TypeError("Unsupported operand types: int + Date"),
        );
    });
});

describe("max", () => {
    it("compares a date with a text by its text", () => {
        // docs/php-parity/Collection/date-as-text.json, "max-utc"
        expect(collect([carbon, "2027"]).max()).toBe("2027");
    });
});

describe("min", () => {
    it("compares a date with a text by its text", () => {
        // docs/php-parity/Collection/date-as-text.json, "min-utc"
        expect(collect([carbon, "2027"]).min()).toBe(carbon);
    });
});

describe("search", () => {
    it("finds the text of a date", () => {
        // docs/php-parity/Collection/date-as-text.json, "search-utc"
        expect(call(collect([text]), "search", carbon)).toBe(0);
    });
});

describe("contains", () => {
    it("finds a date by its text, and not by null", () => {
        // docs/php-parity/Collection/date-as-text.json, "contains-utc" and "contains-null-utc"
        expect(call(collect([carbon]), "contains", text)).toBe(true);
        expect(call(collect([carbon]), "contains", null)).toBe(false);
    });
});

describe("intersect", () => {
    it("keeps the text of a date", () => {
        // docs/php-parity/Collection/date-as-text.json, "intersect-utc"
        expect(entriesOf(collect([text]).intersect([carbon]))).toEqual([
            [0],
            [text],
        ]);
    });
});

describe("diff", () => {
    it("drops the text of a date", () => {
        // docs/php-parity/Collection/date-as-text.json, "diff-utc"
        expect(entriesOf(collect([text]).diff([carbon]))).toEqual([[], []]);
    });
});

describe("sortBy", () => {
    it("takes a date and its text as equal", () => {
        // docs/php-parity/Collection/date-as-text.json, "sortBy-date-and-its-text-utc"
        const rows = [{ d: text }, { d: carbon }];

        expect(collect(rows).sortBy("d").values().all()).toEqual(rows);
    });

    it("sorts a date among texts by its text", () => {
        // docs/php-parity/Collection/date-as-text.json, "sortBy-mixed-utc"
        const rows = [
            { at: "2026-01-01 00:00:01" },
            { at: carbon },
            { at: "2025-12-31 23:59:59" },
            { at: text },
        ];

        expect(collect(rows).sortBy("at").values().all()).toEqual([
            rows[2],
            rows[1],
            rows[3],
            rows[0],
        ]);
    });
});

describe("whereIn", () => {
    it("finds the text of a date", () => {
        // docs/php-parity/Collection/date-as-text.json, "whereIn-utc"
        const rows = collect([{ d: text }]);

        expect(call(rows, "whereIn", "d", [carbon])).toEqual(rows);
    });
});

describe("whereInStrict", () => {
    it("does not find the text of a date", () => {
        // docs/php-parity/Collection/date-as-text.json, "whereInStrict-utc"
        const found = call(collect([{ d: text }]), "whereInStrict", "d", [
            carbon,
        ]);

        expect(entriesOf(found)).toEqual([[], []]);
    });
});

describe("duplicates", () => {
    it("finds a date beside its text", () => {
        // docs/php-parity/Collection/date-as-text.json, "duplicates-text-then-date-utc" and
        // "duplicates-date-then-text-utc"
        expect(entriesOf(collect([text, carbon]).duplicates())).toEqual([
            [1],
            [carbon],
        ]);
        expect(entriesOf(collect([carbon, text]).duplicates())).toEqual([
            [1],
            [text],
        ]);
    });

    it("finds a date of the same time", () => {
        // docs/php-parity/Collection/date-as-text.json, "duplicates-other-zone-utc"
        const same = after(0);

        expect(entriesOf(collect([carbon, same]).duplicates())).toEqual([
            [1],
            [same],
        ]);
    });
});

describe("unique", () => {
    it("keeps a date and drops its text", () => {
        // docs/php-parity/Collection/date-as-text.json, "unique-text-utc"
        expect(entriesOf(collect([carbon, text]).unique())).toEqual([
            [0],
            [carbon],
        ]);
    });

    it("drops a date of the same time", () => {
        // docs/php-parity/Collection/date-as-text.json, "unique-other-zone-utc"
        expect(entriesOf(collect([carbon, after(0)]).unique())).toEqual([
            [0],
            [carbon],
        ]);
    });
});

/** The texts of the probes, by the end of the labels of their rows. */
const lists = {
    "datetime-texts": [
        "2025-12-31 19:00:00",
        "2025-12-31 23:59:59",
        "2026-01-01 00:00:00",
        "2026-01-01 00:00:01",
    ],
    "date-texts": ["2025-12-31", "2026-01-01", "2026-01-02"],
    "iso-texts": [
        "2025-12-31T09:00:00.000000Z",
        "2025-12-31T23:59:59.000000Z",
        "2026-01-01T00:00:00.000000Z",
        "2026-01-01T09:00:00.000000Z",
        "2026-01-02T00:00:00.000000Z",
    ],
};

/** Each list of texts in each zone, with the end of the labels of its rows. */
const textLists = dateZones.flatMap(({ timezone, suffix, text }) => {
    return Object.entries(lists).map(([kind, texts]) => {
        return { timezone, texts, text, end: `${kind}-${suffix}` };
    });
});

/** The texts under "at" that a filter leaves. */
const left = (rows: unknown) => {
    return (rows as Collection<{ at: string }>).pluck("at").values().all();
};

describe("where", () => {
    // docs/php-parity/Collection/date-as-text.json, "where-equal-datetime-texts-utc" and its siblings
    it.each(textLists)(
        "compares texts with the text of a date: $end",
        ({ timezone, texts, end }) => {
            setDateTimezone(timezone);

            const rows = collect(texts.map((at) => ({ at })));

            for (const [name, operator] of [
                ["equal", "="],
                ["not-equal", "!="],
                ["less", "<"],
                ["greater", ">"],
                ["less-or-equal", "<="],
                ["greater-or-equal", ">="],
                ["identical", "==="],
                ["not-identical", "!=="],
            ]) {
                expect(
                    left(call(rows, "where", "at", operator, carbon)),
                ).toEqual(recorded.get(`where-${name}-${end}`));
            }
        },
    );
});

describe("whereBetween and whereNotBetween", () => {
    // docs/php-parity/Collection/date-as-text.json, "whereBetween-datetime-texts-utc" and its siblings
    it.each(textLists)(
        "compare texts with the texts of two dates: $end",
        ({ timezone, texts, end }) => {
            setDateTimezone(timezone);

            const rows = collect(texts.map((at) => ({ at })));
            const day = [carbon, after(86_400_000)];

            for (const method of ["whereBetween", "whereNotBetween"]) {
                expect(left(call(rows, method, "at", day))).toEqual(
                    recorded.get(`${method}-${end}`),
                );
            }
        },
    );
});

describe("sort", () => {
    // docs/php-parity/Collection/date-as-text.json, "sort-datetime-texts-utc" and its siblings
    it.each(textLists)(
        "sorts a date among texts by its text: $end",
        ({ timezone, texts, text, end }) => {
            setDateTimezone(timezone);

            const sorted = collect([carbon, ...texts.toReversed()]).sort();

            expect(
                sorted
                    .values()
                    .all()
                    .map((item) => {
                        return item === carbon ? `Carbon(${text})` : item;
                    }),
            ).toEqual(recorded.get(`sort-${end}`));
        },
    );
});

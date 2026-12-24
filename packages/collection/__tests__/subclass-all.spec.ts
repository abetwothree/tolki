import { collect, Collection } from "@tolki/collection";
import { describe, expect, it, vi } from "vitest";

import { call } from "./helpers.js";

type Key = string | number;

/** A user whose secret is no part of what all() shows. */
class PublicUser extends Collection<unknown, Key> {
    override all() {
        const shown = { ...super.all() } as Record<Key, unknown>;
        delete shown["secret"];

        return shown;
    }
}

/** A list that shows only its first two items. */
class FirstTwo extends Collection<unknown, number, "list"> {
    override all() {
        return super.all().slice(0, 2);
    }
}

/** A user whose all() gives a Map, with its items in an order no plain object keeps. */
class MappedUser extends Collection<unknown, Key> {
    override all(): never {
        return new Map<Key, unknown>([
            [2, "c"],
            ["id", 1],
            ["0", "a"],
        ]) as never;
    }
}

const user = () => new PublicUser({ id: 1, secret: "x" });
const three = () => new FirstTwo([1, 2, 3]);

/** The keys "id" and "b", of which the collection shows the first. */
const keys = () => new PublicUser({ 0: "id", secret: "b" });

/** What `{ a: 0 }` holds once the user above is added to it. */
const added = [
    ["a", 0],
    ["id", 1],
];

/** The PHP array `[2 => 'c', 'secret' => 'x', 0 => 'a', 1 => 'b']`, which shows three of its items. */
const unordered = () =>
    new PublicUser(
        new Map<Key, unknown>([
            [2, "c"],
            ["secret", "x"],
            [0, "a"],
            [1, "b"],
        ]),
    );

/** The entries a collection holds, read by a loop, as a subclass's all() hides some from keys() and values() too. */
const stored = (collection: unknown): Array<[key: unknown, value: unknown]> => {
    const entries: Array<[unknown, unknown]> = [];

    (collection as Collection<unknown, Key>).each((value, key) => {
        entries.push([key, value]);
    });

    return entries;
};

/** The arguments of each call that a method makes to its callback, which gives back its first one. */
const callsOf = (run: (callback: (value: unknown) => unknown) => unknown) => {
    const callback = vi.fn((value: unknown): unknown => value);
    run(callback);

    return callback.mock.calls;
};

describe("a subclass's own all()", () => {
    // docs/php-parity/Collection/subclass-all.json, each row under the label it starts with
    it.each<[label: string, run: () => unknown, result: unknown]>([
        ["toJson", () => user().toJson(), '{"id":1}'],
        ["toPrettyJson", () => user().toPrettyJson(), '{\n    "id": 1\n}'],
        ["jsonSerialize", () => user().jsonSerialize(), { id: 1 }],
        ["__toString", () => String(user()), '{"id":1}'],
        ["json_encode", () => JSON.stringify(user()), '{"id":1}'],
        ["toArray", () => user().toArray(), { id: 1 }],
        ["unwrap", () => Collection.unwrap(user()), { id: 1 }],
        ["toJson-item", () => collect([user()]).toJson(), '[{"id":1}]'],
        [
            "toJson-nested",
            () => collect([{ user: user() }]).toJson(),
            '[{"user":{"id":1}}]',
        ],
        ["toArray-item", () => collect([user()]).toArray(), [{ id: 1 }]],
        ["mode-first-two", () => three().mode(), [1, 2]],
        ["implode-callback", () => three().implode((v) => v, ","), "1,2"],
        [
            "implode-field",
            () =>
                new FirstTwo([{ v: 1 }, { v: 2 }, { v: 3 }]).implode("v", ","),
            "1,2",
        ],
    ])("is what %s gives out", (_, run, result) => {
        expect(run()).toStrictEqual(result);
    });

    // docs/php-parity/Collection/subclass-all.json, each row under the label it starts with
    it.each<[label: string, run: () => unknown, entries: unknown]>([
        ["dot-subclass", () => user().dot(), [["id", 1]]],
        [
            "undot",
            () => new PublicUser({ "a.b": 1, secret: "x" }).undot(),
            [["a", { b: 1 }]],
        ],
        ["combine", () => user().combine(["v"]), [[1, "v"]]],
        ["collect", () => user().collect(), [["id", 1]]],
        ["toBase", () => user().toBase(), [["id", 1]]],
        ["make", () => Collection.make(user()), [["id", 1]]],
        ["transform", () => user().transform((v) => v), [["id", 1]]],
        [
            "concat-receiver",
            () => user().concat([2]),
            [
                ["id", 1],
                [0, 2],
            ],
        ],
        [
            "duplicates",
            () => new FirstTwo([1, 2, 2, 3]).duplicates(),
            [
                [2, 2],
                [3, 3],
            ],
        ],
        [
            "duplicatesStrict",
            () => new FirstTwo([1, 2, 2, 3]).duplicatesStrict(),
            [
                [2, 2],
                [3, 3],
            ],
        ],
    ])("is what %s reads of its receiver", (_, run, entries) => {
        expect(stored(run())).toStrictEqual(entries);
    });

    // docs/php-parity/Collection/subclass-all.json, each row under the label it starts with
    it.each<[label: string, run: () => unknown, entries: unknown]>([
        ["merge", () => collect({ a: 0 }).merge(user()), added],
        [
            "mergeRecursive",
            () => collect({ a: 0 }).mergeRecursive(user()),
            added,
        ],
        ["union", () => collect({ a: 0 }).union(user()), added],
        ["replace-subclass", () => collect({ a: 0 }).replace(user()), added],
        [
            "replaceRecursive",
            () => collect({ a: 0 }).replaceRecursive(user()),
            added,
        ],
        ["crossJoin", () => collect([1]).crossJoin(user()), [[0, [1, 1]]]],
        // JS-only: a list is renumbered, where PHP keeps the key 1.
        ["diff", () => collect([1, "x"]).diff(user()), [[0, "x"]]],
        [
            "diffAssoc",
            () => collect({ id: 1, secret: "x" }).diffAssoc(user()),
            [["secret", "x"]],
        ],
        [
            "diffKeys",
            () => collect({ id: 1, secret: "x" }).diffKeys(user()),
            [["secret", "x"]],
        ],
        ["intersect", () => collect([1, "x"]).intersect(user()), [[0, 1]]],
        [
            "intersectAssoc",
            () => collect({ id: 1, secret: "x" }).intersectAssoc(user()),
            [["id", 1]],
        ],
        [
            "intersectByKeys",
            () => collect({ id: 1, secret: "x" }).intersectByKeys(user()),
            [["id", 1]],
        ],
        ["combine-operand", () => collect(["k"]).combine(user()), [["k", 1]]],
        [
            "only-hidden-key",
            () => call(collect({ id: 1, b: 2 }), "only", keys()),
            [["id", 1]],
        ],
        [
            "except-hidden-key",
            () => call(collect({ id: 1, b: 2 }), "except", keys()),
            [["b", 2]],
        ],
        [
            "select-hidden-key",
            () => call(collect([{ id: 1, b: 2 }]), "select", keys()),
            [[0, { id: 1 }]],
        ],
        ["flatten-item", () => collect([user()]).flatten(), [[0, 1]]],
        ["collapse-item", () => collect([user()]).collapse(), [["id", 1]]],
        [
            "collapseWithKeys-item",
            () => collect([user()]).collapseWithKeys(),
            [["id", 1]],
        ],
    ])("is what %s reads of its operand or item", (_, run, entries) => {
        expect(stored(run())).toStrictEqual(entries);
    });

    it("is what zip() and splice() read of their operand", () => {
        const collection = new Collection<unknown, number, "list">([1, 2]);

        // docs/php-parity/Collection/subclass-all.json, "zip"
        expect(collection.zip(user()).toArray()).toStrictEqual([
            [1, 1],
            [2, null],
        ]);
        // docs/php-parity/Collection/subclass-all.json, "splice"
        expect(collection.splice(0, 1, user()).all()).toStrictEqual([1]);
        expect(collection.all()).toStrictEqual([1, 2]);
    });

    it("never sends a field that all() leaves out", () => {
        const operand = user();
        const spliced = new Collection<unknown, number, "list">([1, 2]);
        spliced.splice(0, 1, operand);

        const senders = [
            user(),
            collect([user()]),
            collect({ rows: [{ user: user() }] }),
            collect([collect([user()])]),
            collect({ a: 0 }).merge(operand),
            collect({ a: 0 }).union(operand),
            collect({ a: 0 }).replace(operand),
            spliced,
        ];

        for (const sender of senders) {
            // docs/php-parity/Collection/subclass-all.json, "toJson", "toPrettyJson", "json_encode", "__toString"
            for (const text of [
                sender.toJson(),
                sender.toPrettyJson(),
                JSON.stringify(sender),
                String(sender),
            ]) {
                expect(text).toContain("1");
                expect(text).not.toMatch(/secret|"x"/);
            }
        }

        // docs/php-parity/Collection/subclass-all.json, "concat", which loops over its operand
        expect(collect([0]).concat(operand).toJson()).toBe('[0,1,"x"]');
    });

    it("hides nothing where Laravel loops over the stored items", () => {
        const both = [
            [1, "id"],
            ["x", "secret"],
        ];

        // docs/php-parity/Collection/subclass-all.json, "first", "last-subclass", "count", "implode"
        expect(new PublicUser({ secret: "x", id: 1 }).first()).toBe("x");
        expect(user().last()).toBe("x");
        expect(user().count()).toBe(2);
        expect(user().implode(",")).toBe("1,x");
        // docs/php-parity/Collection/subclass-all.json, "join-first-two"
        expect(three().join(",", " and ")).toBe("1,2 and 3");
        // docs/php-parity/Collection/subclass-all.json, "flip", "merge-receiver"
        expect(stored(user().flip())).toStrictEqual(both);
        expect(stored(user().merge({ b: 2 }))).toStrictEqual([
            ["id", 1],
            ["secret", "x"],
            ["b", 2],
        ]);
        // docs/php-parity/Collection/subclass-all.json, "each", "map-subclass", "transform"
        expect(callsOf((callback) => user().each(callback))).toEqual(both);
        expect(callsOf((callback) => user().map(callback))).toEqual(both);
        expect(callsOf((callback) => user().transform(callback))).toEqual(both);
        expect(stored(user().map((value) => value))).toStrictEqual([
            ["id", 1],
            ["secret", "x"],
        ]);
    });

    it("hides nothing that a callback gives mapWithKeys()", () => {
        // docs/php-parity/Collection/subclass-all.json, "mapWithKeys"
        expect(stored(collect([1]).mapWithKeys(() => user()))).toStrictEqual([
            ["id", 1],
            ["secret", "x"],
        ]);
    });

    it("hides nothing of a row that is spread", () => {
        const spread = [[1, 2, 3, 0]];

        // docs/php-parity/Collection/subclass-all.json, "mapSpread", "eachSpread"
        expect(
            callsOf((callback) => collect([three()]).mapSpread(callback)),
        ).toStrictEqual(spread);
        expect(
            callsOf((callback) => collect([three()]).eachSpread(callback)),
        ).toStrictEqual(spread);
    });

    it("keeps the stored order of what it shows", () => {
        // docs/php-parity/Collection/subclass-all.json, "out-of-order-toJson"
        expect(unordered().toJson()).toBe('{"2":"c","0":"a","1":"b"}');
        // docs/php-parity/Collection/subclass-all.json, "out-of-order-dot"
        expect(stored(unordered().dot())).toStrictEqual([
            [2, "c"],
            [0, "a"],
            [1, "b"],
        ]);
        // docs/php-parity/Collection/subclass-all.json, "out-of-order-merge"
        expect(stored(collect({ a: 0 }).merge(unordered()))).toStrictEqual([
            ["a", 0],
            [0, "c"],
            [1, "a"],
            [2, "b"],
        ]);
        // JS-only: no row undots it or joins its mapped items, which come in the same order.
        expect(stored(unordered().undot())).toStrictEqual([
            [2, "c"],
            [0, "a"],
            [1, "b"],
        ]);
        expect(unordered().implode((value) => value, ",")).toBe("c,a,b");
    });
});

describe("an all() that gives a Map", () => {
    const entries = [
        [2, "c"],
        ["id", 1],
        [0, "a"],
    ];

    it("gives its items to a collection, in the Map's order", () => {
        // JS-only: a Map stands for a PHP array, which keeps the order of integer keys where a plain object does not.
        expect(stored(collect(new MappedUser()))).toStrictEqual(entries);
        expect(stored(new MappedUser().collect())).toStrictEqual(entries);
        expect(stored(collect({ a: 0 }).union(new MappedUser()))).toStrictEqual(
            [["a", 0], ...entries],
        );
        expect(stored(collect({ a: 0 }).merge(new MappedUser()))).toStrictEqual(
            [
                ["a", 0],
                [0, "c"],
                ["id", 1],
                [1, "a"],
            ],
        );
    });

    it("gives its items to the methods that read the receiver", () => {
        const shown = new MappedUser();

        // JS-only: a Map stands for a PHP array.
        expect(shown.toJson()).toBe('{"2":"c","id":1,"0":"a"}');
        expect(stored(shown.dot())).toStrictEqual(entries);
        expect(stored(shown.undot())).toStrictEqual(entries);
        expect(stored(shown.combine([1, 2, 3]))).toStrictEqual([
            ["c", 1],
            [1, 2],
            ["a", 3],
        ]);
        expect(stored(shown.concat(["b"]))).toStrictEqual([
            ...entries,
            [3, "b"],
        ]);
    });

    it("is read by value as an operand that a record would reorder", () => {
        // JS-only: a Map stands for a PHP array.
        expect(collect([1, 2, 3]).zip(new MappedUser()).toArray()).toEqual([
            [1, "c"],
            [2, 1],
            [3, "a"],
        ]);
        expect(collect(["c", "d"]).diff(new MappedUser()).all()).toEqual(["d"]);
    });

    it("leaves out an item under a symbol key", () => {
        class Marked extends Collection<unknown, Key> {
            override all(): never {
                return new Map<PropertyKey, unknown>([
                    [Symbol("mark"), "x"],
                    ["id", 1],
                ]) as never;
            }
        }

        // JS-only: PHP has no symbol key, so JSON and an operand's keys have no place for one.
        expect(new Marked().toJson()).toBe('{"id":1}');
        expect(stored(collect({ a: 0 }).merge(new Marked()))).toStrictEqual([
            ["a", 0],
            ["id", 1],
        ]);
    });
});

describe("an all() that gives something else", () => {
    it.each<[label: string, shown: unknown, json: string, entries: unknown]>([
        ["null", null, "[]", []],
        ["a string", "x", '["x"]', [[0, "x"]]],
        [
            "a list with a missing index",
            Object.assign(new Array<unknown>(3), { 0: 1, 2: 3 }),
            '{"0":1,"2":3}',
            [
                [0, 1],
                [2, 3],
            ],
        ],
    ])("is read as PHP casts %s to an array", (_, shown, json, entries) => {
        class Odd extends Collection<unknown, Key> {
            override all(): never {
                return shown as never;
            }
        }

        const odd = () =>
            new Odd(
                new Map([
                    [2, "c"],
                    [0, "a"],
                ]),
            );

        // JS-only: Laravel's all() gives an array, and no other type; a cast is what the constructor makes of one.
        expect(odd().toJson()).toBe(json);
        expect(stored(collect(odd()))).toStrictEqual(entries);
        expect(stored(collect([]).merge(odd()))).toHaveLength(
            (entries as unknown[]).length,
        );
    });
});

describe("a class without an all() of its own", () => {
    it("is not asked for what it shows", () => {
        const plain = collect([1]);
        const outOfOrder = collect(
            new Map([
                [2, "c"],
                [0, "a"],
            ]),
        );
        const all = vi.spyOn(Collection.prototype, "all");

        plain.toJson();
        outOfOrder.toJson();
        outOfOrder.dot();
        outOfOrder.undot();
        plain.combine(["v"]);
        plain.concat([2]);
        plain.merge(outOfOrder);
        plain.union(plain);
        plain.replace(outOfOrder);
        plain.mode();
        collect([{ v: 1 }]).implode("v", ",");
        outOfOrder.duplicates();

        // JS-only: PHP copies an array when it is written to, so its all() costs nothing.
        expect(all).not.toHaveBeenCalled();
        all.mockRestore();
    });
});

describe("the constructor", () => {
    it("reads a collection through getRawItems(), which a subclass may override", () => {
        class Doubled extends Collection<unknown, Key> {
            protected override getRawItems(items: unknown) {
                const read = super.getRawItems(items) as Record<Key, unknown>;

                // Changed in place, as the order of the keys goes with the record.
                for (const key of Object.keys(read)) {
                    read[key] = `${String(read[key])}${String(read[key])}`;
                }

                return read;
            }
        }

        // JS-only: a test of the port's name for getArrayableItems(), which PHP's constructor calls the same way.
        expect(stored(new Doubled(collect(["a", "b"])))).toStrictEqual([
            [0, "aa"],
            [1, "bb"],
        ]);
        expect(stored(new Doubled(unordered()))).toStrictEqual([
            [2, "cc"],
            [0, "aa"],
            [1, "bb"],
        ]);
    });

    it("takes the items of an override as they are", () => {
        class Fixed extends Collection<unknown, Key> {
            protected override getRawItems() {
                return { b: 1, a: 2 };
            }
        }

        // JS-only: as above. What the override gives holds its own order.
        expect(stored(new Fixed(unordered()))).toStrictEqual([
            ["b", 1],
            ["a", 2],
        ]);
    });

    it("asks a collection for all() once", () => {
        const source = unordered();
        const all = vi.spyOn(source, "all");
        collect(source);

        // docs/php-parity/Collection/subclass-all.json, "make": all() is a method, which may run code of its own.
        expect(all).toHaveBeenCalledTimes(1);
    });

    it.each(["toJson", "dot", "undot", "combine"])(
        "is asked for what it shows once by %s()",
        (method) => {
            const source = unordered();
            const all = vi.spyOn(source, "all");
            call(source, method, ...(method === "combine" ? [[1, 2, 3]] : []));

            // JS-only: Laravel's method calls all() once, which may run code of its own.
            expect(all).toHaveBeenCalledTimes(1);
        },
    );
});

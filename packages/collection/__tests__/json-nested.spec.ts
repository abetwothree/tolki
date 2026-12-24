import { runInNewContext } from "node:vm";

import { collect, Collection } from "@tolki/collection";
import { describe, expect, it, vi } from "vitest";

/** A user whose jsonSerialize() leaves the token out. */
class User {
    token = "t";
    id: number;

    constructor(id: number) {
        this.id = id;
    }

    jsonSerialize() {
        return { id: this.id };
    }
}

/** A user whose only way to leave the token out is toArray(). */
class ArrayableUser {
    token = "t";
    id: number;

    constructor(id: number) {
        this.id = id;
    }

    toArray() {
        return { id: this.id };
    }
}

/** A user whose only way to leave the token out is toJson(). */
class JsonableUser {
    token = "t";
    id: number;

    constructor(id: number) {
        this.id = id;
    }

    toJson() {
        return `{"id":${this.id}}`;
    }
}

/** An object that serializes as the value it is given. */
class Serializable {
    constructor(readonly serialized: unknown) {}

    jsonSerialize() {
        return this.serialized;
    }
}

/** An object that serializes as itself. */
class SelfSerializable {
    constructor(readonly held: unknown) {}

    jsonSerialize() {
        return this;
    }
}

/** An object without a method. */
class Holder {
    constructor(readonly held: unknown) {}
}

class ArrayableAndSerializable {
    toArray() {
        return { from: "toArray" };
    }

    jsonSerialize() {
        return { from: "jsonSerialize" };
    }
}

/** A collection with a jsonSerialize() of its own, which adds its owner to the items. */
class Page extends Collection<unknown, string> {
    override jsonSerialize() {
        return { data: super.jsonSerialize(), owner: new User(9) };
    }
}

/** A subclass with an all() of its own. */
class Listed extends Collection<unknown, number, "list"> {
    override all() {
        return [...super.all()];
    }
}

/** An object whose toArray() gives a list of the value it is given. */
class Arrayable {
    constructor(readonly held: unknown) {}

    toArray() {
        return [this.held];
    }
}

/** A Map whose jsonSerialize() leaves the token out. */
class UserMap extends Map<string, unknown> {
    jsonSerialize() {
        return { id: this.get("id") };
    }
}

/** Load another copy of the package, whose Collection is another class. */
const loadAnotherCopy = async () => {
    vi.resetModules();

    return await import("../src/collection.js");
};

const another = await loadAnotherCopy();

/** Another copy as versions 1.0.0 to 1.0.5 are published: the same class without the mark. */
const published = await loadAnotherCopy();
Reflect.deleteProperty(
    published.Collection.prototype,
    Symbol.for("@tolki/collection"),
);

/** Make a user in a copy of the package, whose all() leaves the token out. */
const publicUserOf = (copy: Pick<typeof another, "Collection">) => {
    class PublicUser extends copy.Collection<unknown, string> {
        override all() {
            const shown = { ...super.all() };
            delete shown["token"];

            return shown;
        }
    }

    return new PublicUser({ id: 1, token: "t" });
};

/** The list `[1, , 3]`. */
const gapped = (): number[] => Object.assign([], { 0: 1, 2: 3 });

const user = new User(1);

/** Each way to write a collection as JSON. */
const written = (collection: {
    toJson(): string;
    toPrettyJson(replacer: null, space: number): string;
}) => ({
    toJson: collection.toJson(),
    // Without a space it writes one line, as the others do.
    toPrettyJson: collection.toPrettyJson(null, 0),
    toJSON: JSON.stringify(collection),
    toString: String(collection),
    nested: JSON.stringify([collection]).slice(1, -1),
});

/** What written() gives when each way writes this text. */
const text = (json: string) => ({
    toJson: json,
    toPrettyJson: json,
    toJSON: json,
    toString: json,
    nested: json,
});

describe("the JSON of what a collection holds at any depth", () => {
    // docs/php-parity/Collection/json-nested.json, each row under its label after "toJson-", "toPrettyJson-" and
    // "__toString-"
    it.each<[label: string, make: () => unknown, json: string]>([
        // The rows of #212, where a Map stands for the PHP array.
        ["array-item", () => [new Map([["a", 1]])], '[{"a":1}]'],
        [
            "array-in-item",
            () => [{ k: new Map([["a", 1]]) }],
            '[{"k":{"a":1}}]',
        ],
        [
            "array-in-keyed-collection",
            () => ({ k: new Map([["a", 1]]) }),
            '{"k":{"a":1}}',
        ],
        [
            "list-item",
            () => [
                new Map([
                    [0, "a"],
                    [1, "b"],
                ]),
            ],
            '[["a","b"]]',
        ],
        ["array-itself", () => new Map([["a", 1]]), '{"a":1}'],
        [
            "keys-from-one-item",
            () => [
                new Map([
                    [1, "a"],
                    [2, "b"],
                ]),
            ],
            '[{"1":"a","2":"b"}]',
        ],
        [
            "out-of-order-in-item",
            () => [
                {
                    k: new Map([
                        [2, "c"],
                        [0, "a"],
                        [1, "b"],
                    ]),
                },
            ],
            '[{"k":{"2":"c","0":"a","1":"b"}}]',
        ],
        ["empty-in-item", () => [{ k: new Map() }], '[{"k":[]}]'],
        // The rows of #215.
        ["user-item", () => [user], '[{"id":1}]'],
        ["user-in-collection", () => [collect([user])], '[[{"id":1}]]'],
        ["user-in-item", () => [{ user }], '[{"user":{"id":1}}]'],
        [
            "user-in-item-of-collection",
            () => [collect([{ user }])],
            '[[{"user":{"id":1}}]]',
        ],
        // Further down, and in what another method gives.
        [
            "user-three-levels-down",
            () => [{ a: { b: { user } } }],
            '[{"a":{"b":{"user":{"id":1}}}}]',
        ],
        [
            "user-in-serialized-item",
            () => [new Serializable({ user })],
            '[{"user":{"id":1}}]',
        ],
        [
            "user-in-serialized-in-item",
            () => [{ o: new Serializable({ user }) }],
            '[{"o":{"user":{"id":1}}}]',
        ],
        [
            "user-as-serialized-in-item",
            () => [{ o: new Serializable(user) }],
            '[{"o":{"id":1}}]',
        ],
        ["user-in-object", () => [new Holder(user)], '[{"held":{"id":1}}]'],
        [
            "user-in-object-in-item",
            () => [{ o: new Holder(user) }],
            '[{"o":{"held":{"id":1}}}]',
        ],
        [
            "user-twice-in-item",
            () => [{ a: user, b: user }],
            '[{"a":{"id":1},"b":{"id":1}}]',
        ],
        [
            "collection-in-item",
            () => [{ c: collect({ a: 1 }) }],
            '[{"c":{"a":1}}]',
        ],
        // Only jsonSerialize() counts below an item, where another object is written by its public properties.
        [
            "serializable-and-arrayable-item",
            () => [new ArrayableAndSerializable()],
            '[{"from":"jsonSerialize"}]',
        ],
        [
            "serializable-and-arrayable-in-item",
            () => [{ o: new ArrayableAndSerializable() }],
            '[{"o":{"from":"jsonSerialize"}}]',
        ],
        ["arrayable-item", () => [new ArrayableUser(1)], '[{"id":1}]'],
        [
            "arrayable-in-item",
            () => [{ user: new ArrayableUser(1) }],
            '[{"user":{"token":"t","id":1}}]',
        ],
        ["jsonable-item", () => [new JsonableUser(1)], '[{"id":1}]'],
        [
            "jsonable-in-item",
            () => [{ user: new JsonableUser(1) }],
            '[{"user":{"token":"t","id":1}}]',
        ],
        [
            "self-serializable-item",
            () => [new SelfSerializable(user)],
            '[{"held":{"id":1}}]',
        ],
        [
            "self-serializable-in-item",
            () => [{ o: new SelfSerializable(user) }],
            '[{"o":{"held":{"id":1}}}]',
        ],
    ])("is Laravel's for %s", (_, make, json) => {
        expect(written(collect(make()))).toStrictEqual(text(json));
    });

    it("writes a Map in its own order", () => {
        const map = new Map([
            [2, "c"],
            [0, "a"],
        ]);

        // docs/php-parity/Collection/json-nested.json, "toJson-out-of-order-item", "toPrettyJson-out-of-order-item",
        // "__toString-out-of-order-item"
        expect(written(collect([map]))).toStrictEqual(
            text('[{"2":"c","0":"a"}]'),
        );
        // JS-only: the rest of the Map, whose user needs a copy of what holds it, does not cost it its order.
        expect(
            written(collect([{ c: collect([{ map, user }]) }])),
        ).toStrictEqual(
            text('[{"c":[{"map":{"2":"c","0":"a"},"user":{"id":1}}]}]'),
        );
        expect(
            written(
                collect([
                    new Serializable(
                        collect(
                            new Map<number, unknown>([
                                [2, { user }],
                                [0, "a"],
                            ]),
                        ).jsonSerialize(),
                    ),
                ]),
            ),
        ).toStrictEqual(text('[{"2":{"user":{"id":1}},"0":"a"}]'));
    });

    it("writes a list with a missing index as PHP's array", () => {
        // docs/php-parity/Collection/json-nested.json, "toJson-missing-index-in-item",
        // "toPrettyJson-missing-index-in-item", "__toString-missing-index-in-item"
        expect(written(collect([gapped()]))).toStrictEqual(
            text('[{"0":1,"2":3}]'),
        );
        // JS-only: PHP has no undefined, which JSON.stringify() writes as null in a list.
        expect(collect([[1, undefined, 3]]).toJson()).toBe("[[1,null,3]]");
    });

    it("indents what it converts", () => {
        // docs/php-parity/Collection/json-nested.json, "toPrettyJson-user-in-item", "toPrettyJson-array-in-item"
        expect(collect([{ user }]).toPrettyJson()).toBe(
            '[\n    {\n        "user": {\n            "id": 1\n        }\n    }\n]',
        );
        expect(collect([{ k: new Map([["a", 1]]) }]).toPrettyJson()).toBe(
            '[\n    {\n        "k": {\n            "a": 1\n        }\n    }\n]',
        );
    });

    it("writes the public properties of an object with only toArray()", () => {
        // docs/php-parity/Collection/json-nested.json, "toJson-arrayable-in-item", "toJson-arrayable-item"
        expect(collect([{ user: new ArrayableUser(1) }]).toJson()).toBe(
            '[{"user":{"token":"t","id":1}}]',
        );
        expect(collect([new ArrayableUser(1)]).toJson()).toBe('[{"id":1}]');
    });

    it("reads jsonSerialize on a plain object as data", () => {
        // JS-only: a plain object stands for a PHP array, whose items are never called.
        expect(collect([{ jsonSerialize: 1 }]).toJson()).toBe(
            '[{"jsonSerialize":1}]',
        );
        // JS-only: JSON.stringify() leaves a function out of an object.
        expect(collect([{ jsonSerialize: () => 1, a: 1 }]).toJson()).toBe(
            '[{"a":1}]',
        );
        expect(collect([{ k: { jsonSerialize: () => 1 } }]).toJson()).toBe(
            '[{"k":{}}]',
        );
    });

    it("writes a jsonSerialize() that a subclass overrides", () => {
        // docs/php-parity/Collection/json-nested.json, "toJson-page-itself", "toPrettyJson-page-itself",
        // "__toString-page-itself"
        expect(written(new Page([{ user }]))).toStrictEqual(
            text('{"data":[{"user":{"id":1}}],"owner":{"id":9}}'),
        );
        // docs/php-parity/Collection/json-nested.json, "toJson-page-item", "toJson-page-in-item"
        expect(collect([new Page([{ user }])]).toJson()).toBe(
            '[{"data":[{"user":{"id":1}}],"owner":{"id":9}}]',
        );
        expect(collect([{ p: new Page([{ user }]) }]).toJson()).toBe(
            '[{"p":{"data":[{"user":{"id":1}}],"owner":{"id":9}}}]',
        );
        // JS-only: a Map stands for the PHP array.
        expect(new Page([new Map([["a", 1]])]).toJson()).toBe(
            '{"data":[{"a":1}],"owner":{"id":9}}',
        );
    });
});

describe("a field that a class leaves out of its JSON", () => {
    /** Each user, whose JSON is `{"id":1}`. */
    const users: Array<[name: string, make: () => object]> = [
        ["a jsonSerialize()", () => new User(1)],
        [
            "a Map's jsonSerialize()",
            () =>
                new UserMap([
                    ["id", 1],
                    ["token", "t"],
                ]),
        ],
        ["a collection's all()", () => publicUserOf({ Collection })],
        ["another copy's all()", () => publicUserOf(another)],
        ["a published copy's all()", () => publicUserOf(published)],
    ];

    /** Each place for a user, and the JSON of a collection that holds it there. */
    const places: Array<
        [place: string, hold: (held: object) => unknown, json: string]
    > = [
        ["an item", (held) => held, '{"id":1}'],
        ["a plain object", (held) => ({ a: held }), '{"a":{"id":1}}'],
        ["a list", (held) => [[held]], '[[{"id":1}]]'],
        ["a Map", (held) => new Map([["a", held]]), '{"a":{"id":1}}'],
        [
            "a Map in a Map",
            (held) => new Map([[0, new Map([["a", held]])]]),
            '[{"a":{"id":1}}]',
        ],
        [
            "a list with a missing index",
            (held) => Object.assign([], { 1: held }),
            '{"1":{"id":1}}',
        ],
        [
            "another class's jsonSerialize()",
            (held) => ({ a: new Serializable([held]) }),
            '{"a":[{"id":1}]}',
        ],
        ["an item's toArray()", (held) => new Arrayable(held), '[{"id":1}]'],
        ["an object's field", (held) => new Holder(held), '{"held":{"id":1}}'],
        [
            "a subclass's jsonSerialize()",
            (held) => new Page([[held]]),
            '{"data":[[{"id":1}]],"owner":{"id":9}}',
        ],
        [
            "a collection below an item",
            (held) => ({ a: collect([[held]]) }),
            '{"a":[[{"id":1}]]}',
        ],
        [
            "another copy's collection",
            (held) => another.collect([[held]]),
            '[[{"id":1}]]',
        ],
        [
            "a published copy's collection, below an item",
            (held) => ({ a: published.collect([[held]]) }),
            '{"a":[[{"id":1}]]}',
        ],
    ];

    // JS-only: a PHP app loads one Collection class. Laravel leaves the field out in every place that a row of
    // docs/php-parity/Collection/json-nested.json names, "toJson-public-user-in-object" among them.
    it.each(
        users.flatMap(([name, make]) =>
            places.map(
                ([place, hold, json]) =>
                    [name, place, make, hold, json] as const,
            ),
        ),
    )("stays out for %s in %s", (_, __, make, hold, json) => {
        expect(written(collect([hold(make())]))).toStrictEqual(
            text(`[${json}]`),
        );
        expect(written(collect({ k: hold(make()) }))).toStrictEqual(
            text(`{"k":${json}}`),
        );
    });
});

describe("what JavaScript writes in its own way", () => {
    it("leaves a Date and an object with toJSON() to JavaScript", () => {
        const at = new Date(0);
        const keyed = { toJSON: (key: string) => `under ${key}` };

        class Money {
            amount = 5;

            toJSON(key: string) {
                return `${this.amount} under ${key}`;
            }
        }

        // JS-only: PHP writes a DateTime by its fields, docs/php-parity/Collection/json-nested.json,
        // "toJson-date-in-item", and has no toJSON().
        expect(written(collect([{ at }]))).toStrictEqual(
            text('[{"at":"1970-01-01T00:00:00.000Z"}]'),
        );
        expect(
            written(collect([{ at: runInNewContext("new Date(0)") }])),
        ).toStrictEqual(text('[{"at":"1970-01-01T00:00:00.000Z"}]'));
        expect(
            written(collect([{ price: new Money(), list: [keyed] }])),
        ).toStrictEqual(text('[{"price":"5 under price","list":["under 0"]}]'));
    });

    it("lets toJSON() read the fields of its own object", () => {
        const order = {
            user,
            map: new Map([["a", 1]]),
            toJSON() {
                return [this.user.token, this.map.get("a")];
            },
        };

        class Tags extends Array<unknown> {
            toJSON() {
                return this[0] instanceof Map ? "a Map" : "a copy";
            }
        }

        // JS-only: toJSON() is JavaScript's own, so it meets the object that it belongs to.
        expect(collect([{ order }]).toJson()).toBe('[{"order":["t",1]}]');
        expect(collect([{ tags: Tags.of(new Map()) }]).toJson()).toBe(
            '[{"tags":"a Map"}]',
        );
    });

    it("asks jsonSerialize() before toJSON(), as for an item", () => {
        class Both {
            jsonSerialize() {
                return "jsonSerialize";
            }

            toJSON() {
                return "toJSON";
            }
        }

        // JS-only: PHP has no toJSON(), so it cannot stand before the method that json_encode() calls.
        expect(collect([new Both(), { o: new Both() }]).toJson()).toBe(
            '["jsonSerialize",{"o":"jsonSerialize"}]',
        );
    });

    it("writes a value that is no object as JSON.stringify() does", () => {
        const values = {
            method: () => 1,
            symbol: Symbol("s"),
            missing: undefined,
            nan: Number.NaN,
            boxed: [Object(1), Object("a"), Object(true)],
            list: [() => 1, Symbol("s"), undefined],
            set: new Set([1]),
            pattern: /a/,
        };

        // JS-only: PHP has none of these values.
        expect(written(collect([values, { user, values }]))).toStrictEqual(
            text(
                `[${JSON.stringify(values)},{"user":{"id":1},"values":${JSON.stringify(values)}}]`,
            ),
        );
        expect(() => collect([{ big: 1n }]).toJson()).toThrow(TypeError);
    });
});

describe("the keys of what a collection writes", () => {
    it("keeps an own __proto__ or constructor key", () => {
        const data = JSON.parse('{"__proto__":{"a":1},"constructor":2}');
        data.user = user;
        const map = new Map<string, unknown>([
            ["__proto__", user],
            ["constructor", 2],
        ]);

        // JS-only: these are keys like any other to PHP.
        expect(written(collect([data, map]))).toStrictEqual(
            text(
                '[{"__proto__":{"a":1},"constructor":2,"user":{"id":1}},{"__proto__":{"id":1},"constructor":2}]',
            ),
        );

        const [copy, record] = collect([data, map]).toJSON() as object[];

        expect(Object.getPrototypeOf(copy)).toBe(Object.prototype);
        expect(Object.getPrototypeOf(record)).toBe(Object.prototype);
    });

    it("writes one entry for the keys of a Map that PHP stores as one", () => {
        const map = new Map<unknown, unknown>([
            ["1", "a"],
            [1, "b"],
            [null, "c"],
        ]);

        // JS-only: a PHP array holds each key once.
        expect(collect([map]).toJson()).toBe('[{"1":"b","":"c"}]');
        expect(collect(map).toJson()).toBe('{"1":"b","":"c"}');
    });

    it("leaves a symbol key out of the text, but not out of a copied object", () => {
        const key = Symbol("k");
        const map = new Map<PropertyKey, unknown>([
            [0, "a"],
            [key, "s"],
            [1, "b"],
        ]);

        // JS-only: PHP has no symbol key.
        expect(collect([map]).toJson()).toBe('[["a","b"]]');
        expect(collect([{ [key]: 1, map }]).jsonSerialize()).toStrictEqual([
            { [key]: 1, map: ["a", "b"] },
        ]);
    });
});

describe("jsonSerialize", () => {
    it("writes out a Map, and leaves an object further down as it is", () => {
        const holder = new Holder(new Map([["a", 1]]));

        // docs/php-parity/Collection/json-nested.json, "jsonSerialize-array-in-item",
        // "jsonSerialize-missing-index-in-item", "jsonSerialize-list-item", "jsonSerialize-out-of-order-item"
        expect(
            collect([
                { k: new Map([["a", 1]]) },
                gapped(),
                new Map([[0, new Map([["a", 1]])]]),
            ]).jsonSerialize(),
        ).toStrictEqual([{ k: { a: 1 } }, { 0: 1, 2: 3 }, [{ a: 1 }]]);
        expect(
            Object.keys(
                collect([
                    new Map([
                        [2, "c"],
                        [0, "a"],
                    ]),
                ]).jsonSerialize()[0] as object,
            ),
        ).toStrictEqual(["2", "0"]);

        // docs/php-parity/Collection/json-nested.json, "jsonSerialize-user-in-item",
        // "jsonSerialize-collection-in-item", "jsonSerialize-user-in-object", "jsonSerialize-user-in-serialized-item"
        const c = collect({ a: 1 });
        const [item, held, serialized] = collect([
            { user, c },
            holder,
            new Serializable({ user }),
        ]).jsonSerialize() as [
            { user: unknown; c: unknown },
            unknown,
            { user: unknown },
        ];

        expect(item.user).toBe(user);
        expect(item.c).toBe(c);
        expect(held).toBe(holder);
        expect(serialized.user).toBe(user);
    });

    it("gives what a subclass overrides it with", () => {
        // docs/php-parity/Collection/json-nested.json, "jsonSerialize-page-itself", "jsonSerialize-page-item",
        // "jsonSerialize-page-in-item"
        const page = new Page([{ user }]);
        const result = { data: [{ user }], owner: new User(9) };

        expect(page.jsonSerialize()).toStrictEqual(result);
        expect(collect([page]).jsonSerialize()).toStrictEqual([result]);
        expect(collect([{ p: page }]).jsonSerialize()).toStrictEqual([
            { p: page },
        ]);
    });

    it("does not copy data that needs no change", () => {
        const item = { a: [1], b: Number.NaN, c: new Date(0), d: [Number.NaN] };
        const items = [item, [item], new Holder(item)];

        // JS-only: a PHP array is a value, so nothing there tells a copy from its source.
        for (const shown of [
            collect(items).jsonSerialize(),
            collect(items).toJSON(),
        ] as unknown[][]) {
            expect(shown[0]).toBe(items[0]);
            expect(shown[1]).toBe(items[1]);
            expect(shown[2]).toBe(items[2]);
        }
    });

    it("changes nothing of what the collection holds", () => {
        const map = Object.freeze(new Map([["a", user]]));
        const item = Object.freeze({
            map,
            user,
            list: Object.freeze([user, 1]),
            holder: Object.freeze(new Holder(user)),
        });

        // JS-only: a PHP array is a value, which its JSON cannot change.
        expect(collect([item]).toJson()).toBe(
            '[{"map":{"a":{"id":1}},"user":{"id":1},"list":[{"id":1},1],"holder":{"held":{"id":1}}}]',
        );
        expect(item.map.get("a")).toBe(user);
        expect(item.user).toBe(user);
        expect(item.list[0]).toBe(user);
        expect(item.holder.held).toBe(user);
    });
});

describe("a replacer", () => {
    it("picks keys at every depth", () => {
        const item = { map: new Map([["id", 5]]), user, id: 2, other: 3 };

        // JS-only: JSON.stringify()'s replacer and space stand in for json_encode()'s flags.
        expect(collect([item]).toJson(["map", "id"])).toBe(
            '[{"map":{"id":5},"id":2}]',
        );
        expect(collect([item]).toPrettyJson(["user", "id"], 1)).toBe(
            '[\n {\n  "user": {\n   "id": 1\n  },\n  "id": 2\n }\n]',
        );
    });

    it("sees the objects themselves while nothing in them changes", () => {
        const at = new Date(0);
        const holder = new Holder(1);
        const item = { at, holder };
        const seen: unknown[] = [];

        // JS-only: PHP has no replacer.
        const json = collect([item]).toJson(function (
            this: unknown,
            key,
            value,
        ) {
            seen.push([key, (this as Record<string, unknown>)[key]]);

            return value;
        });

        expect(json).toBe(
            '[{"at":"1970-01-01T00:00:00.000Z","holder":{"held":1}}]',
        );
        expect(seen.map((call) => (call as unknown[])[0])).toStrictEqual([
            "",
            "0",
            "at",
            "holder",
            "held",
        ]);
        expect((seen[1] as unknown[])[1]).toBe(item);
        expect((seen[2] as unknown[])[1]).toBe(at);
        expect((seen[3] as unknown[])[1]).toBe(holder);
    });

    it("sees an object that holds a converted value as one of its class", () => {
        class Order extends Holder {
            get label() {
                return "an order";
            }
        }

        // JS-only: PHP has no replacer.
        const orders = collect([{ order: new Order(user) }]);

        expect(
            orders.toJson((_, value) =>
                value instanceof Order ? value.label : value,
            ),
        ).toBe('[{"order":"an order"}]');
        expect(orders.toJson(["order", "label"])).toBe(
            '[{"order":{"label":"an order"}}]',
        );
    });
});

describe("the depth of what a collection writes", () => {
    /** Put a value into a holder again and again. */
    const nest = (
        value: unknown,
        times: number,
        hold: (held: unknown) => unknown,
    ) => {
        let nested = value;

        for (let time = 0; time < times; time++) {
            nested = hold(nested);
        }

        return nested;
    };

    it.each<[holder: string, hold: (held: unknown) => unknown]>([
        ["lists", (held) => [held]],
        ["Maps", (held) => new Map([[0, held]])],
        ["collections", (held) => collect([held])],
        ["another copy's collections", (held) => another.collect([held])],
        ["objects that serialize", (held) => new Serializable([held])],
        ["subclasses", (held) => new Listed([held])],
    ])("writes 512 levels, and refuses more, for %s", (_, hold) => {
        const deepest = collect([nest([], 510, hold)]);
        const deeper = collect([nest([], 511, hold)]);

        // docs/php-parity/Collection/json-nested.json, "toJson-512-levels", "toJson-512-collections"
        expect(deepest.toJson()).toHaveLength(1024);
        expect(JSON.stringify(deepest)).toHaveLength(1024);
        // JS-only: Laravel gives false there, which is no text.
        // docs/php-parity/Collection/json-nested.json, "toJson-513-levels", "toJson-513-collections"
        expect(() => deeper.toJson()).toThrow(TypeError);
        expect(() => deeper.toJson()).toThrow("512 levels");
        expect(() => JSON.stringify(deeper)).toThrow("512 levels");
    });

    it("writes 512 levels of objects, and a value below them", () => {
        const objects = nest(1, 511, (a) => ({ a }));

        // JS-only: PHP counts the levels of objects as it does those of lists.
        expect(collect([objects]).toJson()).toBe(
            `[${'{"a":'.repeat(511)}1${"}".repeat(511)}]`,
        );
        expect(() => collect([{ a: objects }]).toJson()).toThrow("512 levels");
    });

    it("refuses a Map below 512 levels in jsonSerialize() too", () => {
        // JS-only: Laravel's jsonSerialize() has no limit, as it has no Map to look for.
        expect(
            JSON.stringify(
                collect([nest([], 510, (held) => [held])]).jsonSerialize(),
            ),
        ).toHaveLength(1024);
        expect(() =>
            collect([nest([], 511, (held) => [held])]).jsonSerialize(),
        ).toThrow("512 levels");
    });

    it("fails on a circular structure at once", () => {
        const link = (first: object, second: object) => {
            Object.assign(first, { a: second, b: second });
            Object.assign(second, { a: first, b: first });

            return first;
        };
        const list: unknown[] = [];
        list.push(list, list);
        const map = new Map<string, unknown>();
        map.set("a", map).set("b", map);
        const itself = collect<unknown>([]);
        itself.push(itself, itself);
        const answer: unknown[] = [];
        const serializable = new Serializable(answer);
        answer.push(serializable, serializable);

        // docs/php-parity/Collection/json-nested.json, "toJson-circular-objects"
        // JS-only: Laravel gives false there, which is no text.
        for (const circular of [
            link({}, {}),
            link(new Holder(1), new Holder(2)),
            list,
            map,
            itself,
            serializable,
        ]) {
            expect(() => collect([circular]).toJson()).toThrow(TypeError);
            expect(() => collect([{ circular }]).toJson()).toThrow(TypeError);
        }

        expect(() => itself.toJson()).toThrow(TypeError);
        expect(() => itself.jsonSerialize()).toThrow(TypeError);
    });

    it("reads an item once, however many collections are around it", () => {
        const readsAt = (levels: number) => {
            let reads = 0;
            const item = {
                get id() {
                    reads++;

                    return 1;
                },
            };
            const nested = nest(item, levels, (held) => collect([held]));
            collect([nested]).toJSON();

            return reads;
        };

        // JS-only: a second walk for each collection would make the time grow with the square of the depth.
        expect(readsAt(1)).toBe(1);
        expect(readsAt(100)).toBe(1);
    });
});

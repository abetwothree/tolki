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

/** A list whose jsonSerialize() leaves its last item out. */
class PublicList extends Array<unknown> {
    jsonSerialize() {
        return Array.from(this).slice(0, -1);
    }
}

/** A user whose toJSON() leaves the token out, where it inherits a jsonSerialize() that shows it. */
class SafeUser extends Serializable {
    constructor(readonly id: number) {
        super({ id, token: "t" });
    }

    toJSON(): unknown {
        return { id: this.id };
    }
}

/** A collection whose toJSON() leaves the token out. */
class PublicUsers extends Collection<Record<string, unknown>, number, "list"> {
    override toJSON(): unknown {
        return this.map(({ id }) => ({ id })).all();
    }
}

/** Load another copy of the package, whose Collection is another class. */
const loadAnotherCopy = async () => {
    vi.resetModules();

    return await import("../src/collection.js");
};

const another = await loadAnotherCopy();

/** Another copy of today's source without the mark, which versions 1.0.0 to 1.0.5 have not. */
const unmarked = await loadAnotherCopy();
Reflect.deleteProperty(
    unmarked.Collection.prototype,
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
        // So it is in what a method gives.
        const data = { jsonSerialize: () => 1, a: 1 };
        expect(
            collect([new Serializable(data), { toJSON: () => data }]).toJson(),
        ).toBe('[{"a":1},{"a":1}]');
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
        ["a nearer toJSON()", () => new SafeUser(1)],
        ["a toJSON()", () => ({ user, toJSON: () => user })],
        ["a collection's all()", () => publicUserOf({ Collection })],
        ["another copy's all()", () => publicUserOf(another)],
        ["an unmarked copy's all()", () => publicUserOf(unmarked)],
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
        [
            "another class's toJSON()",
            (held) => ({ a: { toJSON: () => [held] } }),
            '{"a":[{"id":1}]}',
        ],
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
            "an unmarked copy's collection, below an item",
            (held) => ({ a: unmarked.collect([[held]]) }),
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

    it("walks what a toJSON() gives, which it asks once with its key", () => {
        const toJSON = vi.fn((key: string) => ({
            key,
            user,
            map: new Map([["a", 1]]),
        }));
        const order = { toJSON };

        // JS-only: PHP has no toJSON(). What one gives is an item like any other, so its hidden fields stay out.
        expect(collect([order, { order, list: [order] }]).toJson()).toBe(
            '[{"key":"0","user":{"id":1},"map":{"a":1}},' +
                '{"order":{"key":"order","user":{"id":1},"map":{"a":1}},' +
                '"list":[{"key":"0","user":{"id":1},"map":{"a":1}}]}]',
        );
        expect(toJSON).toHaveBeenCalledTimes(3);
        expect(collect({ k: new Map([["m", order]]) }).toJson()).toBe(
            '{"k":{"m":{"key":"m","user":{"id":1},"map":{"a":1}}}}',
        );
    });

    it("does not ask a copy of an object for its toJSON() again", () => {
        class Account {
            password = "p";
            held: unknown = user;

            toJSON(): unknown {
                const shown = Object.assign(new (class extends Account {})(), {
                    ...this,
                });
                Reflect.deleteProperty(shown, "password");

                return Object.setPrototypeOf(shown, Account.prototype);
            }
        }

        const itself = {
            user,
            toJSON() {
                return this;
            },
        };
        const spread = {
            user,
            secret: 1,
            toJSON() {
                const { secret: _, ...shown } = this;

                return shown;
            },
        };

        class Reversed extends Array<unknown> {
            toJSON() {
                return Reversed.from(this).reverse();
            }
        }

        // JS-only: JSON.stringify() asks an object once, so a toJSON() may give its own object or a copy of it.
        expect(collect([new Account(), [new Account()]]).toJson()).toBe(
            '[{"held":{"id":1}},[{"held":{"id":1}}]]',
        );
        expect(collect([itself, { itself }]).toJson()).toBe(
            '[{"user":{"id":1}},{"itself":{"user":{"id":1}}}]',
        );
        expect(collect([spread, { spread }]).toJson()).toBe(
            '[{"user":{"id":1}},{"spread":{"user":{"id":1}}}]',
        );
        expect(
            collect([{ list: Reversed.of<unknown>(1, user) }]).toJson(),
        ).toBe('[{"list":[{"id":1},1]}]');
        expect(
            collect([{ account: new Account() }]).toJson((key, value) =>
                key === "account" ? value instanceof Account : value,
            ),
        ).toBe('[{"account":true}]');
    });

    it("leaves an object in place whose toJSON() gives no object", () => {
        const at = new Date(0);
        const url = new URL("https://a.b/");
        const nothing = { toJSON: () => undefined };
        const holders: unknown[] = [];

        // JS-only: PHP has no toJSON() and no replacer, which finds the object itself in what holds it.
        const json = collect([at, { at, url, nothing }, nothing]).toJson(
            function (this: unknown, key, value) {
                holders.push((this as Record<string, unknown>)[key]);

                return value;
            },
        );

        expect(json).toBe(
            '["1970-01-01T00:00:00.000Z",{"at":"1970-01-01T00:00:00.000Z","url":"https://a.b/"},null]',
        );
        expect(holders[1]).toBe(at);
        expect(holders[3]).toBe(at);
        expect(holders[4]).toBe(url);
    });

    it("walks a Date that a toJSON() gives, which JSON.stringify() writes as an empty object", () => {
        const dated = { toJSON: () => new Date(0) };

        // JS-only: PHP has no toJSON(). What one gives is an item like any other, and asked for its own toJSON() too.
        expect(written(collect([dated, { dated }]))).toStrictEqual(
            text(
                '["1970-01-01T00:00:00.000Z",{"dated":"1970-01-01T00:00:00.000Z"}]',
            ),
        );
        expect(JSON.stringify([dated])).toBe("[{}]");
    });

    it("writes a boxed value whose toJSON() gives itself", () => {
        class Money extends Number {
            toJSON() {
                return this;
            }
        }

        class Code extends String {
            toJSON() {
                return this;
            }
        }

        const money = new Money(5);
        const items = collect([money, { money, code: new Code("a") }]);

        // JS-only: PHP has no boxed values. A copy of its fields would no longer hold the number or the text.
        expect(written(items)).toStrictEqual(
            text('[5,{"money":5,"code":"a"}]'),
        );
        expect(
            items.toJson((_, value) =>
                value instanceof Money ? `${value} EUR` : value,
            ),
        ).toBe('["5 EUR",{"money":"5 EUR","code":"a"}]');
    });

    it("writes a boxed value as JSON.stringify() does", () => {
        const toJSON = function (this: unknown) {
            return this;
        };
        const boxed = [Object(5), Object("a"), Object(false)].map((value) =>
            Object.assign(value, { toJSON }),
        );
        const given = boxed.map((value) => ({ toJSON: () => value }));
        const items = { boxed, given };

        // JS-only: PHP has no boxed values.
        expect(JSON.stringify(items)).toBe(
            '{"boxed":[5,"a",false],"given":[5,"a",false]}',
        );
        expect(written(collect([items]))).toStrictEqual(
            text(`[${JSON.stringify(items)}]`),
        );

        const money = Object.assign(Object(5), {
            jsonSerialize: () => ({ amount: 5 }),
        });

        // What a toJSON() gives is an item like any other.
        expect(written(collect([{ toJSON: () => money }]))).toStrictEqual(
            text('[{"amount":5}]'),
        );
    });

    it("leaves an object below an item to its toJSON() in jsonSerialize()", () => {
        const order = { toJSON: () => ({ user }) };
        const answer = { user };

        class Order {
            toJSON() {
                return answer;
            }
        }

        const [item, holder, at] = collect([
            new Order(),
            { order },
            new Date(0),
        ]).jsonSerialize() as [unknown, { order: unknown }, unknown];

        // JS-only: PHP has no toJSON(). The item is converted, and an object further down is left as it is.
        expect(item).toBe(answer);
        expect(holder.order).toBe(order);
        expect(at).toBe("1970-01-01T00:00:00.000Z");
    });

    it("does not ask a list of a class for its toArray(), but an object that this one gives", () => {
        class ArrayableList extends Array<unknown> {
            toArray() {
                return ["other"];
            }
        }

        class Itself extends JsonableUser {
            override readonly toJson = undefined as never;

            toArray() {
                return this;
            }

            toJSON() {
                return { id: this.id };
            }
        }

        // JS-only: a PHP array is no object, and its toArray() gives no object.
        expect(collect([ArrayableList.of(1, 2)]).toJson()).toBe("[[1,2]]");
        expect(collect([new Itself(1)]).jsonSerialize()).toStrictEqual([
            { id: 1 },
        ]);
    });

    it("asks one method of an item, once, in jsonSerialize()", () => {
        const toJSON = vi.fn(function (this: unknown) {
            return this;
        });
        const itself = Object.assign(new Holder(user), { toJSON });
        const both = Object.assign(new Holder(user), {
            jsonSerialize(): unknown {
                return this;
            },
            toJSON: () => "toJSON",
        });
        const gives = { toArray: () => user };
        const arrayable = Object.assign(new Holder(1), gives);
        const items = collect([itself, both, arrayable]).jsonSerialize();

        // docs/php-parity/Collection/json-nested.json, "jsonSerialize-self-serializable-item"
        expect(items[1]).toBe(both);
        // JS-only: PHP has no toJSON(), and a toArray() there gives an array.
        expect(items[2]).toBe(user);
        expect(JSON.stringify(items[0])).toBe('{"held":{"token":"t","id":1}}');
        expect(toJSON).toHaveBeenCalledOnce();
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

describe("an object with a jsonSerialize() and a toJSON()", () => {
    class Both {
        jsonSerialize(): unknown {
            return "jsonSerialize";
        }

        toJSON(): unknown {
            return "toJSON";
        }
    }

    class JsonOver extends Both {
        override toJSON() {
            return ["toJSON"];
        }
    }

    class SerializeOver extends JsonOver {
        override jsonSerialize() {
            return "nearest";
        }
    }

    const ownJson = Object.assign(new SerializeOver(), {
        toJSON: () => ["own"],
    });
    const ownSerialize = Object.assign(new JsonOver(), {
        jsonSerialize: () => "own",
    });
    // Neither method is a member of anything on the prototype chain.
    const proxied = new Proxy(new (class {})(), {
        get: (_, key) =>
            key === "toJSON" || key === "jsonSerialize"
                ? () => ({ from: key })
                : undefined,
    });

    it.each<[name: string, value: object, json: string]>([
        ["jsonSerialize() on a tie", new Both(), '"jsonSerialize"'],
        ["a subclass's toJSON()", new JsonOver(), '["toJSON"]'],
        ["a subclass's jsonSerialize()", new SerializeOver(), '"nearest"'],
        ["its own toJSON()", ownJson, '["own"]'],
        ["its own jsonSerialize()", ownSerialize, '"own"'],
        ["jsonSerialize() behind a Proxy", proxied, '{"from":"jsonSerialize"}'],
    ])("is written through the nearer one: %s", (_, value, json) => {
        // JS-only: PHP has no toJSON(), so a class that overrides it alone means its JSON in JavaScript.
        expect(written(collect([value]))).toStrictEqual(text(`[${json}]`));
        expect(written(collect([{ a: [value] }]))).toStrictEqual(
            text(`[{"a":[${json}]}]`),
        );
        expect(JSON.stringify(collect([value]).jsonSerialize())).toBe(
            `[${json}]`,
        );
    });

    it("hides what a collection's toJSON() hides wherever the collection is", () => {
        const team = new PublicUsers([{ id: 1, token: "S" }]);

        // JS-only: PHP has no toJSON().
        for (const [held, json] of [
            [team, '[{"id":1}]'],
            [{ team }, '{"team":[{"id":1}]}'],
            [[[team]], '[[[{"id":1}]]]'],
            [new Map([["team", team]]), '{"team":[{"id":1}]}'],
            [new Holder(team), '{"held":[{"id":1}]}'],
            [new Serializable({ team }), '{"team":[{"id":1}]}'],
            [collect([team]), '[[{"id":1}]]'],
            [collect([{ team }]), '[{"team":[{"id":1}]}]'],
            [another.collect([{ team }]), '[{"team":[{"id":1}]}]'],
        ] as const) {
            expect(written(collect([held]))).toStrictEqual(text(`[${json}]`));
        }

        expect(collect([team]).jsonSerialize()).toStrictEqual([[{ id: 1 }]]);
    });

    it("asks a collection's toJSON() that gives a collection of its class once", () => {
        class Mapped extends Collection<Record<string, unknown>, number> {
            override toJSON(): unknown {
                return this.map(({ id }) => ({ id }));
            }
        }

        // JS-only: PHP has no toJSON().
        expect(
            collect([{ team: new Mapped([{ id: 1, token: "S" }]) }]).toJson(),
        ).toBe('[{"team":[{"id":1}]}]');
    });

    it("does not go through an overridden toJSON() in a collection's own toJson()", () => {
        const team = new PublicUsers([{ id: 1, token: "S" }]);

        class Counted extends Collection<unknown, number, "list"> {
            override toJSON(): unknown {
                return { count: this.count(), items: super.toJSON() };
            }
        }

        const counted = new Counted([{ user }]);

        // JS-only: as in PHP, toJson() writes jsonSerialize(), and only JSON.stringify() asks toJSON(), which may
        // therefore call either.
        expect(team.toJson()).toBe('[{"id":1,"token":"S"}]');
        expect(String(team)).toBe('[{"id":1,"token":"S"}]');
        expect(JSON.stringify(team)).toBe('[{"id":1}]');
        expect(counted.toJson()).toBe('[{"user":{"id":1}}]');
        expect(JSON.stringify(counted)).toBe(
            '{"count":1,"items":[{"user":{"id":1}}]}',
        );
        expect(collect([counted]).toJson()).toBe(
            '[{"count":1,"items":[{"user":{"id":1}}]}]',
        );
    });

    it("writes the fields of an object whose jsonSerialize() gives itself", () => {
        class Bare extends Collection<unknown, number, "list"> {
            override jsonSerialize(): never {
                return this as never;
            }
        }

        // JS-only: PHP writes the public properties, and a collection's are protected there.
        expect(JSON.parse(new Bare([{ user }]).toJson())).toMatchObject({
            items: [{ user: { id: 1 } }],
        });
        expect(
            JSON.parse(collect([{ bare: new Bare([user]) }]).toJson()),
        ).toMatchObject([{ bare: { items: [{ id: 1 }] } }]);
    });

    it("calls the jsonSerialize() of a list of a class", () => {
        const list = PublicList.of<unknown>(user, "hidden");

        // JS-only: an ArrayObject is what PHP has for a list with methods of its own.
        expect(written(collect([list, { list }]))).toStrictEqual(
            text('[[{"id":1}],{"list":[{"id":1}]}]'),
        );
        expect(collect([list]).jsonSerialize()).toStrictEqual([[user]]);
        expect(
            (collect([{ list }]).jsonSerialize() as [{ list: unknown }])[0]
                .list,
        ).toBe(list);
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
        const held = JSON.parse('{"__proto__":1}');
        Object.defineProperty(held, "__proto__", { value: user });

        // JS-only: these are keys like any other to PHP.
        expect(written(collect([data, map]))).toStrictEqual(
            text(
                '[{"__proto__":{"a":1},"constructor":2,"user":{"id":1}},{"__proto__":{"id":1},"constructor":2}]',
            ),
        );

        expect(collect([held]).toJson()).toBe('[{"__proto__":{"id":1}}]');

        const [copy, record, changed] = collect([
            data,
            map,
            held,
        ]).toJSON() as object[];

        expect(Object.getPrototypeOf(changed)).toBe(Object.prototype);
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
    it.each<[holder: string, hold: (held: unknown) => unknown]>([
        ["lists", (held) => [held]],
        ["Maps", (held) => new Map([[0, held]])],
        // Each has an item under index 1 only, so it is written as an object.
        [
            "lists with a missing index",
            (held) => Object.assign([], { 1: held }),
        ],
        ["objects with a toJSON()", (held) => ({ toJSON: () => [held] })],
        ["collections", (held) => collect([held])],
        ["another copy's collections", (held) => another.collect([held])],
        ["objects that serialize", (held) => new Serializable([held])],
        ["subclasses", (held) => new Listed([held])],
    ])("writes 512 levels, and refuses more, for %s", (_, hold) => {
        const deepest = collect([nest([], 510, hold)]);
        const deeper = collect([nest([], 511, hold)]);

        // docs/php-parity/Collection/json-nested.json, "toJson-512-levels", "toJson-512-collections"
        expect(deepest.toJson().replaceAll(/\{"1":|\}/g, "|")).toHaveLength(
            1024,
        );
        expect(JSON.stringify(deepest)).toBe(deepest.toJson());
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

    it.each<[name: string, hold: (held: unknown) => unknown]>([
        ["lists", (held) => [held]],
        ["Maps", (held) => new Map([[0, held]])],
    ])("gives more than 512 levels of %s in jsonSerialize()", (_, hold) => {
        const deep = nest([], 598, hold);

        // docs/php-parity/Collection/json-depth.json, "jsonSerialize-600-levels"
        for (const item of [deep, new Serializable(deep)]) {
            expect(
                JSON.stringify(collect([item]).jsonSerialize()),
            ).toHaveLength(1200);
        }
    });

    it("gives more than 512 levels of collections in jsonSerialize()", () => {
        const deep = nest([], 598, (held) => collect([held]));

        // docs/php-parity/Collection/json-depth.json, "jsonSerialize-600-collections"
        expect(JSON.stringify(collect([deep]).jsonSerialize())).toHaveLength(
            1200,
        );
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

    it("shows no hidden field of a container that is held twice, once past 512 levels", () => {
        const list = (held: unknown) => [held];
        const shared = [user, nest([user], 299, list)];
        const deepest = nest(shared, 212, list);
        const cycle: unknown[] = [];
        cycle.push(cycle);
        const cut = (_: string, value: unknown) =>
            Array.isArray(value) && value[0] === value ? "cycle" : value;

        // JS-only: PHP refuses each of them. Where the walk comes to the container again, it is converted already.
        for (const json of [
            collect([shared, deepest]).toJson(),
            collect([shared, cycle, deepest]).toJson(cut),
        ]) {
            expect(json.match(/"id":1/g)).toHaveLength(4);
            expect(json).not.toContain("token");
        }

        // docs/php-parity/Collection/json-nested.json, "toJson-513-levels"
        expect(() => collect([deepest]).toJson()).toThrow("512 levels");
    });

    it("counts the levels of what an item's toArray() gives", () => {
        const itemOf = (levels: number) => ({
            item: Object.assign(new Holder(1), {
                toArray: () => nest([], levels, (held) => [held]),
            }),
        });

        // docs/php-parity/Collection/json-nested.json, "toJson-512-levels", "toJson-513-levels"
        expect(collect(itemOf(510)).toJson()).toHaveLength(
            '{"item":}'.length + 1022,
        );
        expect(() => collect(itemOf(511)).toJson()).toThrow("512 levels");
    });

    it("counts the levels above a method that starts a walk, but not above a text", () => {
        const deep = nest([], 299, (held) => [held]);
        const below = (methods: object) =>
            nest(Object.assign(new Holder(1), methods), 300, (a) => [a]);
        const itemsOf = () => collect([deep]);

        // JS-only: the walk of a method that comes back to its own object has to end.
        expect(() =>
            collect([
                below({ jsonSerialize: () => itemsOf().toJSON() }),
            ]).toJson(),
        ).toThrow("512 levels");
        // Laravel encodes such a text by itself, with 512 levels of its own.
        expect(
            JSON.parse(
                collect([
                    below({ jsonSerialize: () => itemsOf().toJson() }),
                ]).toJson(),
            ).flat(Infinity),
        ).toStrictEqual([itemsOf().toJson()]);
    });

    it.each<[method: string, methods: (items: () => unknown) => object]>([
        ["jsonSerialize()", (items) => ({ jsonSerialize: items })],
        ["toJSON()", (items) => ({ toJSON: items })],
        ["toArray()", (items) => ({ toArray: items })],
    ])(
        "refuses more than 512 levels before they fill the stack, where %s starts a walk",
        (_, methods) => {
            const nested = nest(1, 30, (held) => {
                const items = collect([nest(held, 500, (a) => [a])]);
                const item = methods(() => items.toJSON());

                return collect([Object.assign(new Holder(1), item)]);
            });

            // JS-only: Laravel gives false there, which is no text.
            expect(() => collect([nested]).toJson()).toThrow("512 levels");
        },
    );

    it("starts at no level again after an error", () => {
        const error = new Error("mine");
        const thrower = Object.assign(new Holder(1), {
            jsonSerialize: () => {
                throw error;
            },
        });
        const list = (held: unknown) => [held];
        const deepest = collect([nest([], 510, list)]);
        const tooDeep = collect([nest([], 600, list)]);

        for (const fail of [
            () => collect([nest(thrower, 300, list)]).toJson(),
            () => collect([thrower]).jsonSerialize(),
            () => tooDeep.toJson(),
            () => JSON.stringify(tooDeep),
        ]) {
            expect(fail).toThrow();

            // docs/php-parity/Collection/json-nested.json, "toJson-512-levels"
            expect(deepest.toJson()).toHaveLength(1024);
        }
    });

    it("starts at its own level again after an error that a method catches", () => {
        const list = (held: unknown) => [held];
        const thrower = Object.assign(new Holder(1), {
            jsonSerialize() {
                throw new Error("mine");
            },
        });
        const jsonSerialize = vi.fn(() => {
            try {
                collect([nest(thrower, 300, list)]).toJSON();
            } catch {
                // The walk below must not go on where this one failed.
            }

            return collect([nest(1, 300, list)]).toJSON();
        });
        const careful = Object.assign(new Holder(1), { jsonSerialize });

        // JS-only: PHP keeps no level between two calls of json_encode().
        expect(collect([careful]).toJSON()).toStrictEqual([nest(1, 301, list)]);
        // A level that is too high ends the first walk, and the second one asks again.
        expect(jsonSerialize).toHaveBeenCalledOnce();
    });

    it("counts no level for the way back of a cycle", () => {
        const first: unknown[] = [];
        first.push(nest(first, 510, (held) => [held]));

        // JS-only: PHP refuses a cycle.
        expect(() => collect([first]).toJson()).toThrow("circular structure");
        expect(() => collect([[first]]).toJson()).toThrow("512 levels");
    });
});

describe("a circular structure", () => {
    /** A node of a tree, which knows its parent. */
    interface Node {
        id: number;
        parent?: unknown;
        children?: unknown;
        [key: string]: unknown;
    }

    /** Make a tree of a root and two children, each with the given fields. */
    const treeOf = (
        fields: () => object = () => ({}),
        hold: (children: Node[]) => unknown = (children) => children,
    ) => {
        const root: Node = { id: 1, ...fields() };
        root.children = hold(
            [2, 3].map((id) => ({ id, parent: root, ...fields() })),
        );

        return root;
    };

    const withoutParent = (key: string, value: unknown) =>
        key === "parent" ? undefined : value;

    /** The replacer that MDN gives for circular structures. */
    const getCircularReplacer = () => {
        const seen = new WeakSet();

        return (_: string, value: unknown) => {
            if (typeof value === "object" && value !== null) {
                if (seen.has(value)) {
                    return undefined;
                }

                seen.add(value);
            }

            return value;
        };
    };

    const tree = '{"id":1,"children":[{"id":2},{"id":3}]}';

    it("is written when a replacer cuts it", () => {
        const root = treeOf();
        const trees = collect([root]);

        // JS-only: PHP has no replacer. A cycle is JSON.stringify()'s to refuse, once its replacer was asked.
        expect(trees.toJson(withoutParent)).toBe(`[${tree}]`);
        expect(collect(root).toJson(withoutParent)).toBe(tree);
        expect(trees.toJson(["id"])).toBe('[{"id":1}]');
        expect(trees.toJson(["id", "children"])).toBe(`[${tree}]`);
        expect(trees.toPrettyJson(withoutParent, 0)).toBe(`[${tree}]`);
        expect(trees.toPrettyJson(["id"])).toBe(
            '[\n    {\n        "id": 1\n    }\n]',
        );
        expect(JSON.stringify(trees, withoutParent)).toBe(`[${tree}]`);
        expect(JSON.stringify({ state: trees }, getCircularReplacer())).toBe(
            `{"state":[${tree}]}`,
        );
    });

    it.each<[name: string, hold: (children: Node[]) => unknown]>([
        ["a list", (children) => children],
        ["a Map", (children) => new Map(children.entries())],
        ["a collection", (children) => collect(children)],
        ["a collection in a list", (children) => [collect(children)]],
        [
            "a list with a missing index",
            (children) => Object.assign([], { 1: children }),
        ],
        ["an object of a class", (children) => new Holder(children)],
        ["a stable jsonSerialize()", (children) => new Serializable(children)],
    ])("shows a replacer no field that is left out, through %s", (_, hold) => {
        const hidden = () => ({
            user,
            map: new UserMap([
                ["id", 1],
                ["token", "t"],
            ]),
            safe: new SafeUser(1),
            order: { toJSON: () => ({ user }) },
            shown: publicUserOf({ Collection }),
        });
        const root = treeOf(hidden, hold);

        const trees = collect([root]);
        // It cuts the cycle one level later, so that it shows the root again.
        const showParent = (key: string, value: unknown) =>
            key === "parent"
                ? { ...(value as Node), children: undefined }
                : value;

        // JS-only: PHP has no replacer.
        for (const json of [
            trees.toJson(showParent),
            JSON.stringify([trees], showParent),
            JSON.stringify([trees], getCircularReplacer()),
        ]) {
            expect(json).toContain('"user":{"id":1}');
            expect(json).toContain('"order":{"user":{"id":1}}');
            expect(json).not.toContain("token");
        }

        expect(trees.toJson(showParent)).toContain('"parent":{"id":1,"user":');
    });

    it("gives a replacer one object for one object", () => {
        const root = treeOf(() => ({ map: new Map([["a", user]]) }));
        const parents = new Set<unknown>();
        const children: unknown[] = [];

        collect([root]).toJson((key, value) => {
            if (key === "0" || key === "1") {
                children.push(value);
            }

            return key === "parent" ? void parents.add(value) : value;
        });

        // JS-only: PHP has no replacer, which may cut a cycle at an object that it has seen.
        expect(parents.size).toBe(1);
        expect(children[0]).toBe([...parents][0]);
    });

    it("asks an object once for a container that a replacer sees twice", () => {
        const toJSON = vi.fn(() => ({ id: 1 }));
        const shared = { model: { toJSON } };
        const models = new Set<unknown>();
        const shown = collect([treeOf(), shared, shared]).toJSON();
        toJSON.mockClear();

        const json = JSON.stringify(shown, (key, value) => {
            if (key === "model") {
                models.add(value);
            }

            return withoutParent(key, value);
        });

        // JS-only: PHP has no replacer.
        expect(json).toBe(`[${tree},{"model":{"id":1}},{"model":{"id":1}}]`);
        expect(models.size).toBe(1);
        expect(toJSON).toHaveBeenCalledOnce();
    });

    it("keeps the class and the order of what it holds", () => {
        const holder = new Holder(undefined);
        const map = new Map<number, unknown>([
            [2, holder],
            [0, user],
        ]);
        Object.assign(holder, { held: map });

        // JS-only: PHP has no replacer.
        expect(
            collect([map]).toJson((_, value) =>
                value instanceof Holder ? "a holder" : value,
            ),
        ).toBe('[{"2":"a holder","0":{"id":1}}]');
    });

    it("leaves what holds no object as it is", () => {
        const leaf = new Holder(1);
        const list = [1, 2];
        const root = treeOf(() => ({
            boxed: Object(5),
            set: new Set([1]),
            leaf,
            list,
        }));
        const seen: unknown[] = [];
        const fields = '"boxed":5,"set":[1],"leaf":{"held":1},"list":[1,2]';

        // JS-only: PHP has none of these. A copy of a Set or of a boxed value would no longer be one.
        expect(
            collect([root]).toJson((key, value) => {
                seen.push(value);

                return value instanceof Set
                    ? [...value]
                    : withoutParent(key, value);
            }),
        ).toBe(
            `[{"id":1,${fields},"children":[{"id":2,${fields}},{"id":3,${fields}}]}]`,
        );
        expect(seen).toContain(leaf);
        expect(seen).toContain(list);
    });

    it("is refused by JSON.stringify() without one, and at once", () => {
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
            for (const write of [
                () => collect([circular]).toJson(),
                () => collect([{ circular }]).toJson(),
                () => JSON.stringify(collect([circular])),
            ]) {
                expect(write).toThrow(TypeError);
                expect(write).toThrow("circular structure");
            }
        }

        expect(() => itself.toJson()).toThrow("circular structure");
    });

    it("stays circular in jsonSerialize()", () => {
        const root = treeOf(() => ({ map: new Map([[0, user]]) }));
        const [copy] = collect([root]).jsonSerialize() as [
            Node & { children: Node[] },
        ];

        // docs/php-parity/Collection/json-nested.json, "jsonSerialize-circular-objects"
        expect(copy.children[0]?.parent).toBe(copy);
        expect(copy.children[1]?.parent).toBe(copy);
        expect(copy["map"]).toStrictEqual([user]);
        expect(root["map"]).toBeInstanceOf(Map);
        // The objects of a class stay as they are, whatever they hold.
        const first = new Holder(1);
        Object.assign(first, { held: new Holder(first) });
        expect(collect([first]).jsonSerialize()).toStrictEqual([first]);
    });

    it("does not walk twice as often for each collection that starts a walk", () => {
        const calls = vi.fn(() => 1);
        const itself: Record<string, unknown> = {};
        itself["parent"] = itself;
        const nested = nest(
            Object.assign(new Holder(1), { jsonSerialize: calls }),
            12,
            (held) => new Page([held, itself] as never),
        );

        // JS-only: a page calls super.jsonSerialize(), which has to walk a circular structure a second time.
        expect(collect([nested]).toJson(withoutParent)).toContain("[1,{}]");
        expect(calls.mock.calls.length).toBeLessThan(20);
    });

    it("lets the error of an object's own method through", () => {
        const errors = [
            new TypeError("mine"),
            new RangeError("Maximum call stack size exceeded"),
        ];

        // JS-only: PHP gives Laravel's caller the exception of a jsonSerialize() too.
        for (const error of errors) {
            const jsonSerialize = vi.fn(() => {
                throw error;
            });
            const thrower = Object.assign(new Holder(1), { jsonSerialize });

            expect(() => collect([thrower]).jsonSerialize()).toThrow(error);
            expect(jsonSerialize).toHaveBeenCalledOnce();
            // Once more in the first walk of a text, and once when JSON.stringify() asks: a replacer may leave it out.
            expect(() => collect([{ thrower }]).toJson()).toThrow(error);
            expect(jsonSerialize).toHaveBeenCalledTimes(3);
        }

        // A collection that is refused inside a jsonSerialize() is an error of that method too.
        const deep = collect([nest([], 511, (held) => [held])]);
        const jsonSerialize = vi.fn(() => deep.toJSON());
        const holder = Object.assign(new Holder(1), { jsonSerialize });

        expect(() => collect([{ holder }]).toJson()).toThrow("512 levels");
        // Once in the first walk, and once when JSON.stringify() asks.
        expect(jsonSerialize).toHaveBeenCalledTimes(2);
    });
});

describe("a cycle through a method that gives a new object each time", () => {
    /** A model that leads to another one, and leaves its token out. */
    class Model {
        token = "t";
        other: unknown;

        constructor(readonly id: number) {}

        protected shown() {
            const { token: _, ...shown } = this;

            return shown;
        }
    }

    class JsonModel extends Model {
        toJSON(): unknown {
            return this.shown();
        }
    }

    class SerializableModel extends Model {
        jsonSerialize(): unknown {
            return this.shown();
        }
    }

    /** A model whose toJSON() gives another one of its class. */
    class CloningModel extends Model {
        toJSON(): unknown {
            return Object.assign(
                Object.create(CloningModel.prototype),
                this.shown(),
            );
        }
    }

    class ArrayableModel extends Model {
        toArray() {
            return { id: this.id, other: collect([this.other]) };
        }
    }

    /** A collection that writes itself as a paginator does. */
    class Paginated extends Collection<unknown, number, "list"> {
        override jsonSerialize() {
            return { data: super.jsonSerialize() } as never;
        }
    }

    /** Let two models lead to each other. */
    const linked = <TModel extends Model>(first: TModel, second: TModel) => {
        first.other = second;
        second.other = first;

        return first;
    };

    /** A collection whose toJSON() writes it as a paginator does. */
    class Wrapped extends Collection<unknown, number, "list"> {
        override toJSON() {
            return { data: super.toJSON() };
        }
    }

    /** A collection with both methods, of which the toJSON() is nearer. */
    class Both extends Paginated {
        override toJSON() {
            return { json: super.toJSON() };
        }
    }

    /** Make a team whose users lead back to it, and to the collection that holds them. */
    const teamOf = (Users: typeof Paginated | typeof Wrapped) => {
        const team: { id: number; users?: Collection<unknown> } = { id: 1 };
        const users = new Users([
            Object.assign(new SerializableModel(2), { other: team }),
            { id: 3, other: team },
        ]);
        users.push(Object.assign(new JsonModel(4), { other: users }));
        team.users = users;

        return { team, users };
    };

    const usersJson = '[{"id":2},{"id":3},{"id":4}]';

    const cut = (key: string, value: unknown) =>
        key === "other" ? undefined : value;

    it.each<[name: string, first: object, json: string]>([
        ["toJSON()", linked(new JsonModel(1), new JsonModel(2)), '{"id":1}'],
        [
            "jsonSerialize()",
            linked(new SerializableModel(1), new SerializableModel(2)),
            '{"id":1}',
        ],
        [
            "both",
            linked<Model>(new JsonModel(1), new SerializableModel(2)),
            '{"id":1}',
        ],
        [
            "a toJSON() that gives its own class",
            linked(new CloningModel(1), new CloningModel(2)),
            '{"id":1}',
        ],
        [
            "a subclass's jsonSerialize()",
            teamOf(Paginated).team,
            `{"id":1,"users":{"data":${usersJson}}}`,
        ],
        [
            "a subclass's toJSON()",
            teamOf(Wrapped).team,
            `{"id":1,"users":{"data":${usersJson}}}`,
        ],
        [
            "a subclass's toJSON() that asks its jsonSerialize()",
            teamOf(Both).team,
            `{"id":1,"users":{"json":{"data":${usersJson}}}}`,
        ],
    ])("is written when a replacer cuts it: %s", (_, first, json) => {
        const items = collect([first, { first }]);
        const cutText = `[${json},{"first":${json}}]`;
        const keys = ["first", "id", "users", "data", "json"];

        // JS-only: PHP has no replacer.
        expect(items.toJson(cut)).toBe(cutText);
        expect(items.toJson(keys)).toBe(cutText);
        expect(items.toPrettyJson(cut, 0)).toBe(cutText);
        expect(JSON.stringify({ items }, cut)).toBe(`{"items":${cutText}}`);
        expect(JSON.stringify(items, keys)).toBe(cutText);
        // JS-only: Laravel gives false there, which is no text.
        expect(() => items.toJson()).toThrow(TypeError);
        expect(() => JSON.stringify(items)).toThrow(TypeError);
    });

    it.each<[method: string, users: Collection<unknown>, toJson: string]>([
        ["jsonSerialize()", teamOf(Paginated).users, `{"data":${usersJson}}`],
        // Its own toJson() does not go through a toJSON().
        ["toJSON()", teamOf(Wrapped).users, usersJson],
    ])(
        "is written when a replacer cuts it, from a collection whose %s calls that of its parent",
        (_, users, toJson) => {
            const keys = ["id", "data"];

            // JS-only: PHP has no replacer.
            expect(users.toJson(cut)).toBe(toJson);
            expect(users.toJson(keys)).toBe(toJson);
            expect(JSON.stringify(users, cut)).toBe(`{"data":${usersJson}}`);
            expect(JSON.stringify(users, keys)).toBe(`{"data":${usersJson}}`);
            // JS-only: Laravel gives false there, which is no text.
            expect(() => users.toJson()).toThrow(TypeError);
            expect(() => JSON.stringify(users)).toThrow(TypeError);
        },
    );

    it.each<[method: string, methods: (other: () => unknown) => object]>([
        [
            "toJSON()",
            (other) => ({ toJSON: () => ({ id: 1, other: other() }) }),
        ],
        [
            "jsonSerialize()",
            (other) => ({ jsonSerialize: () => ({ id: 1, other: other() }) }),
        ],
        [
            "toArray()",
            (other) => ({ toArray: () => ({ id: 1, other: other() }) }),
        ],
    ])(
        "is written when a replacer cuts it, where an item's %s converts a collection",
        (_, methods) => {
            const circleOf = (Items: typeof Wrapped | typeof Paginated) => {
                const items: Collection<unknown> = new Items([]);
                const item = methods(() => collect([items]).toJSON());
                items.push(Object.assign(new Holder(undefined), item));

                return collect([items]);
            };

            // JS-only: PHP has no replacer.
            for (const Items of [Paginated, Wrapped, Both]) {
                const circle = circleOf(Items);

                expect(circle.toJson(cut)).toContain('[{"id":1}]');
                expect(JSON.stringify(circle, cut)).toBe(circle.toJson(cut));
            }

            // JS-only: Laravel gives false there, which is no text.
            expect(() => circleOf(Paginated).toJson()).toThrow("512 levels");
        },
    );

    it("is written when a replacer cuts it, from a collection that serializes as itself", () => {
        class Itself extends Collection<unknown, number, "list"> {
            override jsonSerialize() {
                return this as never;
            }
        }

        class Named extends Itself {
            override toJSON() {
                return { itself: super.toJSON() };
            }
        }

        for (const Items of [Itself, Named]) {
            const items = new Items([]);
            items.push(Object.assign(new JsonModel(1), { other: items }));

            // JS-only: PHP has no replacer.
            expect(JSON.stringify(items, cut)).toContain('[{"id":1}]');
            expect(collect([items]).toJson(cut)).toContain('[{"id":1}]');
            expect(() => JSON.stringify(items)).toThrow(TypeError);
        }
    });

    it("keeps the level of a method that starts one walk after another", () => {
        const list = (held: unknown) => [held];
        const jsonSerialize = vi.fn(() => {
            collect([nest(user, 300, list)]).toJSON();

            return collect([nest(1, 300, list)]).toJSON();
        });

        class Twice extends Wrapped {
            override toJSON() {
                collect([user]).toJSON();

                return super.toJSON();
            }
        }

        // The end of the first walk is not where the second one starts.
        expect(collect([new Serializable(1), { jsonSerialize }]).toJson()).toBe(
            "[1,{}]",
        );
        const holder = Object.assign(new Holder(1), { jsonSerialize });
        expect(collect([holder]).toJson()).toHaveLength(605);
        expect(jsonSerialize).toHaveBeenCalledOnce();
        // JS-only: PHP has no replacer. The cycle reaches the limit, though a walk ends before each of its rounds.
        expect(JSON.stringify(teamOf(Twice).users, cut)).toBe(
            `{"data":${usersJson}}`,
        );
    });

    it.each<[method: string, methods: (other: () => unknown) => object]>([
        ["toJSON()", (other) => ({ toJSON: other })],
        ["jsonSerialize()", (other) => ({ jsonSerialize: other })],
        ["toArray()", (other) => ({ toArray: other })],
    ])(
        "gives up early where each round of a cycle starts a walk in %s",
        (_, methods) => {
            const calls = vi.fn(() => ({
                id: 1,
                other: collect([item]).toJSON(),
            }));
            const item = Object.assign(new Holder(1), methods(calls));

            // JS-only: PHP has no replacer. 512 levels of such rounds would fill the stack.
            expect(collect([item]).toJson(cut)).toBe('[{"id":1}]');
            expect(calls.mock.calls.length).toBeLessThan(100);
        },
    );

    it.each([1, 31, 32, 33, 34, 200])(
        "writes %i collections inside each other that start a walk each",
        (times) => {
            const json = `${'{"data":['.repeat(times)}1${"]}".repeat(times)}`;
            const nested = (Items: typeof Wrapped | typeof Paginated) =>
                nest(1, times, (held) => new Items([held])) as Collection<1>;

            // JS-only: PHP has no toJSON(), and the limit of 32 walks inside each other is this port's own.
            expect(JSON.stringify(nested(Wrapped))).toBe(json);
            expect(collect([nested(Wrapped)]).toJson()).toBe(`[${json}]`);
            expect(nested(Paginated).toJson()).toBe(json);
            expect(JSON.stringify(nested(Paginated).jsonSerialize())).toBe(
                json,
            );
        },
    );

    it("asks each of 32 collections inside each other once", () => {
        const calls = vi.fn();

        class Counted extends Wrapped {
            override toJSON() {
                calls();

                return super.toJSON();
            }
        }

        JSON.stringify(nest(1, 32, (held) => new Counted([held])));

        // JS-only: PHP has no toJSON(). Only past 32 of them does the walk start again.
        expect(calls).toHaveBeenCalledTimes(32);
    });

    class Tree extends Holder {
        jsonSerialize() {
            try {
                return { tree: collect([this.held]).toJson(cut) };
            } catch {
                return "caught";
            }
        }
    }

    const circle: Record<string, unknown> = { id: 1 };
    circle["other"] = circle;

    it("gives a method that catches errors the text that it gets by itself", () => {
        const list = (held: unknown) => [held];
        const deep = nest([new Tree(nest(1, 300, list))], 299, list);

        // JS-only: PHP has no replacer.
        expect(collect([new Tree(circle)]).toJson()).toBe(
            '[{"tree":"[{\\"id\\":1}]"}]',
        );
        // docs/php-parity/Collection/json-nested.json, "toJson-512-levels": each text has levels of its own.
        expect(collect([deep]).toJson()).toBe(
            `${"[".repeat(301)}{"tree":"${"[".repeat(301)}1${"]".repeat(301)}"}${"]".repeat(301)}`,
        );
    });

    it.each<[method: string, read: (items: Collection<Tree>) => unknown]>([
        ["toJSON()", (items) => items.toJSON()],
        ["jsonSerialize()", (items) => items.jsonSerialize()],
        ["toJson()", (items) => JSON.parse(items.toJson())],
    ])(
        "lets a method keep the answer of %s only when it is the one that it gets by itself",
        (_, read) => {
            const items = collect([new Tree(circle)]);
            let kept: unknown;
            const jsonSerialize = () => (kept ??= read(items));
            const keeper = Object.assign(new Holder(1), { jsonSerialize });

            // JS-only: PHP has no replacer. An item of the kept answer catches the error of the first walk.
            expect(collect([keeper]).toJson()).toBe(
                '[[{"tree":"[{\\"id\\":1}]"}]]',
            );
        },
    );

    it("gives a method that catches the error of a deep structure the one that toJson() throws", () => {
        const deep = collect([nest([], 600, (held) => [held])]);
        const caught = new Set<string>();
        const jsonSerialize = () => {
            try {
                return deep.toJson();
            } catch (error) {
                caught.add(String(error));

                return "caught";
            }
        };
        const holder = Object.assign(new Holder(1), { jsonSerialize });

        // JS-only: Laravel gives false there, which is no text.
        expect(collect([holder]).toJson()).toBe('["caught"]');
        expect([...caught]).toStrictEqual([
            "TypeError: Maximum stack depth exceeded: JSON holds at most 512 levels.",
        ]);
    });

    it("gives a method that reads super.toJSON() what is written of each item", () => {
        class Ids extends Collection<unknown, number, "list"> {
            override toJSON() {
                return (super.toJSON() as Array<{ id: number }>).map(
                    ({ id }) => id,
                );
            }
        }

        const first = linked(new JsonModel(1), new JsonModel(2));
        const ids = new Ids([user, new JsonModel(2), new ArrayableUser(3)]);

        // JS-only: PHP has no replacer. The cycle beside the collection changes nothing in it.
        expect(collect([{ first, ids }]).toJson(cut)).toBe(
            '[{"first":{"id":1},"ids":[1,2,3]}]',
        );
    });

    it("shows no field that is left out when a text is asked for again after an error", () => {
        const deep = { held: { user } };
        const chain = nest(deep, 507, (held) => [held]);
        const first = linked(new JsonModel(1), new JsonModel(2));
        const shown = collect([
            { chain: [{ toJSON: () => [chain] }], first },
            { toJSON: () => ({ deep }) },
        ]).toJSON();

        // JS-only: PHP has no replacer. The error comes from a level above the user.
        expect(() => JSON.stringify(shown)).toThrow("512 levels");
        expect(
            JSON.stringify(shown, (key, value) =>
                key === "chain" ? 0 : cut(key, value),
            ),
        ).toBe(
            '[{"chain":0,"first":{"id":1}},{"deep":{"held":{"user":{"id":1}}}}]',
        );
    });

    it.each<[name: string, make: (fail: () => void) => object]>([
        [
            "a getter",
            (fail) => ({
                get id() {
                    return fail();
                },
            }),
        ],
        [
            "a Map's iterator",
            (fail) =>
                Object.assign(new Map(), {
                    [Symbol.iterator]: () => [fail()].entries(),
                }),
        ],
    ])(
        "shows no field that is left out when a text is asked for again after the error of %s",
        (_, make) => {
            const fail = vi.fn().mockImplementationOnce(() => {
                throw new Error("mine");
            });
            const first = linked(new JsonModel(1), new JsonModel(2));
            const held = { broken: make(fail), user };
            const shown = collect([
                first,
                { toJSON: () => ({ held }) },
            ]).toJSON();

            // JS-only: PHP has no replacer. The error comes before the walk gets to the user.
            expect(() => JSON.stringify(shown, cut)).toThrow("mine");
            expect(
                JSON.stringify(shown, (key, value) =>
                    key === "broken" ? 0 : cut(key, value),
                ),
            ).toBe('[{"id":1},{"held":{"broken":0,"user":{"id":1}}}]');
        },
    );

    it("is written when a replacer cuts it: an item's toArray()", () => {
        const first = linked(new ArrayableModel(1), new ArrayableModel(2));

        // JS-only: PHP has no replacer.
        expect(collect([first]).toJson(cut)).toBe('[{"id":1}]');
        expect(() => collect([first]).toJson()).toThrow("512 levels");
    });

    it("shows no field that is left out, however far a replacer goes", () => {
        const first = linked<Model>(new JsonModel(1), new SerializableModel(2));
        const fields = {
            user,
            map: new Map([["a", user]]),
            safe: new SafeUser(1),
        };
        Object.assign(first, fields);
        let left = 5;

        // JS-only: PHP has no replacer.
        const json = collect([{ first }]).toJson((key, value) =>
            key === "other" && left-- === 0 ? undefined : value,
        );

        expect(json.match(/"other"/g)).toHaveLength(5);
        expect(json.match(/"map":\{"a":\{"id":1\}\}/g)).toHaveLength(3);
        expect(json).not.toContain("token");
    });

    it("asks each object as JSON.stringify() does", () => {
        const at = new Date(0);
        const asked: unknown[] = [];
        const dated = { toJSON: () => at };
        const keyed = new Serializable({
            toJSON: (key: unknown) => (asked.push(key), 1),
        });
        const node = {
            toJSON(key: string) {
                asked.push(key);

                return { at, dated, list: [keyed], child: node, last: 1 };
            },
        };
        const seen: unknown[] = [];
        const shown = collect([{ node }]).toJSON();
        asked.length = 0;

        // JS-only: PHP has neither a toJSON() nor a replacer.
        const json = JSON.stringify(shown, function (key, value) {
            if (key === "at") {
                seen.push((this as Record<string, unknown>)[key]);
            }

            return key === "child" ? undefined : value;
        });
        const time = '"1970-01-01T00:00:00.000Z"';

        expect(json).toBe(
            `[{"node":{"at":${time},"dated":${time},"list":[1],"last":1}}]`,
        );
        expect(seen).toStrictEqual([at]);
        // JSON.stringify() asks before its replacer cuts, and nothing asks ahead of it. Each key is text.
        // An object whose toJSON() gives no object is asked twice, as it stays in place for the replacer.
        expect(asked).toStrictEqual(["node", "0", "0", "child"]);
    });

    it("asks a Date for its jsonSerialize()", () => {
        class Day extends Date {
            jsonSerialize() {
                return "1970-01-01";
            }
        }

        const first = linked(new JsonModel(1), new JsonModel(2));

        // JS-only: PHP has no replacer. A Date without a jsonSerialize() is left to JSON.stringify().
        expect(collect([{ first, day: new Day(0) }]).toJson(cut)).toBe(
            '[{"first":{"id":1},"day":"1970-01-01"}]',
        );
    });

    it("is written for a collection whose jsonSerialize() gives such an object", () => {
        class First extends Collection<unknown, number, "list"> {
            override jsonSerialize(): never {
                return this.first() as never;
            }
        }

        const first = new First([linked(new JsonModel(1), new JsonModel(2))]);

        // JS-only: PHP has no replacer.
        expect(first.toJson(cut)).toBe('{"id":1}');
        expect(JSON.stringify(first, cut)).toBe('{"id":1}');
    });

    it("asks for no more than a replacer lets through when all objects name each other", () => {
        const calls = vi.fn(() => {
            if (calls.mock.calls.length > 20_000) {
                throw new Error("too many calls");
            }
        });

        class Counted extends Paginated {
            override jsonSerialize() {
                calls();

                return super.jsonSerialize();
            }
        }

        const posts = Array.from({ length: 12 }, (_, id) => ({ id, tags: {} }));
        const tags = posts.map(({ id }) => ({ id, posts: new Counted(posts) }));

        for (const post of posts) {
            post.tags = new Counted(tags);
        }

        // JS-only: a walk over each path between them would never end.
        expect(collect([posts[0]]).toJson(["id"])).toBe('[{"id":0}]');
        expect(() => collect([posts[0]]).toJson()).toThrow(TypeError);
    });

    it("follows no other path once it gives up, also when a method catches the error", () => {
        let calls = 0;

        class Careful extends Wrapped {
            override toJSON() {
                calls++;

                try {
                    return calls > 20_000 ? { data: 0 } : super.toJSON();
                } catch {
                    return { data: "caught" };
                }
            }
        }

        const posts = Array.from({ length: 12 }, (_, id) => ({ id, tags: {} }));
        const tags = posts.map(({ id }) => ({ id, posts: new Careful(posts) }));

        for (const post of posts) {
            post.tags = new Careful(tags);
        }

        // JS-only: PHP has no replacer. JSON.stringify() asks for the tags of the post before its replacer cuts them.
        expect(collect([posts[0]]).toJson(["id"])).toBe('[{"id":0}]');
        expect(calls).toBeLessThan(100);
    });

    it("does not walk twice as often for each collection that calls super.toJSON()", () => {
        const calls = vi.fn();

        class Counted extends Wrapped {
            override toJSON() {
                calls();

                return super.toJSON();
            }
        }

        const first = linked(new JsonModel(1), new JsonModel(2));
        const nested = nest(first, 12, (held) => new Counted([{ held }]));

        // JS-only: each of them starts a walk of its own, which cannot end either.
        expect(collect([nested]).toJson(cut)).toContain('[{"held":{"id":1}}]');
        expect(calls.mock.calls.length).toBeLessThan(200);
    });

    it("is refused at 512 levels when each answer is another object", () => {
        class Deeper {
            jsonSerialize() {
                return { next: new Deeper() };
            }
        }

        // JS-only: Laravel gives false there, which is no text.
        expect(() => collect([new Deeper()]).toJson()).toThrow(TypeError);
        expect(() => collect([new Deeper()]).toJson()).toThrow("512 levels");
    });
});

describe("what a replacer leaves out", () => {
    const withoutLinks = (key: string, value: unknown) =>
        key === "prev" || key === "next" ? undefined : value;

    /** Rows that each hold the one before and the one after, as those of a linked list do. */
    const linkedRows = (count: number) => {
        const rows = Array.from({ length: count }, (_, id) => ({ id }));

        for (const [index, row] of rows.entries()) {
            Object.assign(row, {
                prev: rows[index - 1],
                next: rows[index + 1],
            });
        }

        return rows;
    };

    const idsJson = (count: number) =>
        JSON.stringify(Array.from({ length: count }, (_, id) => ({ id })));

    it("may link more than 512 objects", () => {
        const rows = linkedRows(600);
        const users = Array.from({ length: 300 }, (_, id) => ({ id }));

        for (const { id } of users) {
            const friends = Array.from(
                { length: 8 },
                (_, friend) => users[(id * 7 + friend * 13 + 1) % 300],
            );
            Object.assign(users[id] as object, { friends });
        }

        // JS-only: PHP has no replacer.
        expect(collect(rows).toJson(["id"])).toBe(idsJson(600));
        expect(collect(rows).toJson(withoutLinks)).toBe(idsJson(600));
        expect(JSON.stringify({ rows: collect(rows) }, ["rows", "id"])).toBe(
            `{"rows":${idsJson(600)}}`,
        );
        expect(collect(users).toJson(["id"])).toBe(idsJson(300));
        // docs/php-parity/Collection/json-nested.json, "toJson-circular-objects"
        expect(() => collect(rows).toJson()).toThrow("circular structure");
    });

    it.each(["toJSON", "jsonSerialize", "toArray"])(
        "may throw in its %s()",
        (method) => {
            const error = new Error("mine");
            const bad = Object.assign(new Holder(1), {
                [method]: () => {
                    throw error;
                },
            });
            const items = collect([{ id: 1, held: { list: collect([bad]) } }]);

            // JS-only: PHP has no replacer, and gives the caller the exception of a jsonSerialize() too.
            expect(items.toJson(["id"])).toBe('[{"id":1}]');
            expect(JSON.stringify(items, ["id"])).toBe('[{"id":1}]');
            expect(() => items.toJson()).toThrow(error);
            expect(() => collect([bad]).jsonSerialize()).toThrow(error);
        },
    );

    it("may be too deep", () => {
        const deep = nest(1, 600, (held) => [held]);
        const items = collect([{ id: 1, deep }]);

        // JS-only: PHP has no replacer, and Laravel gives false for such data.
        expect(items.toJson(["id"])).toBe('[{"id":1}]');
        expect(() => items.toJson()).toThrow("512 levels");
    });

    /** An object that holds one object twice, which does so too, at each of 30 levels. */
    const doubled = nest(1, 30, (held) => ({ left: held, right: held }));

    // Half a second in a bundle, but some seconds with coverage. A walk over all 2 ** 30 paths takes minutes.
    it("may hold one object twice at each level", { timeout: 30_000 }, () => {
        // JS-only: PHP has no replacer.
        expect(collect([doubled]).toJson(() => null as unknown)).toBe("null");
    });

    it("may be the second place of an object at each level", () => {
        const circle = {};
        Object.assign(circle, { right: circle });

        // JS-only: PHP has no replacer. The circle ends the first walk early.
        expect(
            collect([circle, doubled]).toJson((key, value) =>
                key === "right" ? undefined : value,
            ),
        ).toBe(`[{},${'{"left":'.repeat(30)}1${"}".repeat(30)}]`);
    });

    it("is not read from the prototype of an object", () => {
        const prototype = {
            get inherited() {
                throw new Error("inherited");
            },
        };
        const row = Object.assign(Object.create(prototype) as object, {
            id: 1,
        });

        // JS-only: PHP objects have no prototype.
        expect(written(collect([row, { row }]))).toStrictEqual(
            text('[{"id":1},{"row":{"id":1}}]'),
        );
    });

    it("costs a thread of replies the same at each level", () => {
        const toJSON = vi.fn(() => 1);

        /** A reply whose jsonSerialize() gives its replies as they are. */
        class Reply {
            constructor(readonly replies: Reply[]) {}

            protected shown(): unknown {
                return this.replies;
            }

            jsonSerialize() {
                return { id: { toJSON }, replies: this.shown() };
            }
        }

        class ConvertedReply extends Reply {
            protected override shown() {
                return collect(this.replies).toJSON();
            }
        }

        const write = (Kind: typeof Reply) => {
            const thread = nest([], 240, (replies) => [
                new Kind(replies as Reply[]),
                ...Array.from({ length: 20 }, () => new Kind([])),
            ]) as Reply[];
            const start = performance.now();
            toJSON.mockClear();

            return {
                json: collect(thread).toJson(),
                calls: toJSON.mock.calls.length,
                time: performance.now() - start,
            };
        };
        const plain = write(Reply);
        const converted = write(ConvertedReply);

        // JS-only: PHP has no toJSON(). Each of the 5040 replies would be converted again for every level above it.
        expect(converted.json).toBe(plain.json);
        expect(converted.calls).toBe(plain.calls);
        expect(converted.time).toBeLessThan(Math.max(1000, plain.time * 20));
    });
});

/** Leave out the field that closes each circle below. */
const withoutOther = (key: string, value: unknown) =>
    key === "other" ? undefined : value;

describe("an override that changes what its parent gives", () => {
    /** The fields of a row, one of which is an object with a method. */
    class Fields {
        token = "t";
        id: number;
        status = new Serializable("on");

        constructor(id: number) {
            this.id = id;
        }
    }

    class SerializableRow extends Fields {
        jsonSerialize() {
            return { ...this };
        }
    }

    class JsonRow extends Fields {
        toJSON() {
            return { ...this };
        }
    }

    type Row = Record<string, unknown>;
    type Change = (rows: Row[]) => unknown;

    /** Collections of two rows that each hold the other one or not, whose given method changes what its parent gives. */
    const rowsWith = (
        method: string,
        change: Change,
        Kind: typeof SerializableRow | typeof JsonRow,
    ) => {
        const Changed =
            method === "toJSON"
                ? class extends Collection<object, number, "list"> {
                      override toJSON() {
                          return change(super.toJSON() as Row[]);
                      }
                  }
                : class extends Collection<object, number, "list"> {
                      override jsonSerialize() {
                          return change(super.jsonSerialize() as Row[]) as [];
                      }
                  };
        const [first, second] = [new Kind(1), new Kind(2)];
        Object.assign(first, { other: second });
        Object.assign(second, { other: first });

        return {
            plain: new Changed([new Kind(1), new Kind(2)]),
            circular: new Changed([first, second]),
        };
    };

    const [one, two] = [1, 2].map(
        (id) => `{"token":"t","id":${id},"status":"on"}`,
    );
    const shown = '[{"id":1,"status":"on"},{"id":2,"status":"on"}]';

    const changes: Array<[name: string, change: Change, json: string]> = [
        ["nothing", (rows) => rows, `[${one},${two}]`],
        [
            "each row with rest",
            (rows) =>
                rows.map((row) => {
                    const { token: _, ...rest } = row;

                    return rest;
                }),
            shown,
        ],
        [
            "each row with delete",
            (rows) => {
                for (const row of rows) {
                    delete row["token"];
                }

                return rows;
            },
            shown,
        ],
        ["the rows into ids", (rows) => rows.map(({ id }) => id), "[1,2]"],
        ["the list into a copy", (rows) => [...rows], `[${one},${two}]`],
        [
            "the list into an object",
            (rows) => ({ ...rows }),
            `{"0":${one},"1":${two}}`,
        ],
        ["the list with slice()", (rows) => rows.slice(0, 1), `[${one}]`],
        [
            "the list with filter()",
            (rows) => rows.filter(({ id }) => id === 2),
            `[${two}]`,
        ],
    ];

    it.each(
        changes.flatMap(([name, change, json]) =>
            ["toJSON", "jsonSerialize"].flatMap((method) =>
                [SerializableRow, JsonRow].map(
                    (Kind) =>
                        [name, method, Kind.name, Kind, change, json] as const,
                ),
            ),
        ),
    )(
        "changes %s in circular data as in plain data, in its %s(), for a %s",
        (_, method, __, Kind, change, json) => {
            const { plain, circular } = rowsWith(method, change, Kind);

            // JS-only: PHP has no replacer.
            expect(JSON.stringify(plain)).toBe(json);
            expect(JSON.stringify(circular, withoutOther)).toBe(json);
            // Below another collection, which calls the method in its own walk.
            expect(collect([{ plain }]).toJson()).toBe(`[{"plain":${json}}]`);
            expect(collect([{ circular }]).toJson(withoutOther)).toBe(
                `[{"circular":${json}}]`,
            );
        },
    );

    it.each([
        [SerializableRow.name, SerializableRow],
        [JsonRow.name, JsonRow],
    ])(
        "compares a field in circular data as in plain data, for a %s",
        (_, Kind) => {
            const isOn: Change = (rows) =>
                rows.map(({ status }) => status === "on");

            // JS-only: PHP has no replacer. Only toJSON() converts an object below an item.
            for (const [method, json] of [
                ["toJSON", "[true,true]"],
                ["jsonSerialize", "[false,false]"],
            ] as const) {
                const { plain, circular } = rowsWith(method, isOn, Kind);

                expect(JSON.stringify(plain)).toBe(json);
                expect(JSON.stringify(circular, withoutOther)).toBe(json);
            }
        },
    );
});

describe("an item that an override reads while a circular structure is written", () => {
    type Row = Record<string, unknown>;

    class Order {
        id = 1;

        get label() {
            return `order ${this.id}`;
        }
    }

    /** An amount that only its own methods can read. */
    class Money {
        #cents = 500;

        format() {
            return `${this.#cents / 100} EUR`;
        }

        toJSON() {
            return this.#cents;
        }
    }

    /** The JSON of what a toJSON() reads of the first item that its parent gives, beside a plain item and a circle. */
    const readIn = (item: object, read: (shown: never) => unknown) => {
        class First extends Collection<object, number, "list"> {
            override toJSON() {
                const [shown] = super.toJSON() as [never];

                return read(shown);
            }
        }

        const circle = {};
        Object.assign(circle, { other: circle });

        return [
            collect([new First([item, {}])]).toJson(),
            collect([new First([item, circle])]).toJson(withoutOther),
        ];
    };

    const row = Object.assign(new Holder(1), {
        toArray: () => ({ id: 1, name: "a", owner: new User(2) }),
    });

    it.each<
        [
            name: string,
            item: object,
            read: (shown: never) => unknown,
            json: string,
        ]
    >([
        ["a field", row, ({ name }: Row) => name, '"a"'],
        ["a missing field", row, ({ none }: Row) => [none], "[null]"],
        [
            "a field of a field",
            row,
            ({ owner }: { owner: Row }) => owner["id"],
            "2",
        ],
        [
            "whether it has a field",
            row,
            (shown: Row) => ["id" in shown, "none" in shown],
            "[true,false]",
        ],
        [
            "whether a field is its own",
            row,
            (shown: Row) => [
                Object.hasOwn(shown, "id"),
                Object.hasOwn(shown, "none"),
                Object.hasOwn(shown, "toJSON"),
            ],
            "[true,false,false]",
        ],
        [
            "its keys",
            row,
            (shown: Row) => Object.keys(shown),
            '["id","name","owner"]',
        ],
        [
            "a copy of it",
            row,
            (shown: Row) => ({ ...shown, name: "b" }),
            '{"id":1,"name":"b","owner":{"id":2}}',
        ],
        [
            "its text",
            row,
            (shown: Row) => JSON.stringify(shown),
            JSON.stringify('{"id":1,"name":"a","owner":{"id":2}}'),
        ],
        [
            "its class",
            new Serializable(new Order()),
            (shown: Order) => [
                shown instanceof Order,
                shown.constructor === Order,
                shown.label,
            ],
            '[true,true,"order 1"]',
        ],
        [
            "a list",
            { toJSON: () => [1, user] },
            (shown: unknown[]) => [shown.length, ...shown],
            '[2,1,{"id":1}]',
        ],
        [
            "a copy of a list",
            { toJSON: () => [1, user] },
            (shown: unknown[]) => ({ ...shown }),
            '{"0":1,"1":{"id":1}}',
        ],
        [
            "a scalar",
            new Serializable(1.25),
            (shown: number) => shown.toFixed(1),
            '"1.3"',
        ],
        ["a Date", new Date(0), (shown: Date) => shown.getTime(), "0"],
        [
            "a private field",
            new Money(),
            (shown: Money) => shown.format(),
            '"5 EUR"',
        ],
        [
            "an object that its toJSON() gives as text",
            new URL("https://a.b/c"),
            (shown: URL) => [shown.host, shown],
            '["a.b","https://a.b/c"]',
        ],
    ])("shows %s", (_, item, read, json) => {
        // JS-only: PHP has no replacer.
        expect(readIn(item, read)).toStrictEqual([`[${json}]`, `[${json}]`]);
    });

    it.each<[name: string, change: (shown: Row) => void, json: string]>([
        [
            "a field that is set",
            (shown) => {
                shown["name"] = "b";
            },
            '{"id":1,"name":"b","owner":{"id":2}}',
        ],
        [
            "an object that is set",
            (shown) => {
                shown["name"] = user;
            },
            '{"id":1,"name":{"id":1},"owner":{"id":2}}',
        ],
        [
            "a field that is added",
            (shown) => {
                shown["added"] = [user];
            },
            '{"id":1,"name":"a","owner":{"id":2},"added":[{"id":1}]}',
        ],
        [
            "a field that is defined",
            (shown) => {
                Object.defineProperty(shown, "id", {
                    value: 3,
                    enumerable: true,
                });
            },
            '{"id":3,"name":"a","owner":{"id":2}}',
        ],
        [
            "a field that is deleted",
            (shown) => {
                delete shown["owner"];
            },
            '{"id":1,"name":"a"}',
        ],
    ])("writes %s", (_, change, json) => {
        const read = (shown: Row) => {
            change(shown);

            return shown;
        };

        // JS-only: PHP has no replacer.
        expect(readIn(row, read)).toStrictEqual([`[${json}]`, `[${json}]`]);
    });
});

describe("what toJSON() gives of a circular structure", () => {
    /** Convert an item beside a circle, which a replacer cuts. */
    const shownOf = (item: object) => {
        const circle = {};
        Object.assign(circle, { other: circle });

        return (
            collect([item, circle]).toJSON() as [Record<string, unknown>]
        )[0];
    };

    it("writes what is set, added and deleted in it", () => {
        const shown = shownOf({ id: 1, name: "a", token: "t", user });
        shown["name"] = "b";
        shown["added"] = 1;
        delete shown["token"];

        // JS-only: PHP has no replacer.
        expect(JSON.stringify(shown)).toBe(
            '{"id":1,"name":"b","user":{"id":1},"added":1}',
        );
    });

    it("hides what an object leaves out that is set in it, in another collection", () => {
        const shown = shownOf({ id: 1, owner: null, list: [user] });
        shown["owner"] = user;
        (shown["list"] as unknown[])[0] = new User(2);
        shown["added"] = user;

        // JS-only: PHP has no replacer.
        expect(collect([shown]).toJson(withoutOther)).toBe(
            '[{"id":1,"owner":{"id":1},"list":[{"id":2}],"added":{"id":1}}]',
        );
    });

    it("asks a method once for a field that is read twice, and again after an error", () => {
        const jsonSerialize = vi.fn(() => ({ id: 1 }));
        const shown = shownOf({
            asked: Object.assign(new Holder(1), { jsonSerialize }),
        });
        jsonSerialize.mockClear();
        jsonSerialize.mockImplementationOnce(() => {
            throw new Error("mine");
        });

        // JS-only: PHP has no replacer, for which a value is converted when something reads it.
        expect(jsonSerialize).not.toHaveBeenCalled();
        expect(() => shown["asked"]).toThrow("mine");
        expect(shown["asked"]).toStrictEqual({ id: 1 });
        expect(shown["asked"]).toBe(shown["asked"]);
        expect(jsonSerialize).toHaveBeenCalledTimes(2);
    });
});

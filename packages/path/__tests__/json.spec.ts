import {
    encodeJson,
    encodeJsonAnswer,
    jsonArray,
    usesJsonSerialize,
} from "@tolki/path";
import { describe, expect, it, vi } from "vitest";

/** A user whose jsonSerialize() leaves the token out. */
class User {
    id = 1;
    token = "t";

    jsonSerialize(): unknown {
        return { id: this.id };
    }
}

/** An object that serializes as the value it is given. */
class Serializable {
    constructor(readonly serialized: unknown) {}

    jsonSerialize() {
        return this.serialized;
    }
}

/** An object without a method. */
class Holder {
    constructor(readonly held: unknown) {}
}

/** The predicate of a collection's toJSON(), in data without a collection. */
const never = () => false;

/** What JSON.stringify() writes of a converted value. */
const written = (value: unknown) => JSON.stringify(encodeJson(value, never));

const outOfOrder = (item: unknown = "c") =>
    new Map<number, unknown>([
        [2, item],
        [0, "a"],
    ]);

/** Put a value below a number of lists. */
const below = (levels: number, value: unknown) => {
    let held = value;

    for (let level = 0; level < levels; level++) {
        held = [held];
    }

    return held;
};

/** Close a circle in an object, which sends each conversion of it to the second pass. */
const circleIn = <TValue extends object>(value: TValue) =>
    Object.assign(value, { circle: value });

describe("encodeJson", () => {
    it.each<[name: string, value: unknown]>([
        ["a string", "a"],
        ["null", null],
        ["undefined", undefined],
        ["NaN", Number.NaN],
        ["a function", () => new Map()],
        ["a plain object", { a: { b: [1, Number.NaN] } }],
        ["a list", [[1], undefined, Number.NaN]],
        ["an instance", new Holder([1])],
        ["a Date", new Date(0)],
        ["a boxed value", Object.assign(Object(5), { map: new Map() })],
        ["a frozen object", Object.freeze({ a: Object.freeze([1]) })],
        ["a circle", circleIn({ a: [new Holder(1)] })],
        ["more than 512 levels", below(600, new Holder(1))],
        [
            "an object with a toJSON()",
            { map: new Map(), user: new User(), toJSON: () => 1 },
        ],
    ])("gives %s that needs no change itself", (_, value) => {
        // JS-only: a PHP array is a value, so nothing there tells a copy from its source.
        expect(encodeJson(value, never)).toBe(value);
        expect(encodeJson(value)).toBe(value);
    });

    it.each([
        ["each object of a class stays", undefined],
        ["each one is converted", never],
    ])(
        "writes a Map as a list or a record at every depth, where %s",
        (_, convertsItself) => {
            const map = new Map([["k", [new Map([[0, "a"]])]]]);
            const converted = { map: { k: [["a"]] }, b: 1 };

            // docs/php-parity/Collection/json-nested.json, "jsonSerialize-list-item", "jsonSerialize-array-in-item"
            expect(encodeJson({ map, b: 1 }, convertsItself)).toStrictEqual(
                converted,
            );

            // JS-only: PHP refuses a circle, and has no replacer that could cut it.
            const { circle: _circle, ...copy } = encodeJson(
                circleIn({ map, b: 1 }),
                convertsItself,
            ) as Record<string, unknown>;
            expect(copy).toStrictEqual(converted);
        },
    );

    it("keeps the order of a Map when what it gave is copied", () => {
        const item = outOfOrder(new User());

        // docs/php-parity/Collection/json-nested.json, "toJson-out-of-order-item", "toJson-user-in-item"
        for (const value of [{ item }, encodeJson({ item })]) {
            expect(written(value)).toBe('{"item":{"2":{"id":1},"0":"a"}}');
        }
    });

    it("writes the indexes that a list holds when it misses one", () => {
        const list = Object.assign([], { 0: new Map([["a", 1]]), 2: 3 });
        const circular = circleIn({ list: Object.assign([], { 0: 1, 2: 3 }) });

        // docs/php-parity/Collection/json-nested.json, "jsonSerialize-missing-index-in-item"
        expect(encodeJson(list)).toStrictEqual({ 0: { a: 1 }, 2: 3 });
        // JS-only: PHP refuses a circle. A PHP array ends at its last item.
        expect(encodeJson(circular)).toHaveProperty("list", { 0: 1, 2: 3 });
        expect(encodeJson(Object.assign([1], { length: 3 }))).toStrictEqual([
            1,
        ]);
    });

    it("writes an object through its jsonSerialize() only when it converts objects", () => {
        const user = new User();
        const data = { list: [user], holder: new Holder({ user }) };
        const map = new (class extends Map<string, unknown> {
            jsonSerialize() {
                return { id: this.get("id") };
            }
        })(Object.entries(user));

        // docs/php-parity/Collection/json-nested.json, "toJson-user-in-object", "toJson-user-in-item"
        expect(written(data)).toBe(
            '{"list":[{"id":1}],"holder":{"held":{"user":{"id":1}}}}',
        );
        // docs/php-parity/Collection/json-nested.json, "jsonSerialize-user-in-item", "jsonSerialize-user-in-object"
        expect(encodeJson(data)).toBe(data);
        expect(encodeJson(user)).toBe(user);
        // JS-only: a Map of a class with a jsonSerialize() is an object, and no PHP array.
        expect(written({ map })).toBe('{"map":{"id":1}}');
        expect(encodeJson(map)).toBe(map);
    });

    it("calls no method", () => {
        const method = vi.fn();
        const methods = {
            jsonSerialize: method,
            toArray: method,
            toJson: method,
        };
        const asked = Object.assign(new Holder(1), methods);
        const own = Object.assign(new Holder(1), { toJSON: method });

        encodeJson({ asked, own, map: new Map([["a", [asked, own]]]) }, never);

        // JS-only: JSON.stringify() asks each object itself, so that a replacer can leave one out.
        expect(method).not.toHaveBeenCalled();
    });

    it("leaves an object that converts itself, and what it holds", () => {
        const user = new User();
        const items = [new Holder([user, new Map()]), user];
        const convertsItself = vi.fn((value) => value instanceof Holder);

        // JS-only: the toJSON() of a collection converts its own items, when JSON.stringify() asks it.
        expect(encodeJson([items[0]], convertsItself)).toStrictEqual([
            items[0],
        ]);
        expect(convertsItself).not.toHaveBeenCalledWith(user);
        expect(JSON.stringify(encodeJson(items, convertsItself))).toBe(
            '[{"held":[{"id":1,"token":"t"},{}]},{"id":1}]',
        );
    });

    it("keeps a circular structure, as a circle of copies", () => {
        const holder = new Holder(undefined);
        const shared = [new User()];
        const first: Record<string, unknown> = {
            list: [holder, shared],
            map: new Map([["shared", shared]]),
            nothing: [[1]],
        };
        Object.assign(holder, { held: first });
        const copy = encodeJson(first, never) as {
            list: [Holder, unknown];
            map: { shared: unknown };
            nothing: unknown;
        };

        // JS-only: PHP refuses it, and has no replacer that could cut it.
        expect(copy).not.toBe(first);
        expect(copy.list[0]).toBeInstanceOf(Holder);
        expect(copy.list[0].held).toBe(copy);
        expect(copy.map.shared).toBe(copy.list[1]);
        expect(JSON.stringify(copy.map)).toBe('{"shared":[{"id":1}]}');
        expect(copy.nothing).toBe(first["nothing"]);
        expect(first["map"]).toBeInstanceOf(Map);
        // docs/php-parity/Collection/json-nested.json, "toJson-circular-objects"
        expect(() => JSON.stringify(copy)).toThrow("circular structure");
    });

    it("converts what lies past 512 levels", () => {
        const deep = [below(600, new User()), new User()];

        // JS-only: Laravel gives false past 512 levels, which is no text.
        // docs/php-parity/Collection/json-nested.json, "toJson-513-levels"
        expect(written(deep)).toBe(
            `[${"[".repeat(600)}{"id":1}${"]".repeat(600)},{"id":1}]`,
        );
    });

    it(
        "refuses data that makes a new object at each read",
        { timeout: 60_000 },
        () => {
            const endless = (): object => ({
                id: 1,
                get next() {
                    return endless();
                },
            });

            // JS-only: PHP has no getters. The memory would end first.
            expect(() => encodeJson(endless())).toThrow(RangeError);
        },
    );

    it("copies the object around a change with its class and its keys", () => {
        const key = Symbol("k");
        const setter = vi.fn();
        const held = Object.create(
            Object.defineProperty({}, "held", { set: setter }),
            {
                held: { value: new Map([["a", 1]]), enumerable: true },
                [key]: { value: 2, enumerable: true },
                hidden: { value: 3 },
            },
        );
        const data = JSON.parse('{"__proto__":{"a":1},"constructor":1}');
        data["map"] = new Map([["__proto__", 1]]);
        const bare = Object.assign(Object.create(null), { map: new Map() });

        const holder = encodeJson(new Holder(new Map()), never);
        const copy = encodeJson(held, never) as object;
        const plain = encodeJson(data) as Record<string, object>;

        // JS-only: a PHP array has neither a class nor a symbol key, and its keys run no setter.
        expect(holder).toStrictEqual(new Holder([]));
        expect(Object.getPrototypeOf(copy)).toBe(Object.getPrototypeOf(held));
        expect(Reflect.ownKeys(copy)).toStrictEqual(["held", key]);
        expect(setter).not.toHaveBeenCalled();
        expect(JSON.stringify(plain)).toBe(
            '{"__proto__":{"a":1},"constructor":1,"map":{"__proto__":1}}',
        );
        expect(Object.getPrototypeOf(plain)).toBe(Object.prototype);
        expect(Object.getPrototypeOf(plain["map"])).toBe(Object.prototype);
        expect(Object.getPrototypeOf(encodeJson(bare))).toBeNull();
    });

    it("keeps a getter that throws beside a change", () => {
        const error = new Error("mine");
        const data = Object.defineProperty(
            JSON.parse('{"a":1,"broken":1,"__proto__":2}'),
            "broken",
            {
                get: () => {
                    throw error;
                },
            },
        );
        data["user"] = new User();
        const copy = encodeJson(data, never) as Record<string, unknown>;

        // JS-only: PHP has no getters, and no replacer whose list of keys leaves out the one that throws.
        expect(Object.keys(copy)).toStrictEqual(Object.keys(data));
        expect(() => copy["broken"]).toThrow(error);
        expect(Object.getPrototypeOf(copy)).toBe(Object.prototype);
        expect(JSON.stringify(copy, ["a", "user", "id"])).toBe(
            '{"a":1,"user":{"id":1}}',
        );
    });

    it("leaves out what an object inherits", () => {
        const prototype = { user: new User(), itself: {} };
        prototype.itself = prototype;
        const value = Object.assign(Object.create(prototype), { a: 1 });

        // JS-only: JSON.stringify() writes own keys only, as PHP objects have no prototype.
        expect(encodeJson(value, never)).toBe(value);
    });
});

describe("the stand-in that encodeJson() gives for an object", () => {
    /** An account whose methods read a private field. */
    class Account {
        readonly #cents: number;
        name = "a";
        token?: string = "t";
        link: unknown = undefined;

        constructor(cents = 500) {
            this.#cents = cents;
        }

        get cents() {
            return this.#cents;
        }

        isRicherThan(other: Account) {
            return this.#cents > other.#cents;
        }

        renamed(name: string) {
            this.name = name;

            return this;
        }

        jsonSerialize(): unknown {
            return { name: this.name };
        }
    }

    const standInFor = <TValue extends object>(value: TValue) =>
        (encodeJson([value], never) as [TValue])[0];

    it("reads the object", () => {
        const account = new Account();
        const shown = standInFor(account);

        // docs/php-parity/Collection/json-nested.json, "jsonSerialize-user-in-item": an override finds the object.
        expect(shown).not.toBe(account);
        expect(shown).toBeInstanceOf(Account);
        expect(shown.constructor).toBe(Account);
        expect(shown.token).toBe("t");
        expect("token" in shown).toBe(true);
        expect("toJSON" in shown).toBe(false);
        expect(Object.keys(shown)).toStrictEqual(["name", "token", "link"]);
        expect({ ...shown }).toStrictEqual({ ...account });
        expect(JSON.stringify(shown)).toBe('{"name":"a"}');
    });

    it("changes the object", () => {
        const account = new Account();
        const frozen = new Account();
        Object.freeze(frozen);
        const shown = standInFor(account);
        shown.name = "b";
        delete shown.token;

        // JS-only: a PHP object is the same one wherever it is held, and so is its stand-in.
        expect(account.name).toBe("b");
        expect("token" in account).toBe(false);
        expect(JSON.stringify(shown)).toBe('{"name":"b"}');
        // An object does not come to hold a stand-in.
        shown.link = standInFor(new Holder(1));
        shown.link = shown;
        expect(account.link).toBe(account);
        expect(() => {
            standInFor(frozen).name = "b";
        }).toThrow(TypeError);
    });

    it("calls a method that reads a private field", () => {
        const [poor, rich] = [new Account(1), new Account(2)];

        // JS-only: a Proxy has none of the private fields of its target.
        expect(standInFor(rich).cents).toBe(2);
        expect(standInFor(rich).isRicherThan(poor)).toBe(true);
        expect(standInFor(poor).isRicherThan(standInFor(rich))).toBe(false);
        expect([
            ...standInFor(
                Object.assign(new Map([["a", 1]]), {
                    jsonSerialize: () => 1,
                }),
            ),
        ]).toStrictEqual([["a", 1]]);
    });

    it("stays when a method gives its own object", () => {
        const shown = standInFor(new Account());

        // JS-only: what such a method gives would show the token.
        expect(shown.renamed("b")).toBe(shown);
        expect(JSON.stringify([shown.renamed("c")])).toBe('[{"name":"c"}]');
    });

    it("gives an own function as it is", () => {
        const method = vi.fn();
        const account = Object.freeze(Object.assign(new Account(), { method }));

        // JS-only: a Proxy may show no other value for a field that is fixed.
        expect(standInFor(account).method).toBe(method);
    });

    it("is the same one for the same object", () => {
        const account = new Account();
        const shown = standInFor(account);

        // JS-only: PHP has no replacer, which may look for an object that it has seen.
        expect(standInFor(account)).toBe(shown);
        expect(encodeJson([shown], never)).toStrictEqual([shown]);
        expect(standInFor(shown)).toBe(shown);
    });

    it("writes an object whose own toJSON is fixed", () => {
        const text = "none";
        const fixed = Object.freeze(
            Object.assign(new Account(), { toJSON: text }),
        );
        const both = Object.freeze(
            Object.assign(new Account(), {
                jsonSerialize: () => 1,
                toJSON: () => 2,
            }),
        );
        const shown = standInFor(fixed);

        // JS-only: PHP has no toJSON(). It is no function, or no nearer than the jsonSerialize().
        expect(written([fixed, both])).toBe('[{"name":"a"},1]');
        expect(shown).toBeInstanceOf(Account);
        expect(shown.token).toBe("t");
        expect("token" in shown).toBe(true);
        expect(shown.isRicherThan(new Account(1))).toBe(true);
    });
});

describe("encodeJsonAnswer", () => {
    const answerOf = (given: unknown, source: object = new User()) =>
        encodeJsonAnswer(given, source, "k", never);

    it("converts what a method gave", () => {
        // docs/php-parity/Collection/json-nested.json, "toJson-user-in-serialized-in-item",
        // "toJson-user-as-serialized-in-item"
        expect(answerOf(1)).toBe(1);
        expect(answerOf(undefined)).toBeUndefined();
        expect(answerOf(new Map([[0, "a"]]))).toStrictEqual(["a"]);
        expect(JSON.stringify(answerOf({ user: new User() }))).toBe(
            '{"user":{"id":1}}',
        );
        expect(answerOf(new User())).toStrictEqual({ id: 1 });
        expect(answerOf(new Serializable(new User()))).toStrictEqual({ id: 1 });
    });

    it("asks a toJSON() that it was given, as JSON.stringify() would not", () => {
        const toJSON = vi.fn((key: string) => ({ key, user: new User() }));

        // JS-only: PHP has no toJSON().
        expect(answerOf({ toJSON })).toStrictEqual({
            key: "k",
            user: new User(),
        });
        expect(toJSON).toHaveBeenCalledOnce();
        // A plain object stands for a PHP array, whose items are never called.
        const data = { jsonSerialize: vi.fn(), a: 1 };
        expect(answerOf(data)).toBe(data);
        expect(data.jsonSerialize).not.toHaveBeenCalled();
    });

    it("writes the fields of an object that gives itself", () => {
        class Itself extends Holder {
            toJSON() {
                return "asked again";
            }
        }

        const plain = new Holder([new User()]);
        const itself = new Itself([new User()]);
        const unchanged = new Itself(1);

        // docs/php-parity/Collection/json-nested.json, "toJson-self-serializable-in-item"
        expect(JSON.stringify(answerOf(plain, plain))).toBe(
            '{"held":[{"id":1}]}',
        );
        // JS-only: PHP has no toJSON(), which an override would have JSON.stringify() ask in what it puts around this.
        expect(JSON.stringify([answerOf(itself, itself)])).toBe(
            '[{"held":[{"id":1}]}]',
        );
        expect(JSON.stringify([answerOf(unchanged, unchanged)])).toBe(
            '[{"held":1}]',
        );
        expect(answerOf(unchanged, unchanged)).toBeInstanceOf(Itself);
        expect(unchanged.toJSON()).toBe("asked again");
    });

    it("writes the value of a boxed one that gives itself", () => {
        class Money extends Number {
            jsonSerialize(): unknown {
                return this;
            }
        }

        // JS-only: PHP has no boxed values.
        expect(written([new Money(5)])).toBe("[5]");
    });

    it("writes the fields of an object that gives its stand-in", () => {
        class Itself {
            shown: unknown = undefined;
            token = "t";

            jsonSerialize(): unknown {
                return this.shown;
            }
        }

        const itself = new Itself();
        const [shown] = encodeJson([itself], never) as [Itself];
        // The stand-in gives the object for this too, so a closure is what can keep it.
        itself.jsonSerialize = () => shown;

        // JS-only: PHP has no stand-in.
        expect(JSON.stringify([shown])).toBe('[{"token":"t"}]');
    });
});

describe("usesJsonSerialize", () => {
    class Both extends User {
        toJSON(): unknown {
            return 1;
        }
    }

    it("goes by the nearer one of the two methods", () => {
        // JS-only: PHP has no toJSON(), so a class that overrides it alone means its JSON in JavaScript.
        expect(usesJsonSerialize(new User())).toBe(true);
        expect(usesJsonSerialize(new Both())).toBe(false);
        expect(
            usesJsonSerialize(
                new (class extends Both {
                    override jsonSerialize() {
                        return 1;
                    }
                })(),
            ),
        ).toBe(true);
        expect(
            usesJsonSerialize(
                Object.assign(new Holder(1), {
                    jsonSerialize: () => 1,
                    toJSON: () => 1,
                }),
            ),
        ).toBe(true);
        expect(usesJsonSerialize(new Date())).toBe(false);
        expect(usesJsonSerialize(new Holder(1))).toBe(false);
    });

    it("takes a member that is no function for data", () => {
        // JS-only: JSON.stringify() asks no object for a toJSON that is no function.
        for (const user of [new User(), new Both()]) {
            expect(
                usesJsonSerialize(Object.assign(user, { toJSON: "data" })),
            ).toBe(true);
        }

        expect(
            usesJsonSerialize(
                Object.assign(new Holder(1), { jsonSerialize: 1 }),
            ),
        ).toBe(false);
    });

    it("finds a jsonSerialize() that no object on the prototype chain has", () => {
        const proxied = new Proxy(new Holder(1), {
            get: (_, key) => (key === "jsonSerialize" ? () => 1 : undefined),
        });

        // JS-only: PHP has no Proxy.
        expect(usesJsonSerialize(proxied)).toBe(true);
    });
});

describe("jsonArray", () => {
    it("gives a list when the keys run from 0, else a record in their order", () => {
        // docs/php-parity/Collection/json-nested.json, "jsonSerialize-list-item", "jsonSerialize-keys-from-one-item",
        // "jsonSerialize-out-of-order-item", "jsonSerialize-empty-in-item"
        expect(
            jsonArray([
                [0, "a"],
                [1, "b"],
            ]),
        ).toStrictEqual(["a", "b"]);
        expect(
            jsonArray([
                [1, "a"],
                [2, "b"],
            ]),
        ).toStrictEqual({ 1: "a", 2: "b" });
        expect(JSON.stringify(jsonArray([...outOfOrder()]))).toBe(
            '{"2":"c","0":"a"}',
        );
        expect(
            JSON.stringify(
                jsonArray([
                    ["b", 1],
                    ["__proto__", 2],
                    [0, 3],
                ]),
            ),
        ).toBe('{"b":1,"__proto__":2,"0":3}');
        expect(jsonArray([])).toStrictEqual([]);
    });

    it("gives a record in the order of its Map that can still change", () => {
        const record = jsonArray([...outOfOrder()]) as Record<string, unknown>;
        record["b"] = 1;
        delete record["2"];

        // JS-only: a PHP array holds its order itself.
        expect(Object.keys(record)).toStrictEqual(["0", "b"]);
        expect(() => Object.freeze(record)).not.toThrow();
    });
});

import {
    encodeJson,
    encodeJsonAnswer,
    jsonArray,
    jsonSerialized,
    usesJsonSerialize,
    withoutJsonMethods,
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
        ["a boxed number", Object.assign(Object(5), { map: new Map() })],
        ["a boxed string", Object.assign(Object("a"), { map: new Map() })],
        ["a boxed boolean", Object.assign(Object(true), { map: new Map() })],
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

    it("keeps an object whose toJSON() is nearer than its jsonSerialize()", () => {
        class Nearer extends User {
            toJSON() {
                return 1;
            }
        }
        const data = [new Nearer()];

        // JS-only: PHP has no toJSON(), which JSON.stringify() asks for itself.
        expect(encodeJson(data, never)).toBe(data);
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

    it("goes into a container that others hold once", () => {
        const [users, last, item] = [
            vi.fn(() => [new User()]),
            vi.fn(() => 1),
            vi.fn(() => 1),
        ];
        const shared = {
            get users() {
                return users();
            },
        };
        const numbers = Array.from({ length: 100 }, (_, index) => index);
        const record = Object.defineProperty({ ...numbers }, "last", {
            get: last,
            enumerable: true,
        });
        const list = Object.defineProperty([...numbers], 0, { get: item });
        const rows = encodeJson(
            Array.from({ length: 100 }, () => ({ shared, record, list })),
            never,
        ) as Array<{ shared: object }>;

        // JS-only: PHP has no getters. A copy reads each one again, and so does the search for a missing index.
        expect(users).toHaveBeenCalledTimes(2);
        expect(last).toHaveBeenCalledOnce();
        expect(item).toHaveBeenCalledTimes(2);
        expect(new Set(rows.map((row) => row.shared)).size).toBe(1);
    });

    it.each<[name: string, hold: (held: unknown) => unknown]>([
        [
            "a Map",
            (held) =>
                new Map([
                    ["left", held],
                    ["right", held],
                ]),
        ],
        [
            "a list with a missing index",
            (held) => Object.assign([], { 1: held, 2: held }),
        ],
    ])("goes once into %s that is held twice at each level", (_, hold) => {
        const id = vi.fn(() => 1);
        let held: unknown = Object.defineProperty({}, "id", {
            get: id,
            enumerable: true,
        });

        for (let level = 0; level < 12; level++) {
            held = hold(held);
        }

        encodeJson(held, never);

        // JS-only: PHP has no getters. A flat object is read at each of its two places, not on each of 2 ** 12 ways.
        expect(id).toHaveBeenCalledTimes(2);
    });

    it("gives its first pass up at a circle, and past 1024 levels", () => {
        const read = vi.fn((value: unknown) => value);
        const circle = {
            get next(): unknown {
                return read(circle);
            },
        };
        const list: unknown[] = [1];
        Object.defineProperty(list, 0, { get: () => read(list) });
        const above = (levels: number) => ({
            get first() {
                return read(1);
            },
            deep: below(levels, []),
        });

        // JS-only: PHP has no getters. The second pass reads each of them for itself.
        expect(encodeJson(circle)).toBe(circle);
        expect(encodeJson(list)).toBe(list);
        expect(read.mock.calls.length).toBeLessThan(10);
        read.mockClear();
        encodeJson(above(1022));
        expect(read).toHaveBeenCalledOnce();
        encodeJson(above(1023));
        expect(read).toHaveBeenCalledTimes(3);
    });

    it.each([1, 2])(
        "refuses data that makes %i new objects at each read",
        { timeout: 60_000 },
        (count) => {
            const endless = (): object =>
                Object.defineProperties(
                    {},
                    Object.fromEntries(
                        Array.from({ length: count }, (_, index) => [
                            index,
                            { get: endless, enumerable: true },
                        ]),
                    ),
                );

            // JS-only: PHP has no getters. The memory would end first.
            expect(() => encodeJson(endless())).toThrow(RangeError);
        },
    );

    it(
        "goes by the levels of circular data, not by its size",
        { timeout: 60_000 },
        () => {
            const parent = { rows: [] as object[] };
            parent.rows = Array.from({ length: 2 ** 20 }, (_, id) => ({
                id,
                parent,
            }));

            // JS-only: PHP refuses it, and has no replacer that could cut it.
            expect(encodeJson(parent)).toBe(parent);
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
        const circular = Object.assign(Object.create(prototype), { a: 1 });
        const value = Object.assign(Object.create({ user: new User() }), {
            a: 1,
        });

        // JS-only: JSON.stringify() writes own keys only, as PHP objects have no prototype.
        expect(encodeJson(circular, never)).toBe(circular);
        expect(encodeJson(value, never)).toBe(value);
    });
});

describe("encodeJson() with the keys of a replacer's list", () => {
    /** What JSON.stringify() writes of a value that is converted for these keys. */
    const listed = (value: unknown, keys: string[]) =>
        JSON.stringify(encodeJson(value, never, keys), keys);

    /** The same of a value in a circle, which the second pass converts and which is left out here. */
    const listedInCircle = (value: object, keys: string[]) =>
        JSON.stringify(
            encodeJson(circleIn(value), never, [...keys, "circle"]),
            keys,
        );

    /** An order whose class reads a private field, and a Map as the Map that it is. */
    class Order {
        readonly #cents = 500;
        readonly #owner = new User();
        id = 1;
        tags = new Map([["id", 7]]);

        get total() {
            return this.#cents / 100;
        }

        get size() {
            return this.tags.size;
        }

        get owner() {
            return this.#owner;
        }

        sum() {
            return this.#cents;
        }
    }

    class DoubleOrder extends Order {
        override get total() {
            return super.total * 2;
        }
    }

    it.each([
        ["in the first pass", listed],
        ["in a circle", listedInCircle],
    ])("reads no other key of an object, %s", (_, write) => {
        const other = vi.fn(() => {
            throw new Error("other");
        });
        const read = vi.fn(() => new User());
        const row = Object.defineProperties(
            { id: 1, token: "t" },
            {
                other: { get: other, enumerable: true },
                user: { get: read, enumerable: true },
            },
        );
        const holder = Object.assign(new Holder(row), { other: row });

        // JS-only: PHP has neither getters nor a replacer.
        expect(write({ holder }, ["holder", "held", "id", "user"])).toBe(
            '{"holder":{"held":{"id":1,"user":{"id":1}}}}',
        );
        expect(other).not.toHaveBeenCalled();
        expect(read).toHaveBeenCalled();
    });

    it("reads an inherited key on the object, and converts what it gives", () => {
        const keys = "order id total size owner sum token".split(" ");
        const data = [{ order: new Order() }, new DoubleOrder()];
        const order = '"size":1,"owner":{"id":1}}';

        // JS-only: PHP has neither getters nor a replacer. A copy has no private field, and a record for the Map.
        expect(listed(data, keys)).toBe(
            `[{"order":{"id":1,"total":5,${order}},{"id":1,"total":10,${order}]`,
        );
        expect(listedInCircle({ order: new Order() }, keys)).toBe(
            `{"order":{"id":1,"total":5,${order}}`,
        );
        // No own field needs a change here.
        const lone = Object.create({ user: new User() }) as object;
        expect(listed({ lone }, ["lone", "user", "id", "token"])).toBe(
            '{"lone":{"user":{"id":1}}}',
        );
    });

    it("picks the keys of a record after all keys have told a list from it", () => {
        const user = new User();
        const listOf = (...items: unknown[]) => new Map(items.entries());
        const endless = (): object => ({
            get id() {
                return endless();
            },
        });

        for (const write of [listed, listedInCircle]) {
            const data = {
                list: listOf(user, 2),
                record: new Map<unknown, unknown>([
                    [0, user],
                    ["id", 5],
                    ["x", user],
                ]),
                gapped: Object.assign([], { 0: 1, 2: user }),
                plain: [2, user],
                endless: new Map([["next", endless()]]),
            };
            // The token, which the user hides, is a listed key, so that a user written by its fields would show it.
            const keys = "list record gapped plain endless id token 0".split(
                " ",
            );

            // JS-only: PHP has no replacer. JSON.stringify() writes each index of a list, whatever the keys are.
            expect(write(data, keys)).toBe(
                '{"list":[{"id":1},2],"record":{"id":5,"0":{"id":1}},"gapped":{"0":1},"plain":[2,{"id":1}],"endless":{}}',
            );
        }
    });

    it("gives data itself in which no listed key needs a change", () => {
        const data = { id: 1, user: new User(), list: [{ map: new Map() }] };
        const order = new Order();

        // JS-only: PHP has no replacer.
        for (const value of [data, circleIn({ ...data }), order]) {
            expect(encodeJson(value, never, ["id", "list", "circle"])).toBe(
                value,
            );
        }
    });

    it("throws what a listed getter throws, when JSON.stringify() comes to it", () => {
        const failing = (message: string) => () => {
            throw new Error(message);
        };
        const data = {
            user: new User(),
            first: { toJSON: failing("first") },
            get broken() {
                return failing("broken")();
            },
        };
        const keys = ["user", "id", "first", "broken"];

        // JS-only: PHP has neither getters nor a replacer.
        expect(() => listed(data, ["user", "id", "broken"])).toThrow("broken");
        expect(() => listed(data, keys)).toThrow("first");
        expect(() => listed(data, keys.toReversed())).toThrow("broken");
        expect(listed(data, ["user", "id"])).toBe('{"user":{"id":1}}');
    });

    it("writes no function, and asks a copy for no toJSON()", () => {
        class Itself extends Holder {
            readonly #sum = 5;

            get sum() {
                return this.#sum;
            }

            jsonSerialize(): unknown {
                return this;
            }

            toJSON(): unknown {
                return this instanceof Itself ? this : "asked again";
            }
        }

        const itself = new Itself(new User());
        const data = Object.assign(JSON.parse('{"__proto__":{"id":3}}'), {
            user: new User(),
            call: () => 1,
        });

        // JS-only: PHP has no toJSON(). JSON.stringify() asks the answer of a toJSON() for no other one.
        const keys = ["held", "id", "sum", "toJSON", "constructor"];
        const given = withoutJsonMethods(itself, keys);
        expect(listed([itself], keys)).toBe('[{"held":{"id":1},"sum":5}]');
        expect(listed([given], keys)).toBe('[{"held":{"id":1},"sum":5}]');
        expect(listed([new Itself(1)], keys)).toBe('[{"held":1,"sum":5}]');
        expect(listed([data], ["user", "id", "call", "__proto__"])).toBe(
            '[{"user":{"id":1,"__proto__":{"__proto__":null}},"__proto__":{"id":3,"__proto__":{"__proto__":null}}}]',
        );
    });

    it("writes data under a listed toJSON that is no function", () => {
        const data = () => ({ user: new User(), toJSON: 5 });
        const keys = ["toJSON", "user", "id"];

        // JS-only: PHP has no toJSON(), and JSON.stringify() asks a function only.
        expect(listed([data()], keys)).toBe('[{"toJSON":5,"user":{"id":1}}]');
        expect(listedInCircle(data(), keys)).toBe(
            '{"toJSON":5,"user":{"id":1}}',
        );
    });

    it("goes once into an object that is held twice at each level", () => {
        const id = vi.fn(() => 1);
        let held: unknown = Object.defineProperty({}, "id", {
            get: id,
            enumerable: true,
        });

        for (let level = 0; level < 12; level++) {
            held = { left: held, right: held };
        }

        encodeJson(held, never, ["left", "right", "id"]);

        // JS-only: PHP has no getters. A flat object is read at each of its two places, not on each of 2 ** 12 ways.
        expect(id).toHaveBeenCalledTimes(2);
    });

    it("keeps one copy of a container, so that a listed circle is refused", () => {
        const shared = { id: 1, user: new User() };
        const comments = Array.from(
            { length: 2 },
            () => new Serializable({ shared }),
        );
        const [first, second] = encodeJson(comments, never, [
            "shared",
            "id",
            "user",
        ]) as Array<{ toJSON(key: string): { shared: unknown } }>;

        // JS-only: PHP has no replacer.
        expect(second?.toJSON("1").shared).toBe(first?.toJSON("0").shared);
        expect(() =>
            listed(circleIn({ user: new User() }), ["circle", "user"]),
        ).toThrow("circular structure");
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

    it("is the same one for the same object in one result", () => {
        const account = new Account();
        const [first, second] = encodeJson([account, account], never) as [
            Account,
            Account,
        ];

        // JS-only: PHP has no replacer, which may look for an object that it has seen.
        expect(second).toBe(first);
        expect(standInFor(account)).not.toBe(first);
        // One of another result stays as it is.
        expect(standInFor(first)).toBe(first);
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

    it("writes an object with a toJSON of its own that is frozen later", () => {
        const both = Object.assign(new Account(), {
            jsonSerialize: () => 1,
            toJSON: () => 2,
        });
        const shown = standInFor(both);

        // JS-only: PHP has no toJSON(), and does not freeze an object.
        expect(Object.getPrototypeOf(shown)).toBe(Account.prototype);
        expect("token" in shown).toBe(true);
        expect(Object.keys(shown)).toStrictEqual(Object.keys(both));
        expect({ ...shown, toJSON: 1 }).toStrictEqual({ ...both, toJSON: 1 });
        Object.defineProperty(shown, "name", { value: "b" });
        delete shown.token;
        expect(both.name).toBe("b");
        expect("token" in both).toBe(false);
        Object.freeze(both);
        expect(JSON.stringify([shown])).toBe("[1]");
        expect(Object.keys(shown)).toStrictEqual(Object.keys(both));
    });

    it("shows no key that an object with a toJSON of its own lacks", () => {
        const shown = standInFor(
            Object.assign(new Account(), {
                jsonSerialize: () => 1,
                toJSON: () => 2,
            }),
        );

        // JS-only: PHP has no toJSON().
        expect(Object.hasOwn(shown, "none")).toBe(false);
        expect(Object.hasOwn(shown, "name")).toBe(true);
    });

    const fields = '{"name":"a","token":"t","link":{"id":1}}';

    it.each<[name: string, change: (account: Account) => void, json: string]>([
        [
            "a toJSON() that it was given",
            (account) => {
                Object.assign(account, { toJSON: (key: string) => ({ key }) });
            },
            '{"key":"0"}',
        ],
        [
            "another jsonSerialize()",
            (account) => {
                account.jsonSerialize = () => new User();
            },
            '{"id":1}',
        ],
        [
            "no method, which it lost",
            (account) => {
                Object.assign(account, { jsonSerialize: undefined });
            },
            fields,
        ],
        [
            "the toJSON() of another class",
            (account) => {
                Object.setPrototypeOf(account, { toJSON: () => "other" });
            },
            '"other"',
        ],
        [
            "no method of another class",
            (account) => {
                Object.setPrototypeOf(account, Holder.prototype);
            },
            fields,
        ],
    ])(
        "asks for the method that is the nearest then: %s",
        (_, change, json) => {
            const account = Object.assign(new Account(), { link: new User() });
            const shown = standInFor(account);

            // JS-only: a PHP object keeps its class and its methods.
            expect(JSON.stringify([shown])).toBe('[{"name":"a"}]');
            change(account);
            expect(JSON.stringify([shown])).toBe(`[${json}]`);
        },
    );

    it("is not what another object gives when its own one lost the method", () => {
        const account = Object.assign(new Account(), { link: new User() });
        const shown = encodeJson(
            [account, new Serializable(account), new Serializable([account])],
            never,
        );

        // JS-only: JSON.stringify() asks what a toJSON() gives for no other one, so it would write the raw user.
        expect(JSON.stringify(shown)).toBe(
            '[{"name":"a"},{"name":"a"},[{"name":"a"}]]',
        );
        Object.setPrototypeOf(account, Holder.prototype);
        expect(JSON.stringify(shown)).toBe(`[${fields},${fields},[${fields}]]`);
    });
});

describe("the copies in what encodeJson() gives", () => {
    /** Two objects that serialize as the given ones, as JSON.stringify() asks for them. */
    const answersOf = (first: unknown, second: unknown = first) => {
        const shown = encodeJson(
            [new Serializable(first), new Serializable(second)],
            never,
        ) as [
            { toJSON(key: string): unknown },
            { toJSON(key: string): unknown },
        ];

        return shown.map((standIn) => () => standIn.toJSON("k")) as [
            () => Record<string, unknown>,
            () => Record<string, unknown>,
        ];
    };

    const user = new User();

    it.each<[name: string, make: () => object]>([
        ["a plain object", () => ({ id: 1, user })],
        ["a list", () => [1, user]],
        ["a list with a missing index", () => Object.assign([], { 1: user })],
        [
            "a Map",
            () =>
                new Map<unknown, unknown>([
                    [2, NaN],
                    ["user", user],
                ]),
        ],
        ["an object of a class", () => new Holder([user])],
        ["what lies below 960 levels", () => [below(960, user)]],
        ["a circle", () => circleIn({ id: 1, user })],
        ["a list that leads to a circle", () => [circleIn({ id: 1, user })]],
    ])("are the same ones while the data stays as it is: %s", (_, make) => {
        const shared = make();
        const [first, second] = answersOf({ shared }, { shared });
        const [other] = answersOf({ shared });
        const given = first()["shared"];

        // JS-only: PHP has no replacer, which may look for an object that it has seen.
        expect(given).not.toBe(shared);
        expect(second()["shared"]).toBe(given);
        expect(first()["shared"]).toBe(given);
        // Another result has its own, as an override may change them.
        expect(other()["shared"]).not.toBe(given);
    });

    it.each<[name: string, change: (shared: Record<string, unknown>) => void]>([
        ["a field is set", (shared) => void (shared["id"] = 2)],
        ["a field is added", (shared) => void (shared["added"] = 2)],
        ["a field is deleted", (shared) => void delete shared["id"]],
        [
            "the order of the fields changes",
            (shared) => {
                delete shared["id"];
                shared["id"] = 1;
            },
        ],
        [
            "an object is replaced",
            (shared) => void (shared["user"] = new Serializable("other")),
        ],
    ])("show what changes between two of them: %s", (_, change) => {
        const shared: Record<string, unknown> = { id: 1, user };
        const [first, second] = answersOf({ shared });
        const before = JSON.stringify(first());
        change(shared);

        // JS-only: PHP asks each object when it comes to it too.
        expect(before).toBe('{"shared":{"id":1,"user":{"id":1}}}');
        expect(JSON.stringify(second())).toBe(
            JSON.stringify(encodeJson({ shared }, never)),
        );
        expect(JSON.stringify(second())).not.toBe(before);
    });

    it.each<[name: string, change: (copy: Record<string, unknown>) => void]>([
        ["a field is set", (copy) => void (copy["id"] = 2)],
        ["a field is added", (copy) => void (copy["added"] = 2)],
        ["a field is deleted", (copy) => void delete copy["id"]],
        [
            "a toJSON() is added",
            (copy) => {
                Object.defineProperty(copy, "toJSON", { value: () => 1 });
            },
        ],
    ])("are made anew when one of them is changed: %s", (_, change) => {
        const [first, second] = answersOf({ shared: { id: 1, user } });
        change(first()["shared"] as Record<string, unknown>);

        // JS-only: an override or a replacer that changes a copy changes one place, as with another array in PHP.
        expect(JSON.stringify(second())).toBe(
            '{"shared":{"id":1,"user":{"id":1}}}',
        );
    });

    it.each<[name: string, change: (copy: unknown[]) => void]>([
        ["an item is set", (copy) => void (copy[0] = 2)],
        ["an item is added", (copy) => void copy.push(2)],
        ["an item is deleted", (copy) => void copy.pop()],
        [
            "a toJSON() is added",
            (copy) => void Object.assign(copy, { toJSON: () => 1 }),
        ],
    ])("are made anew when a list is changed: %s", (_, change) => {
        const [first, second] = answersOf({ shared: [1, user] });
        change(first()["shared"] as unknown[]);

        // JS-only: as for a plain object.
        expect(JSON.stringify(second())).toBe('{"shared":[1,{"id":1}]}');
    });

    const key = Symbol("k");

    it.each<[name: string, change: (shared: object) => void]>([
        [
            "the class changes",
            (shared) => void Object.setPrototypeOf(shared, Holder.prototype),
        ],
        [
            "a symbol key is set",
            (shared) => void Object.assign(shared, { [key]: 2 }),
        ],
        [
            "a symbol key is deleted",
            (shared) => void delete shared[key as never],
        ],
    ])("are made anew when %s, which a replacer may ask for", (_, change) => {
        for (const close of [(value: object) => value, circleIn]) {
            const shared = close({ id: 1, user, [key]: 1 });
            const [first, second] = answersOf({ shared });
            const before = first()["shared"];
            change(shared);
            const after = second()["shared"];

            // JS-only: PHP has neither a replacer nor symbols, and its objects keep their class.
            expect(after).not.toBe(before);
            expect(Reflect.get(Object(after), key)).toBe(
                Reflect.get(shared, key),
            );
            expect(Object.getPrototypeOf(after)).toBe(
                Object.getPrototypeOf(shared),
            );
        }
    });

    it("are made anew in a circle where the data changes, and in what leads there", () => {
        const inner = { id: 1, user };
        const shared = circleIn({ inner, other: [user] });
        const [first, second] = answersOf({ shared }) as unknown as Array<
            () => { shared: typeof shared }
        >;
        const before = first?.().shared;
        inner.id = 2;
        const after = second?.().shared;

        // JS-only: PHP refuses a circular structure.
        expect(before).toMatchObject({ inner: { id: 1 } });
        expect(after).toMatchObject({ inner: { id: 2 } });
        expect(after).not.toBe(before);
        expect(after?.circle).toBe(after);
        expect(after?.other).toBe(before?.other);
        expect(second?.().shared).toBe(after);
        // One that needs no copy any more is written as it is.
        Object.assign(inner, { user: 1 });
        expect(first?.().shared.inner).toBe(inner);
        Object.assign(inner, { user });
        expect(JSON.stringify(first?.().shared.inner)).toBe(
            '{"id":2,"user":{"id":1}}',
        );
    });

    it("are made anew where a getter throws", () => {
        class Broken {
            id = 1;

            constructor() {
                Object.defineProperty(this, "broken", {
                    get: () => {
                        throw new Error("broken");
                    },
                    enumerable: true,
                });
            }
        }

        class Itself extends Broken {
            jsonSerialize(): unknown {
                return this;
            }

            toJSON(): unknown {
                return this;
            }
        }

        // JS-only: PHP has no getters. A list of keys leaves the field out.
        for (const given of [
            Object.assign(new Broken(), { user }),
            new Itself(),
        ]) {
            const places = answersOf(given).map((answer) => answer());

            // The message of a failure would read the getter.
            expect(places[0] === places[1]).toBe(false);
            expect(JSON.stringify(places, ["id"])).toBe('[{"id":1},{"id":1}]');
        }
    });

    it("are the same ones for what a jsonSerialize() gives itself", () => {
        const itself = {
            jsonSerialize: () => itself as unknown,
            toJSON: () => itself as unknown,
        };
        Object.setPrototypeOf(itself, Holder.prototype);

        // JS-only: as for what it holds.
        for (const given of [[user], itself]) {
            const [first, second] = answersOf(given);

            expect(second()).toBe(first());
        }
    });
});

describe("encodeJsonAnswer", () => {
    /** What a toJSON() writes in the place of its object. */
    const answerOf = (given: unknown, source: object = new User()) =>
        encodeJsonAnswer(given, source, never, true);

    /** What another method writes, which JSON.stringify() would ask for the toJSON() of the object. */
    const outside = (source: object) =>
        encodeJsonAnswer(source, source, never, false);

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
            key: "",
            user: new User(),
        });
        expect(toJSON).toHaveBeenCalledOnce();
        // A plain object stands for a PHP array, whose items are never called.
        const data = { jsonSerialize: vi.fn(), a: 1 };
        expect(answerOf(data)).toBe(data);
        expect(data.jsonSerialize).not.toHaveBeenCalled();
    });

    it("asks the toJSON() of an object that gives itself", () => {
        class Itself extends Holder {
            jsonSerialize(): unknown {
                return this;
            }

            toJSON(key: string): unknown {
                return { key };
            }
        }

        const itself = new Itself([new User()]);
        const own = Object.assign(new Holder(1), {
            jsonSerialize: () => own as unknown,
            toJSON: () => "own",
        });

        // JS-only: PHP has no toJSON(), which hides a field here that the fields of the object would show.
        expect(outside(itself)).toStrictEqual({ key: "" });
        expect(outside(own)).toBe("own");
        expect(answerOf(itself)).toStrictEqual({ key: "" });
        expect(written([itself, { itself, own }])).toBe(
            '[{"key":"0"},{"itself":{"key":"itself"},"own":"own"}]',
        );
        expect(written([new Serializable(itself)])).toBe('[{"key":"0"}]');
    });

    it("writes the fields of an object whose toJSON() gives itself too", () => {
        class Money extends Number {
            jsonSerialize(): unknown {
                return this;
            }

            toJSON(): unknown {
                return this;
            }
        }

        class Itself extends Holder {
            jsonSerialize(): unknown {
                return this;
            }

            toJSON(): unknown {
                return this;
            }
        }

        const itself = new Itself([new User()]);

        const withMap = { map: new Map() };

        // JS-only: PHP has neither a toJSON() nor boxed values.
        expect(written([new Money(5)])).toBe("[5]");
        expect(
            written([
                Object.assign(new Money(5), withMap),
                new Serializable(Object.assign(Object(6), withMap)),
            ]),
        ).toBe("[5,6]");
        expect(JSON.stringify(outside(itself))).toBe('{"held":[{"id":1}]}');
        expect(written([{ itself }])).toBe('[{"itself":{"held":[{"id":1}]}}]');
    });

    it("writes the fields of an object that gives itself to its own toJSON()", () => {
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

describe("withoutJsonMethods", () => {
    it("gives an object that is asked for no JSON again", () => {
        class Itself extends User {
            toJSON() {
                return "asked again";
            }
        }

        const itself = new Itself();
        const fields = withoutJsonMethods(itself);

        // JS-only: PHP has no toJSON(), whose answer JSON.stringify() asks for no other one.
        expect(JSON.stringify([fields])).toBe('[{"id":1,"token":"t"}]');
        expect(written([fields, withoutJsonMethods(new User())])).toBe(
            '[{"id":1,"token":"t"},{"id":1,"token":"t"}]',
        );
        expect(fields).toBeInstanceOf(Itself);
        expect(itself.toJSON()).toBe("asked again");
        expect(written([withoutJsonMethods({ a: 1, toJSON: () => 2 })])).toBe(
            '[{"a":1}]',
        );
        expect(
            written([
                withoutJsonMethods({
                    jsonSerialize: { a: 1 },
                    toJSON: () => 2,
                }),
            ]),
        ).toBe('[{"jsonSerialize":{"a":1}}]');
        const asked = [[1], Object(1), Object("a"), Object(true)].map(
            (value) => Object.assign(value, { toJSON: () => 2 }) as unknown,
        );
        expect(written(asked)).toBe("[2,2,2,2]");
        expect(written(asked.map((value) => withoutJsonMethods(value)))).toBe(
            '[[1],1,"a",true]',
        );
    });

    it.each<[name: string, value: unknown]>([
        ["null", null],
        ["a scalar", 1],
        ["a function", () => 1],
        ["a plain object", { a: 1, jsonSerialize: () => 2 }],
        ["a list", [1]],
        ["an object without a method", new Holder(1)],
        ["a boxed value", Object(1)],
    ])("gives %s as it is", (_, value) => {
        // JS-only: nothing asks it.
        expect(withoutJsonMethods(value)).toBe(value);
    });
});

describe("jsonSerialized", () => {
    it("gives what the jsonSerialize() of an object gives, which runs on the object", () => {
        const user = new User();

        // docs/php-parity/Collection/json-nested.json, "jsonSerialize-user-item"
        expect(jsonSerialized(user)).toStrictEqual(user.jsonSerialize());
        expect(jsonSerialized(new Serializable(user))).toBe(user);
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

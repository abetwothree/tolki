import {
    encodeJson,
    encodeJsonEntries,
    jsonArray,
    jsonEncodable,
    walkJson,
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

/** An object without a method. */
class Holder {
    constructor(readonly held: unknown) {}
}

const outOfOrder = (item: unknown = "c") =>
    new Map<number, unknown>([
        [2, item],
        [0, "a"],
    ]);

describe("jsonEncodable", () => {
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
        ["a frozen object", Object.freeze({ a: Object.freeze([1]) })],
        [
            "an object whose toJSON() gives no object",
            { map: new Map(), user: new User(), toJSON: () => 1 },
        ],
    ])("gives %s that needs no change itself", (_, value) => {
        // JS-only: a PHP array is a value, so nothing there tells a copy from its source.
        expect(jsonEncodable(value, true)).toBe(value);
        expect(jsonEncodable(value, false)).toBe(value);
    });

    it.each([true, false])(
        "writes a Map as a list or a record at every depth (%s)",
        (callsJsonSerialize) => {
            const map = new Map([["k", [new Map([[0, "a"]])]]]);

            // docs/php-parity/Collection/json-nested.json, "jsonSerialize-list-item", "jsonSerialize-array-in-item"
            expect(
                jsonEncodable({ map, b: 1 }, callsJsonSerialize),
            ).toStrictEqual({ map: { k: [["a"]] }, b: 1 });
        },
    );

    it("keeps the order of a Map when what it gave is copied", () => {
        const item = outOfOrder(new User());
        // The first walk gives a record in the order of the Map, and the second one has to copy that.
        const once = jsonEncodable({ item }, false);

        // docs/php-parity/Collection/json-nested.json, "toJson-out-of-order-item", "toJson-user-in-item"
        expect(JSON.stringify(jsonEncodable(once, true))).toBe(
            '{"item":{"2":{"id":1},"0":"a"}}',
        );
    });

    it("writes the indexes that a list holds when it misses one", () => {
        const list = Object.assign([], { 0: new Map([["a", 1]]), 2: 3 });

        // docs/php-parity/Collection/json-nested.json, "jsonSerialize-missing-index-in-item"
        expect(jsonEncodable(list, false)).toStrictEqual({ 0: { a: 1 }, 2: 3 });
        // JS-only: a PHP array ends at its last item.
        expect(jsonEncodable(Object.assign([1], { length: 3 }), false)).toEqual(
            [1],
        );
    });

    it("calls jsonSerialize() at every depth only when asked to", () => {
        const user = new User();
        const data = { list: [user], holder: new Holder({ user }) };

        // docs/php-parity/Collection/json-nested.json, "toJson-user-in-object", "toJson-user-in-item"
        expect(JSON.stringify(jsonEncodable(data, true))).toBe(
            '{"list":[{"id":1}],"holder":{"held":{"user":{"id":1}}}}',
        );
        // docs/php-parity/Collection/json-nested.json, "jsonSerialize-user-in-item", "jsonSerialize-user-in-object"
        expect(jsonEncodable(data, false)).toBe(data);
        expect(jsonEncodable(user, false)).toBe(user);

        class UserMap extends Map<string, unknown> {
            jsonSerialize() {
                return { id: this.get("id") };
            }
        }

        const map = new UserMap(Object.entries(user));

        // JS-only: a Map of a class with a jsonSerialize() is an object, and no PHP array.
        expect(jsonEncodable(map, true)).toStrictEqual({ id: 1 });
        expect(jsonEncodable(map, false)).toBe(map);
    });

    it("calls jsonSerialize() on what one gives, until an object gives itself", () => {
        const itself = new (class extends User {
            held = new User();

            override jsonSerialize() {
                return this;
            }
        })();
        const outer = new (class extends User {
            override jsonSerialize() {
                return [itself];
            }
        })();

        // docs/php-parity/Collection/json-nested.json, "toJson-self-serializable-in-item",
        // "toJson-user-as-serialized-in-item"
        expect(JSON.stringify(jsonEncodable(outer, true))).toBe(
            '[{"id":1,"token":"t","held":{"id":1}}]',
        );
    });

    it("walks what a toJSON() gives only when it calls jsonSerialize()", () => {
        const toJSON = vi.fn(() => ({ user: new User(), map: new Map() }));
        const order = { toJSON };

        // JS-only: PHP has no toJSON().
        expect(jsonEncodable({ order }, false)).toStrictEqual({ order });
        expect(toJSON).not.toHaveBeenCalled();
        expect(jsonEncodable({ order }, true)).toStrictEqual({
            order: { user: { id: 1 }, map: [] },
        });
        expect(toJSON.mock.calls).toStrictEqual([["order"]]);
        expect(jsonEncodable(order, true)).toStrictEqual({
            user: { id: 1 },
            map: [],
        });
        expect(toJSON).toHaveBeenLastCalledWith("");
    });

    it("gives a toJSON() answer in a form that is not asked again", () => {
        class Itself extends Holder {
            toJSON() {
                return this;
            }
        }

        const itself = new Itself(1);
        const list = Object.assign([1], {
            toJSON() {
                return this;
            },
        });
        const shown = jsonEncodable(itself, true) as Itself;

        // JS-only: JSON.stringify() asks an object once, and would ask what stands in its place.
        expect(shown).toBeInstanceOf(Itself);
        expect(shown).not.toBe(itself);
        expect(shown.toJSON).toBeUndefined();
        expect(Object.keys(shown)).toStrictEqual(["held"]);
        expect(jsonEncodable(list, true)).toStrictEqual([1]);
        expect(jsonEncodable(list, true)).not.toHaveProperty("toJSON");
    });

    it("keeps a circular structure, as a circle of copies", () => {
        const holder = new Holder(undefined);
        const first: Record<string, unknown> = {
            list: [holder],
            map: new Map([["user", new User()]]),
        };
        Object.assign(holder, { held: first });
        const copy = jsonEncodable(first, true) as {
            list: Holder[];
            map: unknown;
        };

        // JS-only: PHP refuses it, and has no replacer that could cut it.
        expect(copy).not.toBe(first);
        expect(copy.list[0]).toBeInstanceOf(Holder);
        expect(copy.list[0]?.held).toBe(copy);
        expect(copy.map).toStrictEqual({ user: { id: 1 } });
        expect(first["map"]).toBeInstanceOf(Map);
        // docs/php-parity/Collection/json-nested.json, "toJson-circular-objects"
        expect(() => JSON.stringify(copy)).toThrow(TypeError);
    });

    it("asks an object only when it is read, where a cycle runs through new objects", () => {
        const calls = vi.fn();

        class Model extends User {
            other: unknown = this;

            override jsonSerialize() {
                calls();

                return { id: this.id, other: this.other };
            }
        }

        const model = new Model();
        const cut = (key: string, value: unknown) =>
            key === "last" ? undefined : value;
        model.other = { model, at: new Date(0), last: model };

        // JS-only: PHP has no replacer.
        const shown = jsonEncodable(model, true) as Record<string, object>;
        expect(Object.keys(shown)).toStrictEqual(["id", "other"]);
        expect(Object.keys(shown["other"] ?? {})).toStrictEqual([
            "model",
            "at",
            "last",
        ]);

        const circle = new Model();
        const [list] = jsonEncodable([[circle]], true) as [[Model]];
        calls.mockClear();
        expect(Object.keys(list[0])).toStrictEqual(["id", "other"]);
        expect(calls).toHaveBeenCalledOnce();
        expect(list[0]).toBe(list[0]);
        expect(
            JSON.stringify(list, (key, value) =>
                key === "other" ? undefined : value,
            ),
        ).toBe('[{"id":1}]');
        expect(
            JSON.stringify(shown, (key, value) =>
                key === "model" ? 0 : cut(key, value),
            ),
        ).toBe('{"id":1,"other":{"model":0,"at":"1970-01-01T00:00:00.000Z"}}');
        expect(() => JSON.stringify(list)).toThrow("512 levels");
    });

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

        const holder = jsonEncodable(new Holder(new Map()), true);
        const copy = jsonEncodable(held, true) as object;
        const plain = jsonEncodable(data, false) as Record<string, object>;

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
        expect(Object.getPrototypeOf(jsonEncodable(bare, false))).toBeNull();
    });

    it("leaves out what an object inherits", () => {
        const prototype = { user: new User(), itself: {} };
        prototype.itself = prototype;
        const value = Object.assign(Object.create(prototype), { a: 1 });

        // JS-only: JSON.stringify() writes own keys only, as PHP objects have no prototype.
        expect(jsonEncodable(value, true)).toBe(value);
    });

    it("counts the levels of containers alone", () => {
        /** Put a value below a number of lists. */
        const below = (levels: number, value: unknown) => {
            let held = value;

            for (let level = 0; level < levels; level++) {
                held = [held];
            }

            return held;
        };

        // docs/php-parity/Collection/json-nested.json, "toJson-512-levels"
        for (const value of [[], {}, new Map(), new Holder(1), new Array(1)]) {
            expect(() => jsonEncodable(below(511, value), true)).not.toThrow();

            // JS-only: Laravel gives false there, which is no text.
            // docs/php-parity/Collection/json-nested.json, "toJson-513-levels"
            const encode = () =>
                JSON.stringify(jsonEncodable(below(512, value), true));
            expect(encode).toThrow(TypeError);
            expect(encode).toThrow("512 levels");
        }

        // JS-only: neither a scalar nor what JavaScript writes itself is a level.
        for (const value of [below(512, 1), below(512, new Date(0))]) {
            expect(jsonEncodable(value, true)).toBe(value);
        }

        // docs/php-parity/Collection/json-nested.json, "toJson-512-collections"
        expect(jsonEncodable(below(511, new User()), true)).toStrictEqual(
            below(511, { id: 1 }),
        );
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

describe("walkJson", () => {
    /** A class that stands for a PHP array, as a collection does. */
    class Items {
        constructor(readonly held: unknown[]) {}

        jsonSerialize(): unknown {
            return "its own";
        }
    }

    const encodeCollection = vi.fn(
        (
            value: object,
            walk: Parameters<typeof encodeJson>[1],
            depth: number,
        ) =>
            value instanceof Items
                ? encodeJsonEntries(
                      value,
                      (items) => [...items.held.entries()],
                      encodeJson,
                      walk,
                      depth,
                  )
                : undefined,
    );

    it("converts a collection in the same walk", () => {
        const items = new Items([new User(), new Items([new Map()])]);
        const convert = (value: unknown, asks: boolean) =>
            walkJson({ asks, encodeCollection }, (walk, depth) =>
                encodeJson(value, walk, "", depth),
            );

        // docs/php-parity/Collection/json-nested.json, "toJson-user-in-collection", "jsonSerialize-user-in-collection"
        expect(convert({ items }, true)).toStrictEqual({
            items: [{ id: 1 }, [[]]],
        });
        expect(convert({ items }, false)).toStrictEqual({ items });
        expect(jsonEncodable(items, true)).toBe("its own");
    });

    it("walks again past 512 levels", () => {
        const encodeFrom = (depth: number) =>
            vi.fn((walk: Parameters<typeof encodeJson>[1]) =>
                encodeJson([[]], walk, "", depth),
            );
        const deepest = encodeFrom(510);
        const deeper = encodeFrom(511);
        const options = Object.freeze({ asks: true });

        // docs/php-parity/Collection/json-nested.json, "toJson-512-levels", "toJson-513-levels"
        expect(walkJson(options, deepest)).toStrictEqual([[]]);
        expect(deepest).toHaveBeenCalledOnce();
        // The second walk goes only where its answer is read, and refuses what lies too deep there.
        const encoded = walkJson(options, deeper);
        expect(deeper).toHaveBeenCalledTimes(2);
        expect(() => JSON.stringify(encoded)).toThrow("512 levels");
    });

    it.each<[name: string, onError: (error: unknown) => unknown]>([
        [
            "let the error through",
            (error) => {
                throw error;
            },
        ],
        ["catch the error", () => "caught"],
    ])(
        "does not walk twice as often for each method that starts a walk, where they %s",
        (_, onError) => {
            const calls = vi.fn();
            let value: unknown = [1];

            for (let time = 0; time < 40; time++) {
                const held = value;
                value = {
                    toJSON: () => {
                        calls();

                        try {
                            return calls.mock.calls.length > 20_000
                                ? "too many"
                                : jsonEncodable(held, true);
                        } catch (error) {
                            return onError(error);
                        }
                    },
                };
            }

            // JS-only: PHP has no toJSON().
            expect(jsonEncodable(value, true)).toStrictEqual([1]);
            expect(calls.mock.calls.length).toBeLessThan(1000);
        },
    );

    it("walks again after an error when a text is written, and lets it through otherwise", () => {
        const error = new TypeError("mine");
        const encode = vi.fn(() => {
            throw error;
        });

        // JS-only: PHP gives the caller the exception of a jsonSerialize() too, and has no replacer that may leave out
        // the object that throws.
        expect(() => walkJson({ asks: false }, encode)).toThrow(error);
        expect(encode).toHaveBeenCalledOnce();
        expect(() => walkJson({ asks: true }, encode)).toThrow(error);
        expect(encode).toHaveBeenCalledTimes(3);
    });
});

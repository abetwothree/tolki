import { jsonArray, jsonEncodable } from "@tolki/path";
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
            "an object with a toJSON()",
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

    it("counts the levels from the depth it is given", () => {
        // docs/php-parity/Collection/json-nested.json, "toJson-512-levels"
        for (const value of [[], {}, new Map(), new Holder(1), new Array(1)]) {
            expect(() => jsonEncodable(value, true, 511)).not.toThrow();
            // JS-only: Laravel gives false there, which is no text.
            // docs/php-parity/Collection/json-nested.json, "toJson-513-levels"
            expect(() => jsonEncodable(value, true, 512)).toThrow(TypeError);
            expect(() => jsonEncodable(value, true, 512)).toThrow("512 levels");
        }

        // JS-only: neither a scalar nor what JavaScript writes itself is a level.
        const date = new Date(0);
        expect(jsonEncodable(1, true, 512)).toBe(1);
        expect(jsonEncodable(date, true, 512)).toBe(date);
        // docs/php-parity/Collection/json-nested.json, "toJson-512-collections"
        expect(jsonEncodable(new User(), true, 511)).toStrictEqual({ id: 1 });
    });
});

describe("jsonArray", () => {
    it("gives a list when the keys run from 0, else a record in their order", () => {
        const same = (item: unknown) => item;

        // docs/php-parity/Collection/json-nested.json, "jsonSerialize-list-item", "jsonSerialize-keys-from-one-item",
        // "jsonSerialize-out-of-order-item", "jsonSerialize-empty-in-item"
        expect(
            jsonArray(
                [
                    [0, "a"],
                    [1, "b"],
                ],
                same,
            ),
        ).toStrictEqual(["a", "b"]);
        expect(
            jsonArray(
                [
                    [1, "a"],
                    [2, "b"],
                ],
                same,
            ),
        ).toStrictEqual({ 1: "a", 2: "b" });
        expect(
            JSON.stringify(jsonArray([...outOfOrder().entries()], same)),
        ).toBe('{"2":"c","0":"a"}');
        expect(jsonArray([], same)).toStrictEqual([]);
    });

    it("gives a record in the order of its Map that can still change", () => {
        const record = jsonArray([...outOfOrder()], (item) => item) as Record<
            string,
            unknown
        >;
        record["b"] = 1;
        delete record["2"];

        // JS-only: a PHP array holds its order itself.
        expect(Object.keys(record)).toStrictEqual(["0", "b"]);
        expect(() => Object.freeze(record)).not.toThrow();
    });

    it("converts each item once, one level further down", () => {
        const encodeItem = vi.fn((item: unknown) => [item]);

        // docs/php-parity/Collection/json-nested.json, "toJson-512-levels", "toJson-513-levels"
        expect(jsonArray([["a", 1]], encodeItem, 511)).toStrictEqual({
            a: [1],
        });
        expect(encodeItem.mock.calls).toStrictEqual([[1, 512]]);
        expect(() => jsonArray([["a", 1]], encodeItem, 512)).toThrow(TypeError);
        expect(encodeItem).toHaveBeenCalledOnce();
    });
});

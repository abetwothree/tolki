import * as Obj from "@tolki/obj";
import { describe, expectTypeOf, it } from "vitest";

import { abc, numberList, profile, unknownObject, user } from "./fixtures.js";

declare const maybeKey: string | null;
declare const maybeAge: "age" | undefined;

describe("obj write type tests", () => {
    describe("set", () => {
        it("adds a new top-level key", () => {
            expectTypeOf(
                Obj.set(user, "email", "x@example.com"),
            ).toEqualTypeOf<{
                name: string;
                age: number;
                address: { city: string; zip: number };
                email: string;
            }>();
        });

        it("replaces an existing key's type", () => {
            expectTypeOf(Obj.set(abc, "a", "one")).toEqualTypeOf<{
                b: number;
                c: number;
                a: string;
            }>();
        });

        it("writes through a dot path, creating missing objects", () => {
            expectTypeOf(
                Obj.set(user, "address.street", "Main"),
            ).toEqualTypeOf<{
                name: string;
                age: number;
                address: { city: string; zip: number; street: string };
            }>();
            expectTypeOf(Obj.set({}, "a.b.c", true)).toEqualTypeOf<{
                a: { b: { c: boolean } };
            }>();
        });

        it("replaces a scalar segment with an object", () => {
            expectTypeOf(
                Obj.set({ products: "desk" }, "products.desk.price", 200),
            ).toEqualTypeOf<{ products: { desk: { price: number } } }>();
        });

        it("returns the value for a null key and a loose record for a widened key", () => {
            const key: string = "k";

            expectTypeOf(Obj.set(user, null, 5)).toEqualTypeOf<number>();
            expectTypeOf(Obj.set(user, key, 5)).toEqualTypeOf<
                Record<string, unknown>
            >();
        });

        it("empties a list and falls back for unknown data", () => {
            expectTypeOf(Obj.set(numberList, "a", 1)).toEqualTypeOf<
                Record<string, never>
            >();
            expectTypeOf(Obj.set(unknownObject, "a", 1)).toEqualTypeOf<
                Record<string, unknown>
            >();
        });

        it("adds the value to the result for a key that may be null or undefined", () => {
            expectTypeOf(Obj.set(user, maybeAge, 31)).toEqualTypeOf<
                | {
                      name: string;
                      age: number;
                      address: { city: string; zip: number };
                  }
                | number
            >();
            expectTypeOf(Obj.set(user, maybeKey, 5)).toEqualTypeOf<
                Record<string, unknown> | number
            >();
        });

        it("keeps a Map on the path a Map, adding the new key", () => {
            // docs/php-parity/Arr/set.json, "set-nested-append-keeps-key-order": the Map stands for the nested array.
            expectTypeOf(
                Obj.set({ m: new Map<string, number>() }, "m.n", 1),
            ).toEqualTypeOf<{ m: Map<string | number, number> }>();
        });

        it("answers a record for a Map given as the data", () => {
            // JS-only: a Map given as the whole data becomes the record from() builds.
            expectTypeOf(
                Obj.set(new Map<string, number>(), "n", 1),
            ).toEqualTypeOf<Record<string, unknown>>();
        });

        it("adds the value for a nullable key on a list or unknown data too", () => {
            expectTypeOf(Obj.set(numberList, maybeKey, 1)).toEqualTypeOf<
                Record<string, never> | number
            >();
            expectTypeOf(Obj.set(unknownObject, maybeKey, 1)).toEqualTypeOf<
                Record<string, unknown> | number
            >();
        });
    });

    describe("add", () => {
        it("unions the new value with a nullable existing one", () => {
            expectTypeOf(Obj.add(profile, "age", "unknown")).toEqualTypeOf<{
                name: string;
                nick?: string;
                boss: { name: string } | null;
                age: number | string;
            }>();
        });

        it("creates the parent for a missing dotted key", () => {
            expectTypeOf(Obj.add({}, "developer.name", "Ferid")).toEqualTypeOf<{
                developer: { name: string };
            }>();
        });
    });

    describe("push", () => {
        it("appends to the list at a path", () => {
            expectTypeOf(Obj.push({ tags: ["a"] }, "tags", "b")).toEqualTypeOf<{
                tags: string[];
            }>();
            expectTypeOf(
                Obj.push({}, "office.furniture", "Desk"),
            ).toEqualTypeOf<{ office: { furniture: string[] } }>();
        });

        it("appends under the next integer key for a null key", () => {
            expectTypeOf(Obj.push({ a: "x" }, null, 1)).toEqualTypeOf<
                { a: string } & Record<number, number>
            >();
        });

        it("answers a record for a Map given as the data", () => {
            // JS-only: a Map given as the whole data becomes the record from() builds.
            expectTypeOf(
                Obj.push(new Map<string, number[]>(), "n", 1),
            ).toEqualTypeOf<Record<string, unknown>>();
        });

        it("types what is at the path: an object or Map gains integer keys, a list grows", () => {
            // docs/php-parity/Arr/push.json, "push-assoc-leaf-appends" and
            // "push-out-of-order-leaf-appends-after-highest", where the Map stands for the array at the key.
            expectTypeOf(Obj.push({ x: { k: 1 } }, "x", "v").x).toEqualTypeOf<
                { k: number } & Record<number, string>
            >();
            expectTypeOf(
                Obj.push({ m: new Map<number, string>() }, "m", "x").m,
            ).toEqualTypeOf<Map<number, string>>();
            expectTypeOf(
                Obj.push({ m: new Map<string, number>() }, "m", "x").m,
            ).toEqualTypeOf<Map<string | number, number | string>>();
            expectTypeOf(
                Obj.push({ items: ["a"] }, "items", "b").items,
            ).toEqualTypeOf<string[]>();
        });

        it("adds the list a missing key is created as, where the path may be missing", () => {
            // docs/php-parity/Arr/push.json, "push at a missing key creates the array" and "push-assoc-leaf-appends".
            expectTypeOf(
                Obj.push({} as { x?: { k: number } }, "x", "v").x,
            ).toEqualTypeOf<
                ({ k: number } & Record<number, string>) | string[]
            >();
            expectTypeOf(
                Obj.push({} as { m?: Map<number, string> }, "m", "v").m,
            ).toEqualTypeOf<Map<number, string> | string[]>();
        });

        it("keeps the list type for a Date at the key, which push rejects", () => {
            // JS-only: a Date is not a plain object, so push throws for it, and the type keeps the list it always had.
            expectTypeOf(Obj.push({ d: new Date() }, "d", 1).d).toEqualTypeOf<
                number[]
            >();
        });
    });

    describe("prepend", () => {
        it("puts the new key first", () => {
            expectTypeOf(Obj.prepend(abc, 0, "zero")).toEqualTypeOf<{
                zero: number;
                a: number;
                b: number;
                c: number;
            }>();
        });

        it("lets the prepended value replace an existing key", () => {
            expectTypeOf(
                Obj.prepend({ a: 1, b: 2 }, "nine", "b"),
            ).toEqualTypeOf<{ b: string; a: number }>();
        });

        it("replaces an existing integer key without collapsing the record", () => {
            // docs/php-parity/Arr/prepend.json,
            // "d6-prepend-existing-integer-key" (key 1) and "r3-prepend-extra-keys",
            // "existing-integer-key-2" (key 2). PHP lists the prepended key first; JS
            // enumerates an integer-like key in ascending order, so only the values move.
            expectTypeOf(Obj.prepend({ 1: "a", b: 2 }, "z", 1)).toEqualTypeOf<{
                1: string;
                b: number;
            }>();
            expectTypeOf(
                Obj.prepend({ 1: "a", 2: "b", c: 3 }, "z", 2),
            ).toEqualTypeOf<{ 2: string; 1: string; c: number }>();
        });

        it("types a float key as the integer key PHP truncates it to", () => {
            // docs/php-parity/Arr/prepend.json, "prepend-key-cast":
            // @Arr::prepend(['a' => 1, 1 => 'x'], 'v', 1.5) -> {"1": "v", "a": 1}.
            expectTypeOf(
                Obj.prepend({ a: 1, 1: "x" }, "v", 1.5),
            ).toEqualTypeOf<{ 1: string; a: number }>();

            // Same row, "negative-float": (['a' => 1], 'v', -2.7) -> {"-2": "v", "a": 1}.
            expectTypeOf(Obj.prepend({ a: 1 }, "v", -2.7)).toEqualTypeOf<{
                [-2]: string;
                a: number;
            }>();
        });

        it("keeps a float that truncates to minus zero on the wide-number row", () => {
            // docs/php-parity/Arr/prepend.json,
            // "r3-prepend-extra-keys", "negative-float-above-minus-one": PHP stores key
            // int:0 for -0.5. JS-only from there on: "-0" names no TypeScript literal
            // type, so the row stays as wide as it was before truncation was modelled.
            expectTypeOf(Obj.prepend({ a: 1 }, "v", -0.5)).toEqualTypeOf<{
                [x: `${number}`]: string;
                a: number;
            }>();
        });

        it("files a null key under the empty string", () => {
            expectTypeOf(Obj.prepend({ one: 1 }, 0, null)).toEqualTypeOf<{
                "": number;
                one: number;
            }>();
        });

        it("unshifts under integer keys when no key is given", () => {
            expectTypeOf(Obj.prepend({ one: 1 }, 0)).toEqualTypeOf<
                { one: number } & Record<number, number>
            >();
        });

        it("holds a Map's values and the prepended one, with or without a key", () => {
            const map = new Map([[2, "c"]]);

            expectTypeOf(Obj.prepend(map, 0)).toEqualTypeOf<
                Record<string, string | number>
            >();
            expectTypeOf(Obj.prepend(map, true, "k")).toEqualTypeOf<
                Record<string, string | boolean>
            >();
            expectTypeOf(Obj.prepend(map, "z", null)).toEqualTypeOf<
                Record<string, string>
            >();
        });
    });

    describe("pull", () => {
        it("destructures a typed value and the remaining object", () => {
            const { value, data } = Obj.pull(user, "age");

            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(data).toEqualTypeOf<{
                name: string;
                address: { city: string; zip: number };
            }>();
        });

        it("removes a nested leaf and honours a default", () => {
            const { value, data } = Obj.pull(user, "address.city", "none");

            expectTypeOf(value).toEqualTypeOf<string>();
            expectTypeOf(data).toEqualTypeOf<{
                name: string;
                age: number;
                address: { zip: number };
            }>();
        });

        it("adds null for a key that may be missing", () => {
            expectTypeOf(Obj.pull(profile, "nick").value).toEqualTypeOf<
                string | null
            >();
        });

        it("names no type for a key that a caller's own type of object does not declare", () => {
            const named = <T extends { id: number }>(row: T) => {
                const name = Obj.pull(row, "name").value;

                return name as string;
            };
            const size = <T extends { id: number }>(row: T): number => {
                const name = Obj.pull(row, "name").value;

                return typeof name === "string" ? name.length : 0;
            };

            expectTypeOf(named({ id: 1 })).toEqualTypeOf<string>();
            expectTypeOf(size({ id: 1 })).toEqualTypeOf<number>();
            const wrong = <T extends { id: number }>(row: T): string =>
                // @ts-expect-error -- the object may hold anything there.
                Obj.pull(row, "name").value;
            expectTypeOf(wrong).toBeFunction();
        });

        it("answers an untyped value and a record for a Map given as the data", () => {
            // JS-only: a Map given as the whole data becomes the record from() builds.
            expectTypeOf(
                Obj.pull(new Map<string, number>(), "n"),
            ).toEqualTypeOf<{
                value: unknown;
                data: Record<string, unknown>;
            }>();
        });
    });
});

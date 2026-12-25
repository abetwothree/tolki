import * as Obj from "@tolki/obj";
import { describe, expectTypeOf, it } from "vitest";

import {
    abc,
    constRecord,
    mapOrList,
    mapUnion,
    maybeMap,
    numberList,
    numberMap,
    profile,
    scores,
    tree,
    unknownObject,
    user,
} from "./fixtures.js";

declare const nullableKey: string | null;

describe("obj subset type tests", () => {
    describe("get", () => {
        it("resolves a literal key and a nested dot path", () => {
            expectTypeOf(Obj.get(user, "name")).toEqualTypeOf<string>();
            expectTypeOf(Obj.get(user, "address.city")).toEqualTypeOf<string>();
        });

        it("reads a number-keyed record and a dotted top-level key the way get() does", () => {
            expectTypeOf(
                Obj.get({} as Record<number, string>, 1),
            ).toEqualTypeOf<string | null>();
            expectTypeOf(Obj.get({ "a.b": 1 }, "a.b")).toEqualTypeOf<number>();
        });

        it("keeps the typed rows for a forwarded nullable key", () => {
            // A null key answers the object itself, a string key the path, and a
            // forwarded union used to drop both and answer `unknown`. `nullableKey`
            // is declared, not initialized, so it is not narrowed back to `string`.
            expectTypeOf(Obj.get(user, nullableKey)).toEqualTypeOf<
                | typeof user
                | string
                | number
                | { city: string; zip: number }
                | null
            >();
            expectTypeOf(Obj.get(user, nullableKey, "fallback")).toEqualTypeOf<
                typeof user | string | number | { city: string; zip: number }
            >();
        });

        it("drops the default for a path the type guarantees", () => {
            expectTypeOf(
                Obj.get(user, "age", "fallback"),
            ).toEqualTypeOf<number>();
        });

        it("adds the default only where the path may be missing", () => {
            expectTypeOf(Obj.get(profile, "nick")).toEqualTypeOf<
                string | null
            >();
            expectTypeOf(
                Obj.get(profile, "nick", "anon"),
            ).toEqualTypeOf<string>();
            expectTypeOf(Obj.get(profile, "boss.name")).toEqualTypeOf<
                string | null
            >();
            expectTypeOf(Obj.get(scores, "x", 0)).toEqualTypeOf<number>();
        });

        it("keeps a null leaf instead of the default", () => {
            expectTypeOf(Obj.get(profile, "boss")).toEqualTypeOf<{
                name: string;
            } | null>();
        });

        it("returns the default for a key the type does not have", () => {
            expectTypeOf(Obj.get(user, "missing")).toEqualTypeOf<null>();
            expectTypeOf(
                Obj.get(user, "missing", () => 5),
            ).toEqualTypeOf<number>();
        });

        it("names no type for a key that a caller's own type of object does not declare", () => {
            const named = <T extends { id: number }>(row: T) => {
                const name = Obj.get(row, "name");

                return name as string;
            };
            const size = <T extends { id: number }>(row: T): number => {
                const name = Obj.get(row, "name");

                return typeof name === "string" ? name.length : 0;
            };

            expectTypeOf(named({ id: 1 })).toEqualTypeOf<string>();
            expectTypeOf(size({ id: 1 })).toEqualTypeOf<number>();
            const wrong = <T extends { id: number }>(row: T): string =>
                // @ts-expect-error -- the object may hold anything there.
                Obj.get(row, "name");
            expectTypeOf(wrong).toBeFunction();
        });

        it("traverses a nested list by index", () => {
            expectTypeOf(
                Obj.get({ products: [{ name: "desk" }] }, "products.0.name"),
            ).toEqualTypeOf<string | null>();
        });

        it("reads a Map's value through a dot path, or null for a key the Map may lack", () => {
            // docs/php-parity/Arr/get.json, "get-nested-out-of-order-keys": the Map stands for the nested array.
            expectTypeOf(
                Obj.get({ m: new Map<string, number>() }, "m.n"),
            ).toEqualTypeOf<number | null>();
        });

        it("reads a Map given as the data by its key", () => {
            // JS-only: PHP has no Map; one given as the whole data is read by the key PHP stores.
            expectTypeOf(Obj.get(new Map<string, number>(), "n")).toEqualTypeOf<
                number | null
            >();
        });

        it("returns the whole object for a null key", () => {
            expectTypeOf(Obj.get(user, null)).toEqualTypeOf<{
                name: string;
                age: number;
                address: { city: string; zip: number };
            }>();
        });

        it("widens a non-literal key to every reachable value", () => {
            const key: string = "name";

            expectTypeOf(Obj.get(user, key)).toEqualTypeOf<
                string | number | { city: string; zip: number } | null
            >();
        });

        it("keeps literal value types and stays bounded on recursive types", () => {
            expectTypeOf(Obj.get(constRecord, "b")).toEqualTypeOf<"two">();
            expectTypeOf(Obj.get(tree, "children.0.value")).toEqualTypeOf<
                number | null
            >();
        });

        it("returns the default for a list, reads a Map by its key, and unknown for unknown data", () => {
            expectTypeOf(Obj.get(numberList, 0)).toEqualTypeOf<null>();
            // JS-only: PHP has no Map; one given as the whole data is read by the key PHP stores.
            expectTypeOf(Obj.get(numberMap, "a", "d")).toEqualTypeOf<
                number | string
            >();
            expectTypeOf(Obj.get(unknownObject, "a")).toEqualTypeOf<unknown>();
        });
    });

    describe("only", () => {
        it("picks one key or a list of keys", () => {
            expectTypeOf(Obj.only(user, "name")).toEqualTypeOf<{
                name: string;
            }>();
            expectTypeOf(Obj.only(user, ["name", "age"])).toEqualTypeOf<{
                name: string;
                age: number;
            }>();
        });

        it("keeps an optional key optional", () => {
            expectTypeOf(Obj.only(profile, ["nick"])).toEqualTypeOf<{
                nick?: string;
            }>();
        });

        it("returns an empty record for null keys", () => {
            expectTypeOf(Obj.only(user, null)).toEqualTypeOf<
                Record<string, never>
            >();
        });

        it("makes the object partial for keys it cannot verify", () => {
            const keys: string[] = ["name"];

            expectTypeOf(Obj.only(user, keys)).toEqualTypeOf<
                Partial<{
                    name: string;
                    age: number;
                    address: { city: string; zip: number };
                }>
            >();
        });

        it("empties a list for a readonly keys constant, reads a Map's values, and still picks typed data's keys", () => {
            const indexes = [0] as const;
            const names = ["name"] as const;

            expectTypeOf(Obj.only(numberList, indexes)).toEqualTypeOf<
                Record<string, never>
            >();
            // obj.only reads a Map's own entries, so the values it keeps are the Map's.
            expectTypeOf(Obj.only(numberMap, names)).toEqualTypeOf<
                Record<string, number>
            >();
            expectTypeOf(Obj.only(user, names)).toEqualTypeOf<{
                name: string;
            }>();
        });

        it("keeps a Map's values under string keys, whatever its key type", () => {
            expectTypeOf(Obj.only(new Map([[2, "c"]]), [2, 0])).toEqualTypeOf<
                Record<string, string>
            >();
            expectTypeOf(Obj.only(numberMap, "a")).toEqualTypeOf<
                Record<string, number>
            >();
            expectTypeOf(Obj.only(numberMap, null)).toEqualTypeOf<
                Record<string, number>
            >();
        });

        it("keeps a union of Maps' values, and answers the widest row for a Map in any other union", () => {
            expectTypeOf(Obj.only(mapUnion, ["a", 2])).toEqualTypeOf<
                Record<string, string | number>
            >();
            expectTypeOf(Obj.only(maybeMap, [2])).toEqualTypeOf<
                Record<string, unknown>
            >();
            expectTypeOf(Obj.only(mapOrList, [2])).toEqualTypeOf<
                Record<string, unknown>
            >();
        });

        it("accepts a readonly key list it cannot verify", () => {
            const keys: readonly string[] = ["name"];

            expectTypeOf(Obj.only(user, keys)).toEqualTypeOf<
                Partial<{
                    name: string;
                    age: number;
                    address: { city: string; zip: number };
                }>
            >();
            expectTypeOf(Obj.only(unknownObject, keys)).toEqualTypeOf<
                Record<string, unknown>
            >();
        });
    });

    describe("except and forget", () => {
        it("omit one key or a list of keys", () => {
            expectTypeOf(Obj.except(user, "age")).toEqualTypeOf<{
                name: string;
                address: { city: string; zip: number };
            }>();
            expectTypeOf(Obj.forget(user, ["age", "address"])).toEqualTypeOf<{
                name: string;
            }>();
        });

        it("omit a nested leaf through a dot path", () => {
            expectTypeOf(Obj.except(user, "address.city")).toEqualTypeOf<{
                name: string;
                age: number;
                address: { zip: number };
            }>();
            expectTypeOf(
                Obj.forget(user, ["name", "address.zip"]),
            ).toEqualTypeOf<{ age: number; address: { city: string } }>();
        });

        it("leave the object unchanged for a path it does not have", () => {
            expectTypeOf(Obj.except(abc, "z.y")).toEqualTypeOf<{
                a: number;
                b: number;
                c: number;
            }>();
        });

        it("make every level optional for keys they cannot verify", () => {
            const key: string = "a";

            expectTypeOf(Obj.except({ a: { b: 1 } }, key)).toEqualTypeOf<{
                a?: { b?: number };
            }>();
        });

        it("empty a list and fall back for unknown data", () => {
            expectTypeOf(Obj.except(numberList, 0)).toEqualTypeOf<
                Record<string, never>
            >();
            expectTypeOf(Obj.forget(unknownObject, "a")).toEqualTypeOf<
                Record<string, unknown>
            >();
        });

        it("empty a list, keep a Map's other entries for a readonly keys constant, and still omit typed data's keys", () => {
            const hidden = ["password", "token"] as const;
            const account = { id: 1, password: "p", token: "t" };

            expectTypeOf(Obj.except(numberList, hidden)).toEqualTypeOf<
                Record<string, never>
            >();
            // JS-only: a Map given as the whole data becomes the record from() builds.
            expectTypeOf(Obj.forget(numberMap, hidden)).toEqualTypeOf<
                Record<string, unknown>
            >();
            expectTypeOf(Obj.except(account, hidden)).toEqualTypeOf<{
                id: number;
            }>();
            expectTypeOf(Obj.forget(account, hidden)).toEqualTypeOf<{
                id: number;
            }>();
        });

        it("keep a Map's other entries in the record from() builds", () => {
            // JS-only: a Map given as the whole data becomes the record from() builds.
            expectTypeOf(Obj.except(numberMap, "a")).toEqualTypeOf<
                Record<string, unknown>
            >();
            expectTypeOf(Obj.except(numberMap, ["a"])).toEqualTypeOf<
                Record<string, unknown>
            >();
        });

        it("accept a readonly key list for nullable or unknown data", () => {
            const hidden: readonly (string | number)[] = ["name", 0];

            expectTypeOf(Obj.except(profile.boss, hidden)).toEqualTypeOf<
                Record<string, unknown>
            >();
            expectTypeOf(Obj.forget(unknownObject, hidden)).toEqualTypeOf<
                Record<string, unknown>
            >();
            expectTypeOf(Obj.except(abc, hidden)).toEqualTypeOf<
                Partial<{ a: number; b: number; c: number }>
            >();
        });
    });

    describe("onlyValues and exceptValues", () => {
        it("keep the per-key types as optional", () => {
            expectTypeOf(Obj.onlyValues(abc, [1, 2])).toEqualTypeOf<
                Partial<{ a: number; b: number; c: number }>
            >();
            expectTypeOf(Obj.exceptValues(abc, "1", true)).toEqualTypeOf<
                Partial<{ a: number; b: number; c: number }>
            >();
        });

        it("keeps a list's entries index-keyed for the rejects-first row", () => {
            expectTypeOf(Obj.onlyValues(numberList, 1)).toEqualTypeOf<
                Record<number, unknown>
            >();
            expectTypeOf(Obj.exceptValues(numberList, 1)).toEqualTypeOf<
                Record<number, unknown>
            >();
        });
    });
});

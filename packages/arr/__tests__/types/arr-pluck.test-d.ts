import * as Arr from "@tolki/arr";
import { describe, expectTypeOf, it } from "vitest";

import {
    ageItems,
    metaTagItems,
    nameItems,
    nestedUsers,
    tagItems,
    users,
} from "./fixtures.js";

describe("arr pluck type tests", () => {
    describe("literal string path without a key", () => {
        it("resolves a top-level property type", () => {
            expectTypeOf(Arr.pluck(nameItems, "name")).toEqualTypeOf<
                string[]
            >();
        });

        it("resolves a numeric property type", () => {
            expectTypeOf(Arr.pluck(ageItems, "age")).toEqualTypeOf<number[]>();
        });

        it("resolves a nested dot path", () => {
            const data = [{ user: { name: "John" } }];
            expectTypeOf(Arr.pluck(data, "user.name")).toEqualTypeOf<
                string[]
            >();
        });

        it("resolves a deeply nested dot path", () => {
            const data = [{ a: { b: { c: true } } }];
            expectTypeOf(Arr.pluck(data, "a.b.c")).toEqualTypeOf<boolean[]>();
        });

        it("resolves an object-valued property", () => {
            // `metaTagItems` carries an extra `id` field the assertion
            // doesn't care about — plucking "meta" only depends on the
            // `meta` property's own type, so the extra field is harmless.
            expectTypeOf(Arr.pluck(metaTagItems, "meta")).toEqualTypeOf<
                { tag: string }[]
            >();
        });

        it("resolves an array-valued property", () => {
            expectTypeOf(Arr.pluck(tagItems, "tags")).toEqualTypeOf<
                string[][]
            >();
        });

        it("resolves a union-valued property", () => {
            const data: { v: string | number }[] = [{ v: "a" }];
            expectTypeOf(Arr.pluck(data, "v")).toEqualTypeOf<
                (string | number)[]
            >();
        });

        it("maps an optional property's undefined to null", () => {
            // `itemPathReader` substitutes `null` for any segment that
            // resolves to `undefined`, so an optional property
            // must type as `T | null`, not `T | undefined` — the runtime
            // never actually produces `undefined` in the result.
            const data: { a?: string }[] = [{ a: "x" }, {}];
            expectTypeOf(Arr.pluck(data, "a")).toEqualTypeOf<
                (string | null)[]
            >();
        });

        it("resolves through an optional intermediate as a nullable result", () => {
            // `itemPathReader` returns null for the whole item when an
            // intermediate segment is undefined, so the value type is the
            // leaf type unioned with null — not unknown.
            const data: { user?: { name: string } }[] = [
                { user: { name: "Taylor" } },
                {},
            ];
            expectTypeOf(Arr.pluck(data, "user.name")).toEqualTypeOf<
                (string | null)[]
            >();
        });

        it("resolves through a nullable intermediate as a nullable result", () => {
            const data: { user: { name: string } | null }[] = [
                { user: { name: "Abigail" } },
                { user: null },
            ];
            expectTypeOf(Arr.pluck(data, "user.name")).toEqualTypeOf<
                (string | null)[]
            >();
        });

        it("falls back to unknown[] for a non-existent property", () => {
            expectTypeOf(Arr.pluck(nameItems, "missing")).toEqualTypeOf<
                unknown[]
            >();
        });

        it("falls back to unknown[] for a widened path", () => {
            const path: string = "name";
            expectTypeOf(Arr.pluck(nameItems, path)).toEqualTypeOf<unknown[]>();
        });
    });

    describe("wildcard paths", () => {
        it("resolves a wildcard segment to a nested array", () => {
            expectTypeOf(
                Arr.pluck(nestedUsers, "friends.*.name"),
            ).toEqualTypeOf<string[][]>();
        });

        it("resolves a wildcard over numeric values", () => {
            expectTypeOf(Arr.pluck(nestedUsers, "friends.*.id")).toEqualTypeOf<
                number[][]
            >();
        });

        it("resolves a trailing wildcard to the element array", () => {
            expectTypeOf(Arr.pluck(tagItems, "tags.*")).toEqualTypeOf<
                string[][]
            >();
        });
    });

    describe("nested wildcards", () => {
        const rows: { items: { tags: { id: number }[] }[] }[] = [];

        it("collapses a second wildcard before a field", () => {
            const result = Arr.pluck(rows, "items.*.tags.*.id");

            expectTypeOf(result).toEqualTypeOf<number[][]>();
            expectTypeOf<number[][][]>().not.toExtend<typeof result>();
        });

        it("collapses a trailing second wildcard", () => {
            const result = Arr.pluck(rows, "items.*.tags.*");

            expectTypeOf(result).toEqualTypeOf<{ id: number }[][]>();
            expectTypeOf<{ id: number }[][][]>().not.toExtend<typeof result>();
        });

        it("keeps one list per item behind a single wildcard", () => {
            const result = Arr.pluck(rows, "items.*.tags");

            expectTypeOf(result).toEqualTypeOf<{ id: number }[][][]>();
            expectTypeOf<{ id: number }[][]>().not.toExtend<typeof result>();
        });

        it("drops a missing or null list under a second wildcard", () => {
            const data: { items: { tags?: { id: number }[] | null }[] }[] = [];
            const result = Arr.pluck(data, "items.*.tags.*.id");

            expectTypeOf(result).toEqualTypeOf<number[][]>();
            expectTypeOf<(number[] | null)[][]>().not.toExtend<typeof result>();
        });

        it("collapses every level of three wildcards", () => {
            const data: { a: { b: { c: { d: string }[] }[] }[] }[] = [];
            const result = Arr.pluck(data, "a.*.b.*.c.*.d");

            expectTypeOf(result).toEqualTypeOf<string[][]>();
            expectTypeOf<string[][][][]>().not.toExtend<typeof result>();
        });

        it("keeps the null of a list above the first wildcard", () => {
            const data: { items: { tags: { id: number }[] }[] | null }[] = [];
            const result = Arr.pluck(data, "items.*.tags.*.id");

            expectTypeOf(result).toEqualTypeOf<(number[] | null)[]>();
            expectTypeOf<(number[][] | null)[]>().not.toExtend<typeof result>();
        });

        it("collapses each member of a union of paths by itself", () => {
            const path = "items.*.tags" as "items.*.tags.*.id" | "items.*.tags";
            const result = Arr.pluck(rows, path);

            expectTypeOf(result).toEqualTypeOf<
                (number[] | { id: number }[][])[]
            >();
            expectTypeOf<number[][][]>().not.toExtend<typeof result>();
        });

        it("keeps a list where a second wildcard reads a Record", () => {
            const data: {
                items: { tags: Record<string, { id: number }> }[];
            }[] = [];
            const result = Arr.pluck(data, "items.*.tags.*.id");

            expectTypeOf(result).toEqualTypeOf<unknown[][]>();
            expectTypeOf<unknown>().not.toExtend<(typeof result)[number]>();
        });

        it("keeps a list for a missing field between two wildcards", () => {
            const result = Arr.pluck(rows, "items.*.nope.*");

            expectTypeOf(result).toEqualTypeOf<unknown[][]>();
            expectTypeOf<unknown>().not.toExtend<(typeof result)[number]>();
        });

        it("falls back to unknown[] for a first segment and an escaped wildcard", () => {
            const first = Arr.pluck(rows, "items.{first}.tags");
            const escaped = Arr.pluck(rows, "\\*");

            expectTypeOf(first).toEqualTypeOf<unknown[]>();
            expectTypeOf(escaped).toEqualTypeOf<unknown[]>();
            expectTypeOf<number>().not.toExtend<typeof first>();
            expectTypeOf<number>().not.toExtend<typeof escaped>();
        });
    });

    describe("array paths", () => {
        it("resolves an array path like a dot path", () => {
            // Kept inline: "developer"/"Taylor" mirrors Laravel's own
            // `testPluckWithArrayValue` fixture in ArrTest.php, and no
            // shared fixture carries that exact shape.
            const data = [{ developer: { name: "Taylor" } }];
            expectTypeOf(Arr.pluck(data, ["developer", "name"])).toEqualTypeOf<
                unknown[]
            >();
        });
    });

    describe("closure values", () => {
        it("resolves to the closure return type", () => {
            // Kept inline: needs `name` and `age` together on one element
            // to prove the closure's inferred item type, which no single
            // fixture combines.
            const data = [{ name: "John", age: 30 }];
            const result = Arr.pluck(data, (item) => {
                expectTypeOf(item).toEqualTypeOf<{
                    name: string;
                    age: number;
                }>();
                return item.name;
            });
            expectTypeOf(result).toEqualTypeOf<string[]>();
        });

        it("resolves to a numeric closure return type", () => {
            expectTypeOf(Arr.pluck(ageItems, (i) => i.age * 2)).toEqualTypeOf<
                number[]
            >();
        });

        it("still types the item when the key is an explicit null", () => {
            const result = Arr.pluck(
                users,
                (item) => {
                    expectTypeOf(item).toEqualTypeOf<{
                        id: number;
                        name: string;
                    }>();

                    return item.id;
                },
                null,
            );

            expectTypeOf(result).toEqualTypeOf<number[]>();
        });
    });

    describe("with a key argument", () => {
        it("keys by a date as by any object with a text", () => {
            const rows = [{ id: 1, at: new Date(0) }];

            expectTypeOf(Arr.pluck(rows, "id", "at")).toEqualTypeOf<
                Record<string | number, number>
            >();
            expectTypeOf(Arr.pluck(rows, "id", (row) => row.at)).toEqualTypeOf<
                Record<string | number, number>
            >();
            // The control: without a key, the result is a list.
            expectTypeOf(Arr.pluck(rows, "id")).not.toEqualTypeOf<
                Record<string | number, number>
            >();
        });

        it("returns a keyed record of the resolved value type", () => {
            expectTypeOf(Arr.pluck(users, "name", "id")).toEqualTypeOf<
                Record<string | number, string>
            >();
        });

        it("returns a keyed record for nested paths", () => {
            // Kept inline: the `user.name`/`user.id` dot-path pair needs a
            // wrapping `user` object no shared fixture has.
            const data = [{ user: { name: "John", id: 1 } }];
            expectTypeOf(Arr.pluck(data, "user.name", "user.id")).toEqualTypeOf<
                Record<string | number, string>
            >();
        });

        it("returns a keyed record for a closure key", () => {
            expectTypeOf(
                Arr.pluck(users, "name", (item) => item.id),
            ).toEqualTypeOf<Record<string | number, string>>();
        });

        it("returns a list for an explicit null or undefined key", () => {
            expectTypeOf(Arr.pluck(users, "name", null)).toEqualTypeOf<
                string[]
            >();
            expectTypeOf(Arr.pluck(users, "name", undefined)).toEqualTypeOf<
                string[]
            >();
            expectTypeOf(Arr.pluck(users, null, null)).toEqualTypeOf<
                { id: number; name: string }[]
            >();
            expectTypeOf(Arr.pluck(users, ["name"], undefined)).toEqualTypeOf<
                unknown[]
            >();
        });
    });

    describe("null value", () => {
        it("keeps whole items, typed as the array element type", () => {
            expectTypeOf(Arr.pluck(nameItems, null)).toEqualTypeOf<
                { name: string }[]
            >();
        });

        it("returns a keyed record of whole items when a key is given", () => {
            expectTypeOf(Arr.pluck(users, null, "id")).toEqualTypeOf<
                Record<string | number, { id: number; name: string }>
            >();
        });
    });

    describe("input variations", () => {
        it("accepts a readonly array", () => {
            const data: readonly { name: string }[] = nameItems;
            expectTypeOf(Arr.pluck(data, "name")).toEqualTypeOf<string[]>();
        });

        it("rejects unknown data and returns the untyped union once narrowed", () => {
            // Narrowed to `unknown[]`, none of the literal-path/closure
            // overloads can match, so this falls through to the untyped
            // fallback row. That row covers both the keyed and unkeyed call
            // shapes, hence the union return.
            const data: unknown = nameItems;
            // @ts-expect-error - arr's rows are array-shaped; bare `unknown` belongs to obj/data.
            Arr.pluck(data, "name");
            expectTypeOf(Arr.pluck(data as unknown[], "name")).toEqualTypeOf<
                unknown[] | Record<string | number, unknown>
            >();
        });
    });
});

import * as Arr from "@tolki/arr";
import { collect, Collection } from "@tolki/collection";
import * as Data from "@tolki/data";
import * as Obj from "@tolki/obj";
import { describe, expectTypeOf, it } from "vitest";

import { listCollection, Named } from "./fixtures.js";

/** A collection of a record, whose items have the keys "a" and "b". */
const keyed = collect({ a: 1, b: 2 });

/** What filter() keeps of the collection above, which may have lost each key. */
const partial = keyed.filter((value) => value > 1);

/** A collection that may hold a list or a record, as generic code hands one over. */
declare const anyShape: Collection<number, string, "list" | "keyed">;

/** A record and a list that hold a collection each. */
const holder = { user: collect({ name: "Ana" }), tags: collect(["x"]) };
const holders = [collect({ name: "Ana" })];

/** A record that holds a list of collections. */
const deep = { rows: [{ user: collect({ name: "Ana" }) }] };

describe("from", () => {
    it("types what all() of a collection gives", () => {
        expectTypeOf(Arr.from(keyed)).toEqualTypeOf<
            Record<"a" | "b", number>
        >();
        expectTypeOf(Data.dataFrom(keyed)).toEqualTypeOf<
            Record<"a" | "b", number>
        >();
        expectTypeOf(Arr.from(partial)).toEqualTypeOf<
            Partial<Record<"a" | "b", number>>
        >();
        expectTypeOf(Arr.from(new Named())).toEqualTypeOf<
            Record<number, string>
        >();
        // @ts-expect-error -- a record has no map(), which the call used to be typed with.
        expectTypeOf(Arr.from(keyed).map).not.toBeNever();
        // @ts-expect-error -- nor has it one through data.
        expectTypeOf(Data.dataFrom(keyed).map).not.toBeNever();
    });

    it("types a list collection as a list, and any other iterable too", () => {
        expectTypeOf(Arr.from(listCollection)).toEqualTypeOf<number[]>();
        expectTypeOf(Data.dataFrom(listCollection)).toEqualTypeOf<number[]>();
        expectTypeOf(Arr.from(new Set([1]))).toEqualTypeOf<number[]>();
        expectTypeOf(Arr.from(anyShape)).toEqualTypeOf<
            number[] | Partial<Record<string, number>>
        >();
    });

    it("types a record for each collection in obj", () => {
        expectTypeOf(Obj.from(keyed)).toEqualTypeOf<
            Record<"a" | "b", number>
        >();
        expectTypeOf(Obj.from(listCollection)).toEqualTypeOf<
            Record<number, number>
        >();
        // @ts-expect-error -- the record has none of the collection's methods.
        Obj.from(keyed).count();
    });
});

describe("get", () => {
    it("reads through a collection that a record holds", () => {
        expectTypeOf(Obj.get(holder, "user.name")).toEqualTypeOf<
            string | null
        >();
        expectTypeOf(Data.dataGet(holder, "user.name")).toEqualTypeOf<
            string | null
        >();
        expectTypeOf(Obj.get(holder, "tags.0")).toEqualTypeOf<string | null>();
        expectTypeOf(Obj.get(deep, "rows.0.user.name")).toEqualTypeOf<
            string | null
        >();
        // @ts-expect-error -- the collection may hold no such key.
        expectTypeOf(Obj.get(holder, "user.name")).toEqualTypeOf<string>();
    });

    it("reads through a collection that a list holds", () => {
        expectTypeOf(Arr.get(holders, "0.name")).toEqualTypeOf<string | null>();
        expectTypeOf(Data.dataGet(holders, "0.name")).toEqualTypeOf<
            string | null
        >();
        // @ts-expect-error -- the path ends at an item, not at the collection.
        Arr.get(holders, "0.name")?.count();
    });

    it("gives a missing key the default, and never a member of the class", () => {
        expectTypeOf(Obj.get(holder, "user.missing", 7)).toEqualTypeOf<
            string | number
        >();
        expectTypeOf(Data.dataGet(holder, "user.missing", 7)).toEqualTypeOf<
            string | number
        >();
        expectTypeOf(Arr.get(holders, "0.missing", 7)).toEqualTypeOf<
            string | number
        >();
        expectTypeOf(Obj.get(holder, "user.count")).toEqualTypeOf<
            string | null
        >();
        // @ts-expect-error -- count() is a method of the class, no item.
        Obj.get(holder, "user.count")?.();
    });

    it("reads a key of the collection it is given", () => {
        expectTypeOf(Obj.get(keyed, "a")).toEqualTypeOf<number | null>();
        expectTypeOf(Obj.get(collect({ "a.b": 1 }), "a.b")).toEqualTypeOf<
            number | null
        >();
        expectTypeOf(Obj.get(listCollection, 0)).toEqualTypeOf<number | null>();
        // @ts-expect-error -- a key may be missing from any collection.
        expectTypeOf(Obj.get(keyed, "a")).toEqualTypeOf<number>();
    });

    it("lists each value that a path of any text may end at", () => {
        const path: string = "user.name";

        expectTypeOf(
            Obj.get({ user: collect({ name: { first: "Ana" } }) }, path),
        ).toEqualTypeOf<
            | Collection<{ first: string }, "name", "keyed">
            | { first: string }
            | string
            | null
        >();
    });
});

/** A callback that takes a number for the key, which only the items of a list have. */
const isLater = (value: number, key: number) => key < value;

describe("every", () => {
    it("hands over an item and its key in arr", () => {
        Arr.every(keyed, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Arr.every(anyShape, (_value, key) => {
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Arr.every(listCollection, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<number>();

            return true;
        });
        Arr.every(listCollection, isLater);
        // @ts-expect-error -- a key such as "a" is no number.
        Arr.every(keyed, isLater);
        // @ts-expect-error -- nor need it be one when the type names no shape.
        Arr.every(anyShape, isLater);
    });

    it("hands over an item and its key in obj", () => {
        Obj.every(keyed, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Obj.every(partial, (value) => {
            expectTypeOf(value).toEqualTypeOf<number>();

            return true;
        });
        Obj.every(anyShape, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Obj.every(listCollection, isLater);
        // @ts-expect-error -- a key such as "a" is no number.
        Obj.every(keyed, isLater);
    });

    it("hands over an item and its key in data", () => {
        Data.dataEvery(keyed, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Data.dataEvery(listCollection, isLater);
        // @ts-expect-error -- a key such as "a" is no number.
        Data.dataEvery(keyed, isLater);
    });
});

describe("some", () => {
    it("hands over an item and its key in arr", () => {
        Arr.some(keyed, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Arr.some(listCollection, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<number>();

            return true;
        });
        Arr.some(listCollection, isLater);
        // @ts-expect-error -- a key such as "a" is no number.
        Arr.some(keyed, isLater);
        // @ts-expect-error -- nor need it be one when the type names no shape.
        Arr.some(anyShape, isLater);
    });

    it("hands over an item and its key in obj", () => {
        Obj.some(keyed, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Obj.some(partial, (value) => {
            expectTypeOf(value).toEqualTypeOf<number>();

            return true;
        });
        Obj.some(anyShape, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Obj.some(listCollection, isLater);
        // @ts-expect-error -- a key such as "a" is no number.
        Obj.some(keyed, isLater);
    });

    it("hands over an item and its key in data", () => {
        Data.dataSome(keyed, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Data.dataSome(listCollection, isLater);
        // @ts-expect-error -- a key such as "a" is no number.
        Data.dataSome(keyed, isLater);
    });
});

describe("flatten", () => {
    it("types the items of a collection, not the members of its class", () => {
        expectTypeOf(Obj.flatten(keyed)).toEqualTypeOf<number[]>();
        expectTypeOf(Obj.flatten(collect([[1], ["x"]]))).toEqualTypeOf<
            (string | number)[]
        >();
        expectTypeOf(Obj.flatten(anyShape)).toEqualTypeOf<number[]>();
        expectTypeOf(
            Obj.flatten(collect({ a: [1], b: [collect(["x"])] })),
        ).toEqualTypeOf<(string | number)[]>();
        // @ts-expect-error -- it holds numbers only.
        expectTypeOf(Obj.flatten(keyed)).toEqualTypeOf<string[]>();
    });

    it("types each value that a depth may leave", () => {
        expectTypeOf(Obj.flatten(collect({ a: [1, [2]] }), 1)).toEqualTypeOf<
            (number | number[] | (number | number[])[])[]
        >();
        expectTypeOf(Obj.flatten(keyed, 1)).toEqualTypeOf<number[]>();
        // @ts-expect-error -- it holds numbers only.
        expectTypeOf(Obj.flatten(keyed, 1)).toEqualTypeOf<string[]>();
    });
});

describe("mapSpread", () => {
    it("spreads a row of a collection and hands over its key", () => {
        const pairs = collect({ x: [1, "a"] as [number, string] });
        const listed = collect([[1, "a"] as [number, string]]);

        expectTypeOf(
            Obj.mapSpread(pairs, (id, name, key) => {
                expectTypeOf(id).toEqualTypeOf<number>();
                expectTypeOf(name).toEqualTypeOf<string>();
                expectTypeOf(key).toEqualTypeOf<string | number>();

                return true;
            }),
        ).toEqualTypeOf<Record<string, boolean>>();
        expectTypeOf(
            Obj.mapSpread(listed, (id, name, key) => {
                expectTypeOf(id).toEqualTypeOf<number>();
                expectTypeOf(name).toEqualTypeOf<string>();
                expectTypeOf(key).toEqualTypeOf<number>();

                return true;
            }),
        ).toEqualTypeOf<Record<string, boolean>>();
        // @ts-expect-error -- the row starts with a number.
        Obj.mapSpread(pairs, (id: string) => id);
    });
});

describe("mapWithKeys", () => {
    it("types the items of a collection that the callback returns", () => {
        expectTypeOf(
            Obj.mapWithKeys({ id: 1 }, (value, key) => {
                expectTypeOf(value).toEqualTypeOf<number>();
                expectTypeOf(key).toEqualTypeOf<"id">();

                return collect({ a: value });
            }),
        ).toEqualTypeOf<Record<"a", number>>();
        expectTypeOf(
            Obj.mapWithKeys(new Map([["id", 1]]), (value, key) => {
                expectTypeOf(value).toEqualTypeOf<number>();
                expectTypeOf(key).toEqualTypeOf<string | number>();

                return collect({ a: value });
            }),
        ).toEqualTypeOf<Record<"a", number>>();
        expectTypeOf(
            Obj.mapWithKeys({ id: 1 }, () => listCollection),
        ).toEqualTypeOf<Record<number, number>>();
        // @ts-expect-error -- the record has none of the collection's methods.
        Obj.mapWithKeys({ id: 1 }, () => keyed).count();
    });
});
